import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { exigirRecurso } from "@/lib/plano";
import { logAudit } from "@/lib/audit";
import { corrigirNumeroDaOSHistorica, ErroDeNumero } from "@/lib/otica-corrigir-numero";

const schema = z.object({ numero: z.number().int() });

/**
 * Corrige o número de uma OS do papel. A OS e os dois textos do Financeiro que o talão criou mudam juntos;
 * a sequência das OS feitas no sistema não é tocada.
 */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const user = await requireUser();
  const bloqueio = await exigirRecurso(user, "OTICA");
  if (bloqueio) return bloqueio;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "informe o número da OS (só dígitos)" }, { status: 400 });

  try {
    const r = await corrigirNumeroDaOSHistorica(user.tenantId, params.id, parsed.data.numero);
    if (r.de !== r.para) await logAudit({ actor: user, action: "otica.os.numero_corrigido", metadata: { de: r.de, para: r.para } });
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    if (e instanceof ErroDeNumero) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
