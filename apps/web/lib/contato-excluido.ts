/**
 * Exclusão de contato que tem negociação no funil.
 *
 * Antes, o servidor barrava (409) e a tela ignorava a resposta: em 02/12 a Camila (Believe) clicava em "Excluir" e nada
 * acontecia. Agora a pessoa pode excluir, informando o motivo: a negociação FICA, com todo o histórico (etapas, notas,
 * itens), sem o contato; e na negociação fica registrado quem excluiu, quando e por quê.
 */

export const MOTIVO_MINIMO = 3;
export const MOTIVO_MAXIMO = 300;

/** O motivo digitado, limpo; null se for curto demais ou não for texto. */
export function motivoValido(m: unknown): string | null {
  if (typeof m !== "string") return null;
  const limpo = m.trim().replace(/\s+/g, " ");
  return limpo.length >= MOTIVO_MINIMO && limpo.length <= MOTIVO_MAXIMO ? limpo : null;
}

function quando(em: Date, fuso = "America/Sao_Paulo"): string {
  const d = em.toLocaleDateString("pt-BR", { timeZone: fuso });
  const h = em.toLocaleTimeString("pt-BR", { timeZone: fuso, hour: "2-digit", minute: "2-digit" });
  return `${d} às ${h}`;
}

/** O texto da nota que fica na negociação (aparece no CRM como qualquer outra nota). */
export function textoDaNotaDeExclusao(i: { nome: string | null; telefone: string | null; por: string; em: Date; motivo: string }): string {
  const quem = [i.nome?.trim() || "sem nome", i.telefone ? `(${i.telefone})` : null].filter(Boolean).join(" ");
  return `Contato excluído por ${i.por} em ${quando(i.em)}. Contato: ${quem}. Motivo: ${i.motivo}`;
}

type ContatoBase = { id: string; name: string | null; phoneNumber: string | null; waJid: string; avatarUrl: string | null };

/** O contato como a tela espera, mesmo depois de excluído (com o que ficou guardado na negociação). */
export function contatoDaNegociacao(n: { contact: ContatoBase | null; contatoNome: string | null; contatoTelefone: string | null }) {
  const c = n.contact;
  if (!c) return { id: "", nome: n.contatoNome ?? "Contato excluído", telefone: n.contatoTelefone, avatarUrl: null as string | null, excluido: true };
  return {
    id: c.id,
    nome: c.name,
    telefone: c.phoneNumber ?? (c.waJid.endsWith("@s.whatsapp.net") ? c.waJid.split("@")[0] : null),
    avatarUrl: c.avatarUrl,
    excluido: false,
  };
}
