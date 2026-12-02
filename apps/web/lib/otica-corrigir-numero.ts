import { prisma, type Prisma } from "@dilon-zap/db";
import { numeroOS } from "@/lib/otica-regras";

export class ErroDeNumero extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export const NUMERO_MAXIMO_DA_OS = 9_999_999;

/** Número de talão: inteiro, de 1 a 9.999.999 (a busca do histórico aceita até 7 dígitos). */
export function validarNumeroDaOS(n: unknown): number {
  if (typeof n !== "number" || !Number.isInteger(n)) throw new ErroDeNumero("informe o número da OS (só dígitos)");
  if (n < 1 || n > NUMERO_MAXIMO_DA_OS) throw new ErroDeNumero(`o número da OS vai de 1 a ${NUMERO_MAXIMO_DA_OS}`);
  return n;
}

/** Troca o começo "OS 0017" de um texto do Financeiro pelo número novo; devolve null se o texto não começa pelo número antigo. */
export function trocarNumeroNoTexto(texto: string, antigo: number, novo: number): string | null {
  const de = `OS ${numeroOS(antigo)}`;
  return texto.startsWith(de) ? `OS ${numeroOS(novo)}${texto.slice(de.length)}` : null;
}

/**
 * Corrige o número de uma OS do papel (o talão é lido por IA e a pessoa também digita errado; o número errado
 * atrapalha a busca, o Histórico e a conferência com o talão).
 *
 * Só a OS do papel: a OS feita no sistema segue a sequência da empresa (OticaConfig.proximoNumeroOS) e o número dela
 * já saiu em mensagens, recibos e movimentos de estoque. A sequência NÃO muda: a criação de OS já pula número ocupado.
 *
 * O número aparece em dois textos do Financeiro que o próprio talão criou (descrição da conta e observação do
 * pagamento) e a correção de data procura o pagamento por esse texto, então eles mudam junto. Conta lançada à mão não é tocada.
 */
export async function corrigirNumeroNaTransacao(tx: Prisma.TransactionClient, tenantId: string, ordemId: string, numeroNovo: number) {
  const novo = validarNumeroDaOS(numeroNovo);
  const ordem = await tx.ordemServico.findFirst({
    where: { id: ordemId, tenantId },
    select: { id: true, numero: true, historica: true, etapa: true, contaId: true },
  });
  if (!ordem) throw new ErroDeNumero("OS não encontrada", 404);
  if (!ordem.historica) throw new ErroDeNumero("só o número de OS do papel se corrige aqui; as feitas no sistema seguem a sequência", 409);
  if (ordem.etapa === "CANCELADA") throw new ErroDeNumero("OS cancelada não pode ser editada", 409);
  if (ordem.numero === novo) return { de: ordem.numero, para: novo, financeiro: false };

  const ocupada = await tx.ordemServico.findUnique({ where: { tenantId_numero: { tenantId, numero: novo } }, select: { id: true } });
  if (ocupada) throw new ErroDeNumero(`já existe a OS ${numeroOS(novo)}`, 409);

  await tx.ordemServico.update({ where: { id: ordem.id }, data: { numero: novo } });

  let financeiro = false;
  if (ordem.contaId) {
    const conta = await tx.contaReceber.findFirst({
      where: { id: ordem.contaId, tenantId, descricao: { startsWith: `OS ${numeroOS(ordem.numero)}`, contains: "(talão antigo)" } },
      select: { id: true, descricao: true },
    });
    if (conta) {
      const descricao = conta.descricao ? trocarNumeroNoTexto(conta.descricao, ordem.numero, novo) : null;
      if (descricao) await tx.contaReceber.update({ where: { id: conta.id }, data: { descricao } });
      const pagamentos = await tx.pagamento.findMany({
        where: { contaId: conta.id, observacao: { startsWith: `OS ${numeroOS(ordem.numero)}: talão antigo` } },
        select: { id: true, observacao: true },
      });
      for (const p of pagamentos) {
        const observacao = p.observacao ? trocarNumeroNoTexto(p.observacao, ordem.numero, novo) : null;
        if (observacao) await tx.pagamento.update({ where: { id: p.id }, data: { observacao } });
      }
      financeiro = true;
    }
  }
  return { de: ordem.numero, para: novo, financeiro };
}

export async function corrigirNumeroDaOSHistorica(tenantId: string, ordemId: string, numero: number) {
  try {
    return await prisma.$transaction((tx) => corrigirNumeroNaTransacao(tx, tenantId, ordemId, numero));
  } catch (e) {
    // Duas pessoas corrigindo para o mesmo número ao mesmo tempo: a trava do banco vence.
    if (typeof e === "object" && e && "code" in e && (e as { code?: string }).code === "P2002") {
      throw new ErroDeNumero(`já existe a OS ${numeroOS(numero)}`, 409);
    }
    throw e;
  }
}
