import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@dilon-zap/db";
import { avisarNoCelular } from "@dilon-zap/push";
import { chaveDoAmbiente, decifrar, enviarTextoInstagram, ErroInstagram } from "@dilon-zap/portais";
import { custoMicros, PRECOS } from "./custo";
import { buscarEstoque, lojasAtivas, usoDoMes, type ClienteIa, type Loja } from "./executar";
import { fichaParaCliente, nomeDoVeiculo } from "./ficha";
import { primeiroNomeDoCliente } from "./nome";
import { FERRAMENTAS, ROTULO_MOTIVO, montarSistema } from "./prompt";
import { agoraNaLoja, decidir, montarHistorico, type MensagemDaConversa } from "./regras";

/**
 * O Vendedor IA nas mensagens diretas do Instagram da loja. Espelha o do WhatsApp (mesmas regras de quando responder e
 * quando passar para uma pessoa, mesmo prompt, mesma busca de estoque), mas lê e grava nas tabelas do Instagram e envia
 * direto pela API da Meta: o WhatsApp de ninguém é tocado. Só age em loja que ligou o interruptor `instagram`, e só em
 * mensagem de depois de ligar.
 */

/** Marca das mensagens que a IA mandou (em `enviadaPorId`): a IA não é "a equipe". */
export const AUTOR_IA = "vendedor-ia";
/** O Instagram pode responder sozinho (resposta automática da loja) logo depois da mensagem do cliente: isso não é a equipe. */
export const ECO_AUTOMATICO_MS = 20_000;
const MAX_IDAS_E_VOLTAS = 5;
const MENSAGENS_NO_HISTORICO = 40;
const JANELA_MS = 24 * 60 * 60 * 1000;

export type MensagemDoInstagram = { direcao: string; texto: string; enviadaEm: Date; enviadaPorId: string | null };

/**
 * As mensagens da conversa do Instagram no formato do `decidir` do WhatsApp. Uma mensagem da loja sem autor, que não
 * saiu do Zap, foi escrita no app do Instagram (conta como equipe), exceto a resposta automática que o próprio Instagram
 * manda em segundos depois da mensagem do cliente.
 */
export function paraRegras(mensagens: MensagemDoInstagram[]): MensagemDaConversa[] {
  return mensagens.map((m, i) => {
    const entrada = m.direcao === "ENTRADA";
    let deCelular = false;
    let senderUserId: string | null = null;
    if (!entrada) {
      if (m.enviadaPorId === AUTOR_IA) {
        // a IA
      } else if (m.enviadaPorId) {
        senderUserId = m.enviadaPorId;
      } else {
        const anterior = mensagens[i - 1];
        const automatica = !!anterior && anterior.direcao === "ENTRADA" && m.enviadaEm.getTime() - anterior.enviadaEm.getTime() <= ECO_AUTOMATICO_MS;
        deCelular = !automatica;
      }
    }
    return { direction: entrada ? "INBOUND" : "OUTBOUND", body: m.texto, mediaType: null, createdAt: m.enviadaEm, senderUserId, deCelular, isDeleted: false };
  });
}

/** O Instagram não formata texto: tira os asteriscos de negrito e os títulos que o modelo às vezes escreve. */
export function paraInstagram(texto: string): string {
  return texto
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 1000);
}

export type DependenciasInstagram = {
  cliente: ClienteIa;
  agora?: () => Date;
  urlDoSite?: string | null;
  /** Manda o texto pela API da Meta. Nos testes entra uma função falsa; em produção, a de `enviarPelaMeta`. */
  enviar?: (conta: { id: string; tenantId: string; igUserId: string; accessTokenCripto: string }, igsid: string, texto: string) => Promise<{ mid: string }>;
  /** Avisa a equipe no celular. */
  avisar?: (userId: string, aviso: { titulo: string; corpo: string; url: string; tag: string }) => Promise<void>;
};

async function enviarPelaMeta(conta: { accessTokenCripto: string; igUserId: string }, igsid: string, texto: string): Promise<{ mid: string }> {
  const token = decifrar(conta.accessTokenCripto, chaveDoAmbiente());
  return enviarTextoInstagram(token, igsid, texto, conta.igUserId);
}

/** Lojas com o Vendedor IA e o Instagram da IA ligados. */
export async function lojasComInstagram(): Promise<Loja[]> {
  return (await lojasAtivas()).filter((l) => l.instagram && l.instagramDesde);
}

/** Leads do mês: conversas atendidas pela IA no WhatsApp e no Instagram, para o limite da loja valer pelos dois. */
async function leadsDoMes(tenantId: string, agora: Date) {
  const inicio = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1));
  const [base, doInstagram] = await Promise.all([usoDoMes(tenantId, agora), prisma.vendedorIaInstagram.count({ where: { tenantId, iniciadaEm: { gte: inicio } } })]);
  return { leads: base.leads + doInstagram, custoMicrosUsd: base.custoMicrosUsd };
}

/** Uma volta: para cada loja ligada, as conversas do Instagram com mensagem do cliente nos últimos 15 minutos. */
export async function cicloInstagram(deps: DependenciasInstagram): Promise<{ respondidas: number; erros: number }> {
  const agora = deps.agora?.() ?? new Date();
  let respondidas = 0;
  let erros = 0;
  for (const loja of await lojasComInstagram()) {
    const desde = new Date(Math.max(loja.instagramDesde!.getTime(), agora.getTime() - 15 * 60_000));
    const conversas = await prisma.instagramConversa.findMany({
      where: { tenantId: loja.tenantId, ultimaEntradaEm: { gt: desde }, conta: { status: "CONECTADA" } },
      select: { id: true },
      take: 50,
    });
    for (const c of conversas) {
      try {
        if (await atenderConversaInstagram(c.id, loja, deps)) respondidas++;
      } catch (e) {
        erros++;
        console.error(`[vendedor-ia/instagram] conversa ${c.id}:`, e instanceof Error ? e.message : e);
      }
    }
  }
  return { respondidas, erros };
}

type ConversaIg = { id: string; tenantId: string; contaId: string; igsid: string; nome: string | null; username: string | null; telefone: string | null; negociacaoId: string | null; ultimaEntradaEm: Date | null };
type ContaIg = { id: string; tenantId: string; igUserId: string; accessTokenCripto: string; status: string };

/** Atende uma conversa se for a vez da IA. Devolve true se respondeu. */
export async function atenderConversaInstagram(conversaId: string, loja: Loja, deps: DependenciasInstagram): Promise<boolean> {
  const agora = deps.agora?.() ?? new Date();
  const conversa = await prisma.instagramConversa.findUnique({
    where: { id: conversaId },
    select: { id: true, tenantId: true, contaId: true, igsid: true, nome: true, username: true, telefone: true, negociacaoId: true, ultimaEntradaEm: true, conta: { select: { id: true, tenantId: true, igUserId: true, accessTokenCripto: true, status: true } } },
  });
  if (!conversa || conversa.tenantId !== loja.tenantId || conversa.conta.status !== "CONECTADA") return false;
  const { conta, ...c } = conversa;

  const recentes = await prisma.instagramMensagem.findMany({
    where: { conversaId },
    orderBy: { enviadaEm: "desc" },
    take: MENSAGENS_NO_HISTORICO,
    select: { direcao: true, texto: true, enviadaEm: true, enviadaPorId: true },
  });
  const mensagens = paraRegras(recentes.reverse());
  const estado = await prisma.vendedorIaInstagram.findUnique({ where: { conversaId } });

  let limiteAtingido = false;
  if (!estado) {
    const uso = await leadsDoMes(loja.tenantId, agora);
    const limiteLeads = loja.leadsContratados === null ? loja.limiteLeadsMes : Math.min(loja.limiteLeadsMes, loja.leadsContratados);
    limiteAtingido = uso.leads >= limiteLeads || (loja.limiteCustoMesCents != null && uso.custoMicrosUsd >= loja.limiteCustoMesCents * 10_000);
  }

  const decisao = decidir(
    {
      conversa: estado ? { status: estado.status, respondidoAte: estado.respondidoAte, turnos: estado.turnos, iniciadaEm: estado.iniciadaEm } : null,
      mensagens,
      ativadoEm: loja.instagramDesde!,
      // Não há "responsável" na caixa do Instagram: a equipe assume respondendo.
      atribuida: false,
      limiteAtingido,
    },
    agora
  );
  if (decisao.acao === "transferir") {
    await transferir(c, loja, decisao.motivo, estado?.resumo ?? null, agora, deps);
    return false;
  }
  if (decisao.acao !== "responder") return false;

  const historico = montarHistorico(mensagens);
  if (!historico) return false;
  const ultimaDoCliente = mensagens[mensagens.length - 1].createdAt;

  // A janela de 24 h da Meta: fora dela a mensagem seria recusada, então a conversa vai para a equipe.
  if (!c.ultimaEntradaEm || agora.getTime() - c.ultimaEntradaEm.getTime() > JANELA_MS) return false;

  // Marca antes de chamar a API: se falhar, esta mensagem não é tentada de novo a cada ciclo (cada tentativa custa).
  await prisma.vendedorIaInstagram.upsert({
    where: { conversaId },
    create: { conversaId, tenantId: loja.tenantId, respondidoAte: ultimaDoCliente, iniciadaEm: agora },
    update: { respondidoAte: ultimaDoCliente },
  });

  try {
    await responder({ conversa: c, conta, loja, historico, deps, agora });
  } catch (e) {
    console.error(`[vendedor-ia/instagram] conversa ${conversaId}: falhou, passando para a equipe:`, e instanceof Error ? e.message : e);
    await passarPorFalha(c, conta, loja, deps, agora);
    return false;
  }
  await prisma.vendedorIaInstagram.update({ where: { conversaId }, data: { turnos: { increment: 1 } } });
  return true;
}

export const MOTIVO_DA_FALHA_INSTAGRAM = "a IA ficou indisponível";

async function passarPorFalha(c: ConversaIg, conta: ContaIg, loja: Loja, deps: DependenciasInstagram, agora: Date) {
  try {
    await transferir(c, loja, MOTIVO_DA_FALHA_INSTAGRAM, null, agora, deps);
    await enviarTexto(c, conta, "Vou passar você para um dos nossos vendedores, que continua o atendimento por aqui. Só um instante!", deps);
  } catch (e) {
    console.error(`[vendedor-ia/instagram] conversa ${c.id}: nem a passagem para a equipe funcionou:`, e instanceof Error ? e.message : e);
  }
}

async function responder(input: { conversa: ConversaIg; conta: ContaIg; loja: Loja; historico: Anthropic.Beta.BetaMessageParam[]; deps: DependenciasInstagram; agora: Date }) {
  const { conversa, conta, loja, deps, agora } = input;
  const nomeLoja = loja.tenant.veiculosConfig?.nomeLoja?.trim() || loja.tenant.name;
  const sistema = montarSistema({ nomeLoja, nomeAssistente: loja.nomeAssistente, instrucoes: loja.instrucoes, canal: "instagram" });
  const nomeCliente = primeiroNomeDoCliente(conversa.nome);
  const aviso = `Agora na loja: ${agoraNaLoja(agora, loja.tenant.timezone)}.${nomeCliente ? ` Cliente: ${nomeCliente}.` : ""}${conversa.telefone ? ` O cliente já passou o WhatsApp (${conversa.telefone}).` : ""}`;
  const mensagens: Anthropic.Beta.BetaMessageParam[] = [...input.historico, { role: "system", content: aviso }];

  let transferiu = false;
  let textoFinal = "";
  for (let i = 0; i < MAX_IDAS_E_VOLTAS; i++) {
    const resposta = await deps.cliente.beta.messages.create({
      model: loja.modelo,
      max_tokens: 8_000,
      system: [{ type: "text", text: sistema }],
      tools: FERRAMENTAS,
      messages: mensagens,
      cache_control: { type: "ephemeral" },
      output_config: { effort: loja.esforco as "low" | "medium" | "high" },
    });
    await registrarUso(conversa, resposta, loja);

    if (resposta.stop_reason === "refusal") {
      await transferir(conversa, loja, "a IA não pôde responder", null, agora, deps);
      transferiu = true;
      break;
    }

    const textos = resposta.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text);
    if (textos.length) textoFinal = textos.join("\n");
    const pedidos = resposta.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    if (resposta.stop_reason !== "tool_use" || !pedidos.length) break;

    mensagens.push({ role: "assistant", content: resposta.content as Anthropic.Beta.BetaContentBlockParam[] });
    const resultados: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const p of pedidos) {
      const r = await executarFerramenta(p, { conversa, conta, loja, deps, agora });
      if (r.transferiu) transferiu = true;
      resultados.push({ type: "tool_result", tool_use_id: p.id, content: r.texto, ...(r.erro ? { is_error: true } : {}) });
    }
    mensagens.push({ role: "user", content: resultados });
    textoFinal = "";
  }

  const texto = paraInstagram(textoFinal) || (transferiu ? "Vou passar você para um dos nossos vendedores, que continua o atendimento por aqui. Só um instante!" : "");
  if (texto) await enviarTexto(conversa, conta, texto, deps);
}

async function registrarUso(conversa: ConversaIg, r: Anthropic.Beta.BetaMessage, loja: Loja) {
  const modelo = PRECOS[r.model] ? r.model : loja.modelo;
  const u = r.usage;
  await prisma.vendedorIaUso.create({
    data: {
      tenantId: conversa.tenantId,
      conversationId: `ig:${conversa.id}`,
      modelo,
      inputTokens: u.input_tokens,
      cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
      cacheReadTokens: u.cache_read_input_tokens ?? 0,
      outputTokens: u.output_tokens,
      custoMicrosUsd: PRECOS[modelo] ? custoMicros(u, modelo) : 0,
    },
  });
}

type Contexto = { conversa: ConversaIg; conta: ContaIg; loja: Loja; deps: DependenciasInstagram; agora: Date };
type Resultado = { texto: string; erro?: boolean; transferiu?: boolean };

async function executarFerramenta(p: { name: string; input: unknown }, ctx: Contexto): Promise<Resultado> {
  const e = (p.input ?? {}) as Record<string, unknown>;
  try {
    if (p.name === "buscar_estoque") return await buscarEstoque(e, ctx);
    if (p.name === "enviar_carro") return await enviarCarro(e, ctx);
    if (p.name === "transferir_para_vendedor") {
      const motivo = typeof e.motivo === "string" ? e.motivo : "outro";
      const resumo = typeof e.resumo === "string" ? e.resumo.slice(0, 1000) : null;
      await transferir(ctx.conversa, ctx.loja, ROTULO_MOTIVO[motivo] ?? motivo, resumo, ctx.agora, ctx.deps);
      return { texto: "Conversa transferida. Avise o cliente em uma frase que um vendedor vai continuar o atendimento por aqui.", transferiu: true };
    }
    return { texto: `ferramenta desconhecida: ${p.name}`, erro: true };
  } catch (err) {
    console.error(`[vendedor-ia/instagram] ferramenta ${p.name}:`, err instanceof Error ? err.message : err);
    return { texto: "Não foi possível usar a ferramenta agora. Siga sem ela ou transfira para um vendedor.", erro: true };
  }
}

/** No Instagram a ficha vai em texto, com o link da vitrine: fotos exigiriam endereço público de cada imagem. */
async function enviarCarro(e: Record<string, unknown>, ctx: Contexto): Promise<Resultado> {
  const id = typeof e.veiculo_id === "string" ? e.veiculo_id : "";
  const v = await prisma.veiculo.findFirst({ where: { id, tenantId: ctx.loja.tenantId, status: { in: ["DISPONIVEL", "RESERVADO"] } } });
  if (!v) return { texto: "Carro não encontrado ou não está mais à venda. Busque de novo no estoque.", erro: true };
  const cfg = ctx.loja.tenant.veiculosConfig;
  const dominio = cfg?.dominio;
  const site = dominio ? `https://${dominio}` : ctx.deps.urlDoSite?.replace(/\/+$/, "");
  const link = site && cfg?.vitrineAtiva && v.naVitrine ? `${site}/loja/${ctx.loja.tenant.slug}/${v.id}` : null;
  const ficha = fichaParaCliente({ ...v, precoOculto: cfg?.ocultarPrecoNoSite === true || v.ocultarPreco, kmOculto: cfg?.ocultarKmNoSite === true || v.ocultarKm }, { enxuta: true }) + (link ? `\n\n${link}` : "");
  await enviarTexto(ctx.conversa, ctx.conta, paraInstagram(ficha), ctx.deps);
  await prisma.eventoVeiculo.create({ data: { veiculoId: v.id, tipo: "envio", descricao: "Enviado pelo Vendedor IA (Instagram)" } });
  return { texto: `Ficha do ${nomeDoVeiculo(v)} enviada ao cliente por texto${link ? ", com o link da vitrine" : ""}. Não há fotos por este canal.` };
}

/** Manda o texto ao cliente pela Meta e grava como mensagem da loja, marcada como da IA. */
async function enviarTexto(c: ConversaIg, conta: ContaIg, texto: string, deps: DependenciasInstagram) {
  const t = texto.trim().slice(0, 1000);
  if (!t) return;
  const enviar = deps.enviar ?? enviarPelaMeta;
  let mid: string;
  try {
    ({ mid } = await enviar(conta, c.igsid, t));
  } catch (e) {
    if (e instanceof ErroInstagram && e.tokenInvalido) {
      await prisma.instagramConta.update({ where: { id: conta.id }, data: { status: "ERRO", erro: "O Instagram pediu para reconectar a conta." } });
    }
    throw e;
  }
  const quando = deps.agora?.() ?? new Date();
  await prisma.instagramMensagem.upsert({
    where: { tenantId_mid: { tenantId: c.tenantId, mid } },
    create: { tenantId: c.tenantId, conversaId: c.id, mid, direcao: "SAIDA", texto: t, enviadaEm: quando, enviadaPorId: AUTOR_IA },
    update: { enviadaPorId: AUTOR_IA },
  });
  await prisma.instagramConversa.update({ where: { id: c.id }, data: { ultimaMensagemEm: quando, ultimoTexto: t.slice(0, 200), respondidaEm: quando, naoLidas: 0 } });
}

/** Tira a conversa da IA e avisa a equipe no celular, com o motivo. */
async function transferir(c: ConversaIg, loja: Loja, motivo: string, resumo: string | null, agora: Date, deps: DependenciasInstagram) {
  await prisma.vendedorIaInstagram.upsert({
    where: { conversaId: c.id },
    create: { conversaId: c.id, tenantId: loja.tenantId, status: "TRANSFERIDA", motivo, resumo, transferidaEm: agora },
    update: { status: "TRANSFERIDA", motivo, ...(resumo ? { resumo } : {}), transferidaEm: agora },
  });
  // "Equipe respondeu": já está com uma pessoa, não precisa de aviso.
  if (motivo === "equipe respondeu") return;
  try {
    const pessoas = await prisma.user.findMany({ where: { tenantId: loja.tenantId, deactivatedAt: null, role: { not: "SUPERADMIN" } }, select: { id: true } });
    const quem = c.nome?.trim() || (c.username ? `@${c.username}` : "Cliente");
    const aviso = { titulo: `Instagram: ${quem}`, corpo: `A IA passou a conversa para a equipe (${motivo})`, url: "/inbox", tag: `instagram:${c.id}` };
    const enviar = deps.avisar ?? ((userId: string, a: typeof aviso) => avisarNoCelular(userId, a));
    await Promise.all(pessoas.map((p) => enviar(p.id, aviso).catch(() => {})));
  } catch {
    // o aviso é melhor esforço
  }
}
