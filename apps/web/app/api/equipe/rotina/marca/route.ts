import { NextResponse } from "next/server";
import { prisma } from "@dilon-zap/db";
import { dadosInvalidos, lerJson, recusa, verificarAcessoSdr } from "@/lib/sdr/acesso";
import { marcaSchema } from "@/lib/rotina/regras";

/** Marca ou desmarca uma tarefa do dia. Marcar duas vezes não duplica; quem marcou primeiro continua sendo o autor. */
export async function PUT(req: Request) {
  const acesso = await verificarAcessoSdr("operar");
  if (!acesso.ok) return recusa(acesso);
  const lido = await lerJson(req, 4 * 1024);
  if (!lido.ok) return lido.resposta;
  const p = marcaSchema.safeParse(lido.dados);
  if (!p.success) return dadosInvalidos(p.error);
  const tenantId = acesso.user.tenantId;
  const { dia, tarefa, feita } = p.data;
  if (feita) {
    await prisma.rotinaMarca.upsert({ where: { tenantId_dia_tarefa: { tenantId, dia, tarefa } }, create: { tenantId, dia, tarefa, userId: acesso.user.id }, update: {} });
  } else {
    await prisma.rotinaMarca.deleteMany({ where: { tenantId, dia, tarefa } });
  }
  return NextResponse.json({ ok: true });
}
