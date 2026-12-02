import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@dilon-zap/db";
import { requireUser } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { MOTIVO_MAXIMO, MOTIVO_MINIMO, motivoValido } from "@/lib/contato-excluido";
import { excluirContatoMantendoNegociacoes } from "@/lib/contato-excluido-servidor";
import {
  aplicarEtapaEValorDoContato,
  camposDoContato,
  ErroDeNegocio,
  NEGOCIACAO_ABERTA_DO_CONTATO,
} from "@/lib/negociacoes";
import { pendenciaDoContato } from "@/lib/contas-receber";
import { podeVerPendencia } from "@/lib/plano";
import { ehGerencia } from "@/lib/papeis";
import { resumoDoCredito } from "@/lib/credito";
import { CAMPOS_ENDERECO, formatarCep, montarEndereco } from "@/lib/cadastro-cliente";

const bodySchema = z.object({
  stageId: z.string().nullable().optional(),
  dealValueCents: z.number().int().min(0).optional(),
  // Ao abrir a negociação pela etapa (empresas que exigem os dados).
  responsavelId: z.string().nullable().optional(),
  origem: z.string().trim().max(60).nullable().optional(),
  name: z.string().max(120).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  documento: z.string().max(40).nullable().optional(),
  endereco: z.string().max(300).nullable().optional(),
  // Cadastro completo (pedido da Believe).
  email: z.string().trim().max(120).nullable().optional(),
  // Aniversário: "MM-DD" (só dia e mês, o que a equipe usa para parabenizar)
  // ou a data completa "AAAA-MM-DD". Ver dataDoAniversario.
  nascimento: z.string().regex(/^(\d{4}-)?\d{2}-\d{2}$/).nullable().optional(),
  rgIe: z.string().max(30).nullable().optional(),
  cep: z.string().max(12).nullable().optional(),
  logradouro: z.string().max(150).nullable().optional(),
  numeroEndereco: z.string().max(20).nullable().optional(),
  complemento: z.string().max(80).nullable().optional(),
  bairro: z.string().max(80).nullable().optional(),
  cidade: z.string().max(80).nullable().optional(),
  uf: z.string().max(2).nullable().optional(),
  // Linha de crédito, em centavos. null tira o limite. Só a gerência define.
  limiteCreditoCents: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
});

/**
 * Ficha completa do cliente: os dados dele + o histórico de atendimentos.
 *
 * Rota própria, separada da listagem, de propósito. A listagem alimenta o
 * funil e a tabela de Contatos e precisa ser leve porque carrega a base
 * inteira; a ficha carrega uma pessoa só e pode ser generosa. Enfiar o
 * histórico na listagem inflaria um payload que já foi enxugado uma vez.
 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await requireUser();

  const contact = await prisma.contact.findFirst({
    where: { id: params.id, tenantId: user.tenantId },
    select: {
      id: true,
      name: true,
      waJid: true,
      phoneNumber: true,
      avatarUrl: true,
      lastStatusAt: true,
      notes: true,
      notesUpdatedAt: true,
      documento: true,
      endereco: true,
      email: true,
      nascimento: true,
      rgIe: true,
      cep: true,
      logradouro: true,
      numeroEndereco: true,
      complemento: true,
      bairro: true,
      cidade: true,
      uf: true,
      limiteCreditoCents: true,
      hasWhatsapp: true,
      createdAt: true,
      negociacoes: NEGOCIACAO_ABERTA_DO_CONTATO,
      conversations: {
        orderBy: { lastMessageAt: "desc" },
        select: {
          id: true,
          ticketNumber: true,
          status: true,
          tags: true,
          closeReason: true,
          closedAt: true,
          createdAt: true,
          lastMessageAt: true,
          assignedTo: { select: { name: true } },
          // Uma prévia só: a ficha mostra do que foi a conversa, e quem
          // quiser ler tudo abre o atendimento.
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { body: true, direction: true, mediaType: true },
          },
          _count: { select: { messages: true } },
        },
      },
    },
  });
  if (!contact) return NextResponse.json({ error: "not found" }, { status: 404 });

  const { negociacoes, ...resto } = contact;
  const pendencia = (await podeVerPendencia(user)) ? await pendenciaDoContato(user.tenantId, contact.id) : null;
  return NextResponse.json({
    ...resto,
    ...camposDoContato(negociacoes),
    pendencia: pendencia && pendencia.saldoCents > 0 ? pendencia : null,
    // Quem não vê pendência também não vê crédito: o dado não sai do servidor.
    credito: pendencia ? { ...resumoDoCredito(contact.limiteCreditoCents, pendencia), podeEditar: ehGerencia(user.role) } : null,
  });
}

/**
 * Só dia e mês ("MM-DD") vira 2000-MM-DD: 2000 é bissexto, então 29/02 cabe, e
 * o ano não aparece em lugar nenhum. Data impossível (31/04) devolve null.
 */
function dataDoAniversario(valor: string): Date | null {
  const iso = valor.length === 5 ? `2000-${valor}` : valor;
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso) return null;
  return d;
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const user = await requireUser();
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const contact = await prisma.contact.findFirst({
    where: { id: params.id, tenantId: user.tenantId },
  });
  if (!contact) return NextResponse.json({ error: "not found" }, { status: 404 });

  const {
    notes,
    documento,
    endereco,
    stageId,
    dealValueCents,
    responsavelId,
    origem,
    email,
    nascimento,
    rgIe,
    cep,
    logradouro,
    numeroEndereco,
    complemento,
    bairro,
    cidade,
    uf,
    limiteCreditoCents,
    ...resto
  } = parsed.data;

  // Etapa e valor são da negociação, não do contato (ver lib/negociacoes). A
  // etapa é conferida contra o tenant lá dentro — senão dava pra mover contato
  // da Believe pra uma etapa cadastrada por outro negócio.
  try {
    if (stageId !== undefined || dealValueCents !== undefined) {
      await aplicarEtapaEValorDoContato({ tenantId: user.tenantId, quem: user, contato: contact, stageId, dealValueCents, responsavelId, origem });
    }
  } catch (e) {
    if (e instanceof ErroDeNegocio) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  if (limiteCreditoCents !== undefined && !ehGerencia(user.role)) {
    return NextResponse.json({ error: "só o responsável ou o financeiro definem a linha de crédito" }, { status: 403 });
  }

  const nascimentoData = nascimento ? dataDoAniversario(nascimento) : null;
  if (nascimento && !nascimentoData) return NextResponse.json({ error: "data de aniversário inválida" }, { status: 400 });

  // Mesma regra da anotação: campo apagado vira null, não string vazia, pra
  // o recibo só ter um caso a checar na hora de omitir a linha.
  const limpo = (v: string | null | undefined) => (v === undefined ? undefined : v?.trim() || null);

  const updated = await prisma.contact.update({
    where: { id: contact.id },
    data: {
      ...resto,
      // Nome digitado aqui vira definitivo: a partir de agora nenhuma
      // sincronização do WhatsApp reescreve. Era exatamente esse o problema
      // relatado — a atendente corrigia o nome e ele voltava sozinho pro
      // nome que a cliente usa na conta dela.
      ...(resto.name !== undefined ? { nameManual: true } : {}),
      // Anotação em branco volta pra null, e não string vazia: "sem
      // anotação" e "anotação apagada" são a mesma coisa pra quem lê, e a
      // UI só precisa checar um caso.
      ...(notes !== undefined
        ? { notes: notes?.trim() ? notes.trim() : null, notesUpdatedAt: new Date() }
        : {}),
      documento: limpo(documento),
      endereco: limpo(endereco),
      email: limpo(email),
      rgIe: limpo(rgIe),
      cep: cep === undefined ? undefined : formatarCep(cep) || null,
      logradouro: limpo(logradouro),
      numeroEndereco: limpo(numeroEndereco),
      complemento: limpo(complemento),
      bairro: limpo(bairro),
      cidade: limpo(cidade),
      uf: uf === undefined ? undefined : uf?.trim().toUpperCase() || null,
      ...(nascimento !== undefined ? { nascimento: nascimentoData } : {}),
      ...(limiteCreditoCents !== undefined ? { limiteCreditoCents } : {}),
    },
  });
  if (limiteCreditoCents !== undefined && limiteCreditoCents !== contact.limiteCreditoCents) {
    await logAudit({
      actor: user,
      action: "contact.limite_credito",
      metadata: { contactId: contact.id, de: contact.limiteCreditoCents, para: limiteCreditoCents },
    });
  }

  // Mexeu numa parte do endereço: a linha do recibo é remontada a partir das
  // partes. Quem nunca preencheu as partes continua com o endereço livre de antes.
  const mexeuNoEndereco = CAMPOS_ENDERECO.some((c) => parsed.data[c] !== undefined);
  const final = mexeuNoEndereco
    ? await prisma.contact.update({ where: { id: contact.id }, data: { endereco: montarEndereco(updated) } })
    : updated;

  const abertas = await prisma.negociacao.findMany({
    where: { contactId: contact.id, ...NEGOCIACAO_ABERTA_DO_CONTATO.where },
    orderBy: NEGOCIACAO_ABERTA_DO_CONTATO.orderBy,
    take: 1,
    select: NEGOCIACAO_ABERTA_DO_CONTATO.select,
  });
  return NextResponse.json({ ...final, ...camposDoContato(abertas) });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const user = await requireUser();

  const contact = await prisma.contact.findFirst({
    where: { id: params.id, tenantId: user.tenantId },
  });
  if (!contact) return NextResponse.json({ error: "not found" }, { status: 404 });

  // As negociações NÃO são apagadas com o contato: elas são a receita nos indicadores e o histórico do funil. Quem
  // exclui informa o motivo e a negociação fica sem o contato, com o registro de quem excluiu, quando e por quê.
  // (Antes a rota barrava com 409 e a tela ignorava a resposta: em 02/12 a Camila, da Believe, achou que o botão não funcionava.)
  const negociacoes = await prisma.negociacao.findMany({ where: { contactId: contact.id, tenantId: user.tenantId }, select: { id: true } });
  let motivo: string | null = null;
  if (negociacoes.length > 0) {
    const corpo = await req.json().catch(() => null);
    motivo = motivoValido((corpo as { motivo?: unknown } | null)?.motivo);
    if (!motivo) {
      return NextResponse.json(
        {
          code: "NEGOCIACOES",
          negociacoes: negociacoes.length,
          error: `Este contato tem ${negociacoes.length} negociação(ões) no funil. Se você excluir, o histórico delas é mantido e fica registrado que o contato foi excluído. Informe o motivo (de ${MOTIVO_MINIMO} a ${MOTIVO_MAXIMO} caracteres).`,
        },
        { status: 409 }
      );
    }
  }

  if (negociacoes.length > 0 && motivo) {
    await excluirContatoMantendoNegociacoes({ tenantId: user.tenantId, contato: contact, por: { id: user.id, name: user.name }, motivo });
    await logAudit({
      actor: user,
      action: "contact.delete",
      metadata: { waJid: contact.waJid, name: contact.name, negociacoesMantidas: negociacoes.length, motivo },
    });
    return NextResponse.json({ ok: true, negociacoesMantidas: negociacoes.length });
  }

  // onDelete: Cascade no schema cuida de apagar junto as conversas e mensagens desse contato.
  await prisma.contact.delete({ where: { id: contact.id } });

  await logAudit({ actor: user, action: "contact.delete", metadata: { waJid: contact.waJid, name: contact.name } });

  return NextResponse.json({ ok: true });
}
