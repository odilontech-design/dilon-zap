import { NextResponse } from "next/server";
import { prisma } from "@dilon-zap/db";
import { ErroSdrCore, sdrDoTenant } from "@dilon-zap/sdr-core";
import { requireUser, type CurrentUser } from "@/lib/session";
import { recursosDoTenant } from "@/lib/plano";
import { podeSdr, type NivelSdr } from "./regras";
import { ErroSdr, repositorioSdr } from "./repositorio";

/**
 * O portão de todas as rotas e telas do SDR.
 *
 * Não usa exigirRecurso, que deixa o SUPERADMIN passar em qualquer empresa: aqui
 * o recurso precisa estar ligado na empresa da sessão, seja qual for o papel.
 * O papel é lido do banco porque o do JWT só muda no próximo login, e tirar o
 * acesso de alguém não pode esperar por isso.
 */
export type AcessoSdr =
  | { ok: true; user: CurrentUser; podeEscrever: boolean; podeOperar: boolean; repo: ReturnType<typeof repositorioSdr>; sdr: ReturnType<typeof sdrDoTenant> }
  | { ok: false; status: 403; erro: string };

export async function verificarAcessoSdr(nivel: NivelSdr): Promise<AcessoSdr> {
  const user = await requireUser();
  const [atual, recursos] = await Promise.all([
    prisma.user.findFirst({ where: { id: user.id, tenantId: user.tenantId, deactivatedAt: null }, select: { role: true } }),
    recursosDoTenant(user.tenantId),
  ]);
  if (!recursos.has("SDR")) return { ok: false, status: 403, erro: "o SDR não está disponível para esta empresa" };
  if (!atual || !podeSdr(atual.role, nivel)) return { ok: false, status: 403, erro: "seu perfil não tem acesso a esta ação do SDR" };
  return { ok: true, user, podeEscrever: podeSdr(atual.role, "escrever"), podeOperar: podeSdr(atual.role, "operar"), repo: repositorioSdr(user.tenantId), sdr: sdrDoTenant(user.tenantId) };
}

export function respostaDeErro(e: unknown) {
  if (e instanceof ErroSdr || e instanceof ErroSdrCore) return NextResponse.json({ error: e.message }, { status: e.status });
  throw e;
}

/** Lê o corpo JSON com teto de tamanho. O arquivo CSV (até 5 MB) viaja como texto dentro dele. */
export async function lerJson(req: Request, limiteBytes = 8 * 1024 * 1024): Promise<{ ok: true; dados: unknown } | { ok: false; resposta: NextResponse }> {
  const declarado = Number(req.headers.get("content-length") ?? 0);
  if (declarado > limiteBytes) return { ok: false, resposta: NextResponse.json({ error: "o arquivo é grande demais" }, { status: 413 }) };
  const texto = await req.text();
  if (texto.length > limiteBytes) return { ok: false, resposta: NextResponse.json({ error: "o arquivo é grande demais" }, { status: 413 }) };
  try {
    return { ok: true, dados: JSON.parse(texto) };
  } catch {
    return { ok: false, resposta: NextResponse.json({ error: "confira os dados informados" }, { status: 400 }) };
  }
}

export const recusa = (a: Extract<AcessoSdr, { ok: false }>) => NextResponse.json({ error: a.erro }, { status: a.status });

/** Com o erro do zod, devolve a primeira mensagem escrita para a pessoa (as que não são o padrão em inglês). */
export const dadosInvalidos = (erro?: { issues: { message: string; path: (string | number)[] }[] }) => {
  const propria = erro?.issues.find((i) => /[ãçéíóúâêô]|variável|link|precisa/i.test(i.message));
  return NextResponse.json({ error: propria ? propria.message : "confira os dados informados" }, { status: 400 });
};
