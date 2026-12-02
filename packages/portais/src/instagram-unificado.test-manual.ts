// Instagram pelo login unificado (Login do Facebook para Empresas), contra um servidor falso da Meta.
// Rodar de packages/portais: npx tsx --tsconfig tsconfig.json src/instagram-unificado.test-manual.ts
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

const chamadas: { metodo: string; caminho: string; corpo: string; auth: string | null }[] = [];
let semInstagram = false;
const servidor = createServer(async (req, res) => {
  const corpo = await new Promise<string>((ok) => { let t = ""; req.on("data", (c) => (t += c)); req.on("end", () => ok(t)); });
  const u = new URL(req.url ?? "/", "http://x");
  chamadas.push({ metodo: req.method ?? "", caminho: u.pathname + u.search, corpo, auth: (req.headers.authorization as string) ?? null });
  const json = (o: unknown, status = 200) => { res.statusCode = status; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(o)); };
  if (u.pathname === "/v21.0/oauth/access_token") return json(u.searchParams.get("code") === "bom" ? { access_token: "SUAT1", token_type: "bearer" } : { error: { message: "code inválido", code: 100 } }, u.searchParams.get("code") === "bom" ? 200 : 400);
  if (u.pathname === "/v21.0/debug_token") return json({ data: { granular_scopes: semInstagram ? [{ scope: "ads_read", target_ids: ["1"] }] : [{ scope: "instagram_basic", target_ids: ["17841400000000001"] }, { scope: "instagram_manage_messages", target_ids: ["17841400000000001"] }] } });
  if (u.pathname === "/v21.0/17841400000000001") return json({ id: "17841400000000001", username: "salesautomoveis", name: "Sales Automóveis" });
  if (u.pathname === "/v21.0/17841400000000001/subscribed_apps") return json({ success: true });
  if (u.pathname === "/v21.0/17841400000000001/messages") return json({ recipient_id: "555", message_id: "mid.1" });
  json({ error: { message: "rota inesperada " + u.pathname, code: 1 } }, 404);
});
async function main() {
await new Promise<void>((r) => servidor.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
Object.assign(process.env, { INSTAGRAM_CONFIG_ID: "2214304372853481", INSTAGRAM_OAUTH_URL: base, INSTAGRAM_API_URL: base, INSTAGRAM_GRAPH_URL: base });

const c = await import("./instagram/cliente");
const ok = (n: string) => console.log(`ok    ${n}`);
const app = { id: "991836220232854", segredo: "segredo-do-app" };

const url = new URL(c.urlDeAutorizacaoInstagram(app, "https://zap.exemplo.com.br/api/instagram/retorno", "estado1"));
assert.equal(url.pathname, "/v21.0/dialog/oauth");
assert.deepEqual([url.searchParams.get("client_id"), url.searchParams.get("config_id"), url.searchParams.get("response_type"), url.searchParams.get("override_default_response_type"), url.searchParams.get("state"), url.searchParams.get("redirect_uri")], ["991836220232854", "2214304372853481", "code", "true", "estado1", "https://zap.exemplo.com.br/api/instagram/retorno"]);
assert.equal(url.searchParams.get("scope"), null, "no login unificado quem manda é a configuração, não o scope");
ok("URL de login: config_id, código e retorno; sem scope");

const t = await c.trocarCodigoInstagram(app, "https://zap.exemplo.com.br/api/instagram/retorno", "bom");
assert.equal(t.token, "SUAT1");
assert.equal(t.expiraEm, undefined);
const longo = await c.tokenLongoInstagram(app, t.token, t.expiraEm);
assert.equal(longo.token, "SUAT1");
assert.ok(longo.expiraEm.getTime() > Date.now() + 365 * 86_400_000, "token de usuário do sistema não vence");
ok("código vira token; sem validade = token que não vence (a renovação diária o ignora)");
await assert.rejects(() => c.trocarCodigoInstagram(app, "x", "ruim"), /code inválido/);
ok("código recusado devolve o motivo da Meta");

const conta = await c.contaDoLoginUnificado(app, longo.token);
assert.equal(conta, "17841400000000001");
const dbg = chamadas.find((x) => x.caminho.startsWith("/v21.0/debug_token"))!;
assert.ok(dbg.caminho.includes("input_token=SUAT1") && dbg.caminho.includes(encodeURIComponent("991836220232854|segredo-do-app")));
ok("conta do Instagram vem dos escopos granulares do token (debug_token)");
semInstagram = true;
await assert.rejects(() => c.contaDoLoginUnificado(app, longo.token), /nenhuma conta do Instagram/);
semInstagram = false;
ok("login sem a conta do Instagram marcada: erro em português que diz o que fazer");

const p = await c.perfilInstagram(longo.token, conta);
assert.deepEqual(p, { id: "17841400000000001", username: "salesautomoveis", nome: "Sales Automóveis" });
await c.assinarMensagensInstagram(longo.token, conta);
const r = await c.enviarTextoInstagram(longo.token, "555", "Olá!", conta);
assert.equal(r.mid, "mid.1");
const envio = chamadas.find((x) => x.caminho === "/v21.0/17841400000000001/messages")!;
assert.equal(envio.auth, "Bearer SUAT1");
assert.deepEqual(JSON.parse(envio.corpo), { recipient: { id: "555" }, message: { text: "Olá!" } });
assert.ok(chamadas.some((x) => x.metodo === "POST" && x.caminho === "/v21.0/17841400000000001/subscribed_apps?subscribed_fields=messages"));
ok("perfil, assinatura do webhook e envio usam o id da conta (não 'me') e o token no cabeçalho");

await assert.rejects(() => c.renovarTokenInstagram("SUAT1"), /reconecte/);
ok("renovação no login unificado não finge renovar");

delete process.env.INSTAGRAM_CONFIG_ID;
const antigo = new URL(c.urlDeAutorizacaoInstagram(app, "https://zap.exemplo.com.br/api/instagram/retorno", "e"));
assert.equal(antigo.searchParams.get("scope"), "instagram_business_basic,instagram_business_manage_messages");
assert.equal(antigo.pathname, "/oauth/authorize");
ok("sem INSTAGRAM_CONFIG_ID o login do Instagram continua como antes");

servidor.close();
console.log("\ntudo certo");
}
main().catch((e) => { console.error(e); process.exit(1); });
