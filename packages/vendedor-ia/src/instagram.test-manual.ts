// Vendedor IA no Instagram: as partes puras (quem é a equipe, o texto sem formatação, o prompt do canal).
// Rodar com: npx tsx packages/vendedor-ia/src/instagram.test-manual.ts --sem-banco
import { AUTOR_IA, ECO_AUTOMATICO_MS, paraInstagram, paraRegras, type MensagemDoInstagram } from "./instagram";
import { decidir, ESPERA_MS, montarHistorico } from "./regras";
import { montarSistema } from "./prompt";

let falhas = 0;
function checa(nome: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas++;
  console.log(`${ok ? "ok  " : "FALHA"}  ${nome}${ok ? "" : `  (obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)})`}`);
}

const t = (s: number) => new Date(Date.UTC(2026, 11, 5, 15, 0, s));
const cli = (s: number, texto: string): MensagemDoInstagram => ({ direcao: "ENTRADA", texto, enviadaEm: t(s), enviadaPorId: null });
const loja = (s: number, texto: string, enviadaPorId: string | null): MensagemDoInstagram => ({ direcao: "SAIDA", texto, enviadaEm: t(s), enviadaPorId });
const ligadoEm = t(-3600);
const decide = (msgs: MensagemDoInstagram[], agoraEm: number, conversa: Parameters<typeof decidir>[0]["conversa"] = null) =>
  decidir({ conversa, mensagens: paraRegras(msgs), ativadoEm: ligadoEm, atribuida: false, limiteAtingido: false }, t(agoraEm)).acao;

// --- quem é a equipe
checa("resposta da IA não é a equipe", paraRegras([cli(0, "oi"), loja(30, "Olá!", AUTOR_IA)]).map((m) => [m.senderUserId, m.deCelular]), [[null, false], [null, false]]);
checa("resposta feita pelo Zap é de uma pessoa", paraRegras([cli(0, "oi"), loja(60, "Olá!", "user-1")])[1].senderUserId, "user-1");
checa("resposta escrita no app do Instagram conta como equipe (celular)", paraRegras([cli(0, "oi"), loja(120, "Olá!", null)])[1].deCelular, true);
checa(
  "resposta automática do Instagram em poucos segundos NÃO é a equipe",
  paraRegras([cli(0, "oi"), loja(2, "Obrigado por nos enviar uma mensagem. Nosso horário é de 8h às 18h", null)])[1].deCelular,
  false
);
checa("passou do limite do eco automático: é uma pessoa", paraRegras([cli(0, "oi"), loja(ECO_AUTOMATICO_MS / 1000 + 5, "Já vou ver", null)])[1].deCelular, true);

// --- decisões (as regras do WhatsApp valem aqui)
checa("cliente escreveu e a IA nunca atendeu, depois de ligar: responde", decide([cli(0, "ainda tem o polo?")], ESPERA_MS / 1000 + 5), "responder");
checa("com a resposta automática do Instagram no meio, a IA ainda responde", decide([cli(0, "oi"), loja(2, "Obrigado por nos enviar uma mensagem", null), cli(10, "tem SUV?")], 10 + ESPERA_MS / 1000 + 5), "responder");
checa("mensagem seguinte logo depois: espera juntar", decide([cli(0, "oi"), cli(3, "tem polo?")], 4), "esperar");
checa("a equipe escreveu antes da IA chegar: a IA nem assume", decide([cli(0, "oi"), loja(200, "Bom dia, é o Douglas", "user-1"), cli(260, "tem polo?")], 300), "ignorar");
checa(
  "a equipe falou depois que a IA começou: a IA sai",
  decide([cli(0, "oi"), loja(20, "Olá!", AUTOR_IA), cli(50, "quero ver"), loja(100, "Vou te mostrar", "user-1")], 200, { status: "ATIVA", respondidoAte: t(0), turnos: 1, iniciadaEm: t(10) }),
  "transferir"
);
checa("já respondida: não responde de novo", decide([cli(0, "oi")], 120, { status: "ATIVA", respondidoAte: t(0), turnos: 1, iniciadaEm: t(10) }), "ignorar");
checa("conversa transferida fica com a equipe", decide([cli(0, "oi")], 120, { status: "TRANSFERIDA", respondidoAte: null, turnos: 1, iniciadaEm: t(10) }), "ignorar");
checa("mensagem de antes de ligar a IA não é respondida", decide([{ direcao: "ENTRADA", texto: "oi", enviadaEm: t(-7200), enviadaPorId: null }], 0), "ignorar");

// --- histórico enviado à API
checa(
  "histórico: o cliente é user e a IA/loja é assistant",
  montarHistorico(paraRegras([cli(0, "oi"), loja(30, "Olá!", AUTOR_IA), cli(60, "tem polo?")])),
  [{ role: "user", content: "oi" }, { role: "assistant", content: "Olá!" }, { role: "user", content: "tem polo?" }]
);

// --- texto sem formatação
checa("negrito, título e marcador saem do texto", paraInstagram("**Polo 2020**\n## Opções\n- Hatch\n- *Branco*"), "Polo 2020\nOpções\nHatch\nBranco");
checa("o texto cabe no limite do Instagram (1000)", paraInstagram("a".repeat(1500)).length, 1000);

// --- prompt do canal
const base = { nomeLoja: "Sales", nomeAssistente: "Assistente", instrucoes: null };
const pw = montarSistema(base);
const pi = montarSistema({ ...base, canal: "instagram" });
checa("WhatsApp: o prompt continua o mesmo de antes (fala em WhatsApp e em asterisco)", pw.includes("pelo WhatsApp da loja") && pw.includes("*um asterisco*") && !pw.includes("Neste canal"), true);
checa("WhatsApp: padrão e canal explícito são idênticos", montarSistema({ ...base, canal: "whatsapp" }) === pw, true);
checa("Instagram: fala em mensagens diretas, sem asterisco, pede o WhatsApp", pi.includes("mensagens diretas do Instagram da loja") && !pi.includes("*um asterisco*") && pi.includes("peça o WhatsApp com DDD"), true);

if (falhas) {
  console.error(`\n${falhas} falha(s)`);
  process.exit(1);
}
console.log("\ntudo certo");
