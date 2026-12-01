/**
 * Diagnóstico de recebimento: o que CADA sessão recebe do WhatsApp, em números.
 *
 * Existe porque, em 01/12, Hemoderi e Believe passaram a "enviar mas não receber": o socket aparecia conectado, as mensagens
 * saíam, e nada entrava no Inbox, sem nenhum erro. Não havia como saber se o WhatsApp parou de mandar ou se o worker
 * recebia e engolia. Isto conta os pacotes que chegam (por tipo e por origem) e as mensagens que o Baileys entrega
 * (messages.upsert), sem guardar conteúdo nenhum.
 *
 * Só leitura: não muda nada do que o worker faz. Aparece em GET /internal/diagnostico e numa linha de log a cada 5 minutos.
 */

export type DiagSessao = {
  sessionId: string;
  tenantId: string;
  /** Quando este socket foi criado (ms). */
  iniciadaEm: number;
  /** Pacotes decodificados que chegaram do WhatsApp, por tipo (message, receipt, notification, ack, ib, iq, presence...). */
  porTipo: Record<string, number>;
  /** Pacotes "message" por origem: conversa individual, grupo, status (stories) ou outro. */
  mensagensPorOrigem: Record<"individual" | "grupo" | "status" | "outro", number>;
  ultimoPacoteEm: number | null;
  ultimaMensagemEm: number | null;
  ultimoReciboEm: number | null;
  /** Mensagens que o Baileys entregou ao nosso código (messages.upsert), por tipo do evento (notify, append). */
  upserts: Record<string, number>;
  ultimoUpsertEm: number | null;
};

export function novaDiag(sessionId: string, tenantId: string, agora = Date.now()): DiagSessao {
  return {
    sessionId,
    tenantId,
    iniciadaEm: agora,
    porTipo: {},
    mensagensPorOrigem: { individual: 0, grupo: 0, status: 0, outro: 0 },
    ultimoPacoteEm: null,
    ultimaMensagemEm: null,
    ultimoReciboEm: null,
    upserts: {},
    ultimoUpsertEm: null,
  };
}

export function origemDaMensagem(from: unknown): "individual" | "grupo" | "status" | "outro" {
  if (typeof from !== "string") return "outro";
  if (from === "status@broadcast") return "status";
  if (from.endsWith("@g.us")) return "grupo";
  if (from.endsWith("@lid") || from.endsWith("@s.whatsapp.net")) return "individual";
  return "outro";
}

/** Conta um pacote do WhatsApp. `frame` é o nó binário decodificado (ou bytes soltos, que ignoramos). */
export function registrarPacote(d: DiagSessao, frame: unknown, agora = Date.now()): void {
  if (!frame || typeof frame !== "object" || !("tag" in frame)) return;
  const f = frame as { tag?: unknown; attrs?: Record<string, unknown> };
  if (typeof f.tag !== "string") return;
  d.porTipo[f.tag] = (d.porTipo[f.tag] ?? 0) + 1;
  d.ultimoPacoteEm = agora;
  if (f.tag === "message") {
    d.mensagensPorOrigem[origemDaMensagem(f.attrs?.from)]++;
    d.ultimaMensagemEm = agora;
  }
  if (f.tag === "receipt") d.ultimoReciboEm = agora;
}

export function registrarUpsert(d: DiagSessao, tipo: string, quantidade: number, agora = Date.now()): void {
  d.upserts[tipo] = (d.upserts[tipo] ?? 0) + quantidade;
  d.ultimoUpsertEm = agora;
}

const minutosAtras = (t: number | null, agora: number) => (t === null ? null : Math.round((agora - t) / 60_000));

/** O retrato de uma sessão, pronto para JSON/log: tempos em "minutos atrás" para ler de relance. */
export function resumir(d: DiagSessao, agora = Date.now()) {
  return {
    sessao: d.sessionId.slice(0, 8),
    tenantId: d.tenantId.slice(0, 8),
    noArHaMin: Math.round((agora - d.iniciadaEm) / 60_000),
    pacotes: Object.values(d.porTipo).reduce((a, b) => a + b, 0),
    porTipo: d.porTipo,
    mensagensPorOrigem: d.mensagensPorOrigem,
    ultimoPacoteHaMin: minutosAtras(d.ultimoPacoteEm, agora),
    ultimaMensagemHaMin: minutosAtras(d.ultimaMensagemEm, agora),
    ultimoReciboHaMin: minutosAtras(d.ultimoReciboEm, agora),
    upserts: d.upserts,
    ultimoUpsertHaMin: minutosAtras(d.ultimoUpsertEm, agora),
  };
}
