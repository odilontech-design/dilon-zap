import { NextResponse } from "next/server";
import { prisma } from "@dilon-zap/db";
import { dadosInvalidos, lerJson, recusa, verificarAcessoSdr } from "@/lib/sdr/acesso";
import { numeroSchema } from "@/lib/rotina/regras";

/** Grava (ou apaga, com valor nulo) o número do dia de um campo. */
export async function PUT(req: Request) {
  const acesso = await verificarAcessoSdr("operar");
  if (!acesso.ok) return recusa(acesso);
  const lido = await lerJson(req, 4 * 1024);
  if (!lido.ok) return lido.resposta;
  const p = numeroSchema.safeParse(lido.dados);
  if (!p.success) return dadosInvalidos(p.error);
  const tenantId = acesso.user.tenantId;
  const { dia, campo, valor } = p.data;
  if (valor === null) {
    await prisma.rotinaNumero.deleteMany({ where: { tenantId, dia, campo } });
  } else {
    await prisma.rotinaNumero.upsert({ where: { tenantId_dia_campo: { tenantId, dia, campo } }, create: { tenantId, dia, campo, valor, userId: acesso.user.id }, update: { valor, userId: acesso.user.id } });
  }
  return NextResponse.json({ ok: true });
}
