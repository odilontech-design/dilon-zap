/**
 * Confirmação (ACK) dos pacotes de Status.
 *
 * O WhatsApp entrega as atualizações de Status (os "stories") de TODOS os contatos como pacotes de tag "status", e
 * espera uma confirmação (ack, class="status") de cada um. O Baileys 7.0.0-rc14 não tem tratador para essa tag: nada
 * confirma. Em 01/12 isso apareceu assim:
 *  - o servidor mandava ~100 pacotes "status" e parava (as sessões grandes, Hemoderi e Believe, travavam em 105 pacotes
 *    "status" e não recebiam mais nada: nem mensagem, nem recibo, nem notificação, as conexões "surdas");
 *  - de 10 em 15 minutos ele derrubava a conexão com stream:error contendo <ack class="status" type="media" id=...>,
 *    o pacote que ficou sem confirmação.
 * Quem tem poucos contatos com Status (Guttierres, Dilon Tech) nunca enche a janela e funciona.
 *
 * Função pura: dado o pacote, devolve o ack a enviar (ou null se não é um pacote de Status confirmável).
 */

export type NoBinario = { tag?: unknown; attrs?: Record<string, string> };

export type AckDeStatus = { tag: "ack"; attrs: Record<string, string> };

export function ackDeStatus(frame: unknown): AckDeStatus | null {
  if (!frame || typeof frame !== "object" || !("tag" in frame)) return null;
  const no = frame as NoBinario;
  if (no.tag !== "status") return null;
  const id = no.attrs?.id;
  if (!id) return null;
  const attrs: Record<string, string> = { id, to: no.attrs?.from || "status@broadcast", class: "status" };
  if (no.attrs?.participant) attrs.participant = no.attrs.participant;
  if (no.attrs?.recipient) attrs.recipient = no.attrs.recipient;
  if (no.attrs?.type) attrs.type = no.attrs.type;
  return { tag: "ack", attrs };
}
