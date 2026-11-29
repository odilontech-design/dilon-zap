import { NextResponse } from "next/server";
import { prisma } from "@dilon-zap/db";
import { recusa, verificarAcessoSdr } from "@/lib/sdr/acesso";
import { periodoValido } from "@/lib/rotina/regras";

/**
 * As marcas e os números da Rotina da equipe num período, e o nome de quem marcou. Mesma regra de acesso do SDR (a
 * Rotina é a ferramenta de trabalho de quem prospecta): o recurso precisa estar ligado na empresa da sessão e o
 * papel precisa poder operar. Tudo filtrado pelo tenant da sessão.
 */
export async function GET(req: Request) {
  const acesso = await verificarAcessoSdr("operar");
  if (!acesso.ok) return recusa(acesso);
  const url = new URL(req.url);
  const de = url.searchParams.get("de") ?? "";
  const ate = url.searchParams.get("ate") ?? "";
  if (!periodoValido(de, ate)) return NextResponse.json({ error: "período inválido (máximo de 120 dias)" }, { status: 400 });
  const tenantId = acesso.user.tenantId;
  const [marcas, numeros] = await Promise.all([
    prisma.rotinaMarca.findMany({ where: { tenantId, dia: { gte: de, lte: ate } }, select: { dia: true, tarefa: true, userId: true } }),
    prisma.rotinaNumero.findMany({ where: { tenantId, dia: { gte: de, lte: ate } }, select: { dia: true, campo: true, valor: true } }),
  ]);
  const ids = [...new Set(marcas.map((m) => m.userId))];
  const pessoas = ids.length ? await prisma.user.findMany({ where: { tenantId, id: { in: ids } }, select: { id: true, name: true } }) : [];
  return NextResponse.json({ marcas, numeros, pessoas, euId: acesso.user.id });
}
