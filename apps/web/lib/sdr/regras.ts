/**
 * Quem faz o que no SDR. Puro, para ter teste.
 *
 * Três níveis:
 * - ler: ver a fila, as empresas e o painel.
 * - operar: o trabalho do dia (registrar contato e resposta, nota, abrir o WhatsApp de uma abordagem JÁ aprovada,
 *   enviar e-mail aprovado, marcar como oportunidade). É o que o atendente faz.
 * - escrever: decidir. Perfis, campanhas, importações, lista de bloqueio, IA, preparar e aprovar mensagens e o lote.
 *   Só a gestão: prospecção e o que se diz em nome da empresa são decisão comercial.
 *
 * O Financeiro acompanha sem editar. SUPERADMIN entra como responsável da PRÓPRIA empresa, e o tenant continua
 * vindo da sessão (ver lib/papeis).
 */

export type NivelSdr = "ler" | "operar" | "escrever";

export function podeSdr(role: string | null | undefined, nivel: NivelSdr): boolean {
  if (role === "OWNER" || role === "SUPERADMIN") return true;
  if (role === "AGENT") return nivel === "ler" || nivel === "operar";
  return role === "FINANCEIRO" && nivel === "ler";
}
