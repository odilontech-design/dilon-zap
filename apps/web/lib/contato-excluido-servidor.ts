import { prisma } from "@dilon-zap/db";
import { textoDaNotaDeExclusao } from "./contato-excluido";

type ContatoParaExcluir = { id: string; name: string | null; waName: string | null; phoneNumber: string | null; waJid: string };

/**
 * Exclui um contato SEM levar as negociações dele: cada uma guarda o nome e o telefone do contato, quem o excluiu,
 * quando e por quê, e ganha uma nota com esse registro (aparece no CRM como qualquer nota).
 *
 * Tudo numa transação. Desliga as negociações do contato ANTES de apagá-lo: se o banco ainda tiver a regra antiga
 * (negociação presa ao contato e apagada junto), o desligamento falha, a transação desfaz e nada é apagado.
 */
export async function excluirContatoMantendoNegociacoes(i: {
  tenantId: string;
  contato: ContatoParaExcluir;
  por: { id: string; name: string };
  motivo: string;
  agora?: Date;
}): Promise<{ negociacoesMantidas: number }> {
  const agora = i.agora ?? new Date();
  const { contato } = i;
  const telefone = contato.phoneNumber ?? (contato.waJid.endsWith("@s.whatsapp.net") ? contato.waJid.split("@")[0] : null);
  const nome = contato.name ?? contato.waName ?? null;
  const texto = textoDaNotaDeExclusao({ nome, telefone, por: i.por.name, em: agora, motivo: i.motivo });

  return prisma.$transaction(async (tx) => {
    const negociacoes = await tx.negociacao.findMany({ where: { contactId: contato.id, tenantId: i.tenantId }, select: { id: true } });
    await tx.negociacao.updateMany({
      where: { contactId: contato.id, tenantId: i.tenantId },
      data: { contactId: null, contatoNome: nome, contatoTelefone: telefone, contatoExcluidoEm: agora, contatoExcluidoPor: i.por.name, contatoExcluidoMotivo: i.motivo },
    });
    await tx.negociacaoNota.createMany({
      data: negociacoes.map((n) => ({ tenantId: i.tenantId, negociacaoId: n.id, texto, porUserId: i.por.id, porNome: i.por.name, em: agora })),
    });
    await tx.contact.delete({ where: { id: contato.id } });
    return { negociacoesMantidas: negociacoes.length };
  });
}
