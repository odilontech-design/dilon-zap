/**
 * Cliente da API do Instagram (Instagram API com Instagram Login) para a caixa
 * de entrada da loja: conectar a conta profissional por OAuth, ler o perfil de
 * quem escreve e responder as mensagens diretas.
 *
 * Endereços e campos escritos a partir da documentação pública da Meta (a
 * confirmar na homologação do app). Os três endereços-base podem ser trocados
 * por variável de ambiente, o que permite testar contra um servidor falso.
 */

/**
 * Dois jeitos de a Meta liberar o Instagram:
 *  - "login do Instagram" (instagram_business_*): o dono entra direto no Instagram. A Meta tirou isso dos apps novos.
 *  - "login unificado" (Login do Facebook para Empresas): o login usa uma CONFIGURAÇÃO (config_id) com a conta do
 *    Instagram como ativo, e a API é a graph.facebook.com. Liga-se pondo INSTAGRAM_CONFIG_ID no servidor.
 * Sem INSTAGRAM_CONFIG_ID, tudo segue como antes (login do Instagram).
 */
export const configIdInstagram = (): string | null => process.env.INSTAGRAM_CONFIG_ID?.trim() || null;
export const modoUnificado = () => !!configIdInstagram();

const oauth = () => (process.env.INSTAGRAM_OAUTH_URL ?? (modoUnificado() ? "https://www.facebook.com" : "https://www.instagram.com")).replace(/\/$/, "");
const api = () => (process.env.INSTAGRAM_API_URL ?? (modoUnificado() ? "https://graph.facebook.com" : "https://api.instagram.com")).replace(/\/$/, "");
const graph = () => (process.env.INSTAGRAM_GRAPH_URL ?? (modoUnificado() ? "https://graph.facebook.com" : "https://graph.instagram.com")).replace(/\/$/, "");
const VERSAO = "v21.0";
/** Token que não vence (usuário do sistema): a renovação diária o ignora. */
const SEM_VENCIMENTO_MS = 3650 * 86_400_000;

export const ESCOPOS_INSTAGRAM = ["instagram_business_basic", "instagram_business_manage_messages"];

export type AppInstagram = { id: string; segredo: string };

export function appInstagramDoAmbiente(): AppInstagram | null {
  const id = process.env.INSTAGRAM_APP_ID;
  const segredo = process.env.INSTAGRAM_APP_SECRET;
  return id && segredo ? { id, segredo } : null;
}

export class ErroInstagram extends Error {
  constructor(
    message: string,
    readonly codigo?: number,
    readonly subcodigo?: number,
  ) {
    super(message);
    this.name = "ErroInstagram";
  }
  /** Passou a janela de 24 h desde a última mensagem do cliente: não dá mais para responder. */
  get foraDaJanela() {
    return this.codigo === 10 && this.subcodigo === 2534022;
  }
  /** O token foi revogado ou venceu: a loja precisa reconectar. */
  get tokenInvalido() {
    return this.codigo === 190;
  }
}

async function chamar<T>(url: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new ErroInstagram("O Instagram não respondeu. Tente de novo em instantes.");
  }
  const texto = await r.text();
  let j: any = null;
  try {
    j = texto ? JSON.parse(texto) : null;
  } catch {
    // resposta que não é JSON: tratada abaixo
  }
  if (!r.ok || j?.error || j?.error_message) {
    const e = j?.error ?? j ?? {};
    throw new ErroInstagram(String(e.message ?? e.error_message ?? `Instagram respondeu ${r.status}`).slice(0, 300), typeof e.code === "number" ? e.code : undefined, typeof e.error_subcode === "number" ? e.error_subcode : undefined);
  }
  return j as T;
}

export function urlDeAutorizacaoInstagram(app: AppInstagram, redirectUri: string, state: string): string {
  const config = configIdInstagram();
  if (config) {
    const u = new URLSearchParams({ client_id: app.id, redirect_uri: redirectUri, state, config_id: config, response_type: "code", override_default_response_type: "true" });
    return `${oauth()}/${VERSAO}/dialog/oauth?${u}`;
  }
  const q = new URLSearchParams({ client_id: app.id, redirect_uri: redirectUri, response_type: "code", scope: ESCOPOS_INSTAGRAM.join(","), state, enable_fb_login: "0", force_authentication: "1" });
  return `${oauth()}/oauth/authorize?${q}`;
}

/** O "code" do retorno vira um token de curta duração (1 h) e o id da conta. */
export async function trocarCodigoInstagram(app: AppInstagram, redirectUri: string, code: string): Promise<{ token: string; userId: string; expiraEm?: Date }> {
  if (modoUnificado()) {
    const q = new URLSearchParams({ client_id: app.id, client_secret: app.segredo, redirect_uri: redirectUri, code });
    const j = await chamar<{ access_token?: string; expires_in?: number }>(`${api()}/${VERSAO}/oauth/access_token?${q}`);
    if (!j.access_token) throw new ErroInstagram("A Meta não devolveu o token do login.");
    // Sem expires_in = token de usuário do sistema, que não vence.
    return { token: j.access_token, userId: "", expiraEm: j.expires_in ? new Date(Date.now() + j.expires_in * 1000) : undefined };
  }
  const corpo = new URLSearchParams({ client_id: app.id, client_secret: app.segredo, grant_type: "authorization_code", redirect_uri: redirectUri, code: code.replace(/#_$/, "") });
  const j = await chamar<{ access_token?: string; user_id?: string | number; data?: { access_token: string; user_id: string | number }[] }>(`${api()}/oauth/access_token`, { method: "POST", body: corpo });
  const d = j.data?.[0] ?? j;
  if (!d.access_token || d.user_id === undefined) throw new ErroInstagram("O Instagram não devolveu o token.");
  return { token: d.access_token, userId: String(d.user_id) };
}

/** Token de curta duração → de longa duração (60 dias). */
export async function tokenLongoInstagram(app: AppInstagram, tokenCurto: string, expiraEmDoLogin?: Date): Promise<{ token: string; expiraEm: Date }> {
  if (modoUnificado()) {
    if (!expiraEmDoLogin) return { token: tokenCurto, expiraEm: new Date(Date.now() + SEM_VENCIMENTO_MS) };
    // Token de usuário comum: troca por um de 60 dias. Se a troca falhar, fica o que veio (a loja reconecta quando vencer).
    try {
      const q = new URLSearchParams({ grant_type: "fb_exchange_token", client_id: app.id, client_secret: app.segredo, fb_exchange_token: tokenCurto });
      const j = await chamar<{ access_token: string; expires_in?: number }>(`${api()}/${VERSAO}/oauth/access_token?${q}`);
      return { token: j.access_token, expiraEm: new Date(Date.now() + (j.expires_in ?? 60 * 86_400) * 1000) };
    } catch {
      return { token: tokenCurto, expiraEm: expiraEmDoLogin };
    }
  }
  const q = new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: app.segredo, access_token: tokenCurto });
  const j = await chamar<{ access_token: string; expires_in: number }>(`${graph()}/access_token?${q}`);
  return { token: j.access_token, expiraEm: new Date(Date.now() + j.expires_in * 1000) };
}

/** Renova o token de longa duração (vale mais 60 dias a partir de agora). */
export async function renovarTokenInstagram(token: string): Promise<{ token: string; expiraEm: Date }> {
  // No login unificado não há renovação: o token vence e a loja reconecta (o de usuário do sistema nunca vence).
  if (modoUnificado()) throw new ErroInstagram("No login unificado a conexão não se renova sozinha: reconecte o Instagram.");
  const q = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token });
  const j = await chamar<{ access_token: string; expires_in: number }>(`${graph()}/refresh_access_token?${q}`);
  return { token: j.access_token, expiraEm: new Date(Date.now() + j.expires_in * 1000) };
}

export type PerfilInstagram = { id: string; username: string; nome: string | null };

/**
 * No login unificado, quais contas do Instagram a pessoa liberou: a Meta devolve em debug_token, em `granular_scopes`,
 * os ids dos ativos de cada permissão. A primeira conta do Instagram liberada é a da loja.
 */
export async function contaDoLoginUnificado(app: AppInstagram, token: string): Promise<string> {
  const q = new URLSearchParams({ input_token: token, access_token: `${app.id}|${app.segredo}` });
  const j = await chamar<{ data?: { granular_scopes?: { scope?: string; target_ids?: (string | number)[] }[] } }>(`${graph()}/${VERSAO}/debug_token?${q}`);
  let escopos = j.data?.granular_scopes ?? [];
  const daConta = (lista: typeof escopos) => lista.find((g) => g.scope?.startsWith("instagram_") && g.target_ids?.length)?.target_ids?.[0];
  if (daConta(escopos) !== undefined) return String(daConta(escopos));
  // Com o token do app a Meta pode omitir os ativos: pergunta de novo com o próprio token da pessoa.
  try {
    const q2 = new URLSearchParams({ input_token: token, access_token: token });
    const j2 = await chamar<{ data?: { granular_scopes?: { scope?: string; target_ids?: (string | number)[] }[] } }>(`${graph()}/${VERSAO}/debug_token?${q2}`);
    const outros = j2.data?.granular_scopes ?? [];
    if (daConta(outros) !== undefined) return String(daConta(outros));
    if (outros.length > escopos.length) escopos = outros;
  } catch {
    // segue para as outras tentativas
  }
  // A Meta nem sempre lista a conta do Instagram nos escopos: tenta pelas Páginas e pelo portfólio liberados.
  const auth = { headers: { Authorization: `Bearer ${token}` } };
  const tenta = async (caminho: string, extrair: (r: any) => string | undefined): Promise<string | undefined> => {
    try {
      return extrair(await chamar<any>(`${graph()}/${VERSAO}/${caminho}`, auth));
    } catch {
      return undefined;
    }
  };
  const doTipo = (...nomes: string[]) => escopos.filter((g) => g.scope && nomes.includes(g.scope)).flatMap((g) => (g.target_ids ?? []).map(String));
  const achou =
    (await tenta("me/accounts?fields=instagram_business_account&limit=25", (r) => r?.data?.find((p: any) => p?.instagram_business_account?.id)?.instagram_business_account?.id)) ??
    (await (async () => {
      for (const pagina of doTipo("pages_show_list", "pages_messaging", "pages_read_engagement")) {
        const id = await tenta(`${encodeURIComponent(pagina)}?fields=instagram_business_account`, (r) => r?.instagram_business_account?.id);
        if (id) return id;
      }
    })()) ??
    (await (async () => {
      for (const negocio of doTipo("business_management")) {
        for (const aresta of ["owned_instagram_accounts", "instagram_business_accounts", "client_instagram_accounts"]) {
          const id = await tenta(`${encodeURIComponent(negocio)}/${aresta}?fields=id,username&limit=25`, (r) => r?.data?.[0]?.id);
          if (id) return id;
        }
      }
    })());
  if (achou) return String(achou);
  // Token de usuário do sistema: ele representa um portfólio empresarial, e as contas do Instagram liberadas são dele.
  const negocio = await tenta("me?fields=business", (r) => r?.business?.id);
  const arestas = ["owned_instagram_accounts", "instagram_business_accounts", "client_instagram_accounts"];
  const resultadoPortfolio: string[] = [];
  if (negocio) {
    for (const aresta of arestas) {
      try {
        const r = await chamar<any>(`${graph()}/${VERSAO}/${encodeURIComponent(String(negocio))}/${aresta}?fields=id,username&limit=25`, auth);
        const lista: { id?: string; username?: string }[] = Array.isArray(r?.data) ? r.data : [];
        resultadoPortfolio.push(`${aresta}=ok(${lista.length})`);
        if (lista[0]?.id) return String(lista[0].id);
      } catch (e) {
        resultadoPortfolio.push(`${aresta}=${e instanceof Error ? e.message.slice(0, 60) : "erro"}`);
      }
    }
  }
  console.error(`[instagram] portfólio do token: ${negocio ? "encontrado" : "não encontrado (me?fields=business vazio)"}${resultadoPortfolio.length ? " | " + resultadoPortfolio.join(" | ") : ""}`);
  // Diagnóstico para o log do servidor (só rotas e códigos de resultado: nunca token nem ids): o que esse token enxerga.
  const sonda = async (rota: string) => {
    try {
      const r = await chamar<any>(`${graph()}/${VERSAO}/${rota}`, auth);
      return `${rota.split("?")[0]}=ok(${Array.isArray(r?.data) ? r.data.length : Object.keys(r ?? {}).join("+")})`;
    } catch (e) {
      return `${rota.split("?")[0]}=${e instanceof Error ? e.message.slice(0, 80) : "erro"}`;
    }
  };
  console.error("[instagram] sondagem do token:", (await Promise.all(["me?fields=id,name,business", "me/permissions", "me/accounts?limit=5", "me/businesses?limit=5", "me/instagram_accounts?limit=5"].map(sonda))).join(" | "));
  // Só os nomes dos escopos e quantos ativos cada um trouxe (nunca token nem ids): diz à Dilon o que a Meta liberou.
  const resumo = escopos.map((g) => `${g.scope}(${g.target_ids?.length ?? 0})`).join(", ") || "nenhum";
  throw new ErroInstagram(`O login não liberou nenhuma conta do Instagram. Conecte de novo e, na tela da Meta, marque a conta do Instagram da loja. (Meta liberou: ${resumo})`);
}

export async function perfilInstagram(token: string, contaId?: string): Promise<PerfilInstagram> {
  if (modoUnificado()) {
    if (!contaId) throw new ErroInstagram("Faltou o id da conta do Instagram.");
    const j = await chamar<{ id?: string; username?: string; name?: string }>(`${graph()}/${VERSAO}/${encodeURIComponent(contaId)}?fields=id,username,name`, { headers: { Authorization: `Bearer ${token}` } });
    if (!j.username) throw new ErroInstagram("A Meta não devolveu o perfil da conta do Instagram.");
    return { id: String(j.id ?? contaId), username: j.username, nome: j.name ?? null };
  }
  const j = await chamar<{ user_id?: string; id?: string; username?: string; name?: string }>(`${graph()}/${VERSAO}/me?fields=user_id,username,name,account_type`, { headers: { Authorization: `Bearer ${token}` } });
  const id = j.user_id ?? j.id;
  if (!id || !j.username) throw new ErroInstagram("O Instagram não devolveu o perfil da conta.");
  return { id: String(id), username: j.username, nome: j.name ?? null };
}

/** Quem está escrevendo (nome e @), para a lista de conversas; falhar aqui não impede de mostrar a mensagem. */
export async function perfilDoContatoInstagram(token: string, igsid: string): Promise<{ nome: string | null; username: string | null } | null> {
  try {
    const j = await chamar<{ name?: string; username?: string }>(`${graph()}/${VERSAO}/${encodeURIComponent(igsid)}?fields=name,username`, { headers: { Authorization: `Bearer ${token}` } });
    return { nome: j.name ?? null, username: j.username ?? null };
  } catch {
    return null;
  }
}

/** Pede ao Instagram que mande as mensagens recebidas para o nosso webhook. */
export async function assinarMensagensInstagram(token: string, contaId?: string): Promise<void> {
  const quem = modoUnificado() && contaId ? encodeURIComponent(contaId) : "me";
  await chamar(`${graph()}/${VERSAO}/${quem}/subscribed_apps?subscribed_fields=messages`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
}

/** Responde uma mensagem direta (só vale até 24 h depois da última mensagem do cliente). */
export async function enviarTextoInstagram(token: string, igsid: string, texto: string, contaId?: string): Promise<{ mid: string }> {
  const quem = modoUnificado() && contaId ? encodeURIComponent(contaId) : "me";
  const j = await chamar<{ message_id?: string; recipient_id?: string }>(`${graph()}/${VERSAO}/${quem}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ recipient: { id: igsid }, message: { text: texto.slice(0, 1000) } }),
  });
  if (!j.message_id) throw new ErroInstagram("O Instagram não confirmou o envio.");
  return { mid: j.message_id };
}
