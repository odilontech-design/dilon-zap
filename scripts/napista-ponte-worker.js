/**
 * Ponte do endpoint de token do NaPista (Cloudflare Worker).
 *
 * Por quê: em 01/12 o servidor de login do NaPista de produção (auth.napista.com.br) passou a responder 403 a tudo que
 * sai da VPS do Zap (Hetzner, Alemanha), de modo que a troca do código de login e a renovação do token falhavam. Este
 * Worker recebe o POST do Zap e o repassa ao NaPista, de outro endereço de saída.
 *
 * Só repassa UMA coisa: POST /token (corpo de formulário) para o endpoint de token do realm marketplace-dealer. Exige o
 * cabeçalho x-relay-key igual ao segredo RELAY_KEY do Worker; sem isso é 401. Não guarda nada e não registra o corpo.
 *
 * Como instalar (Cloudflare > Workers & Pages > Create > Worker > Edit code, colar este arquivo):
 *   1. Settings > Variables and Secrets > adicionar o segredo RELAY_KEY (um texto longo e aleatório).
 *   2. Deploy. O endereço será algo como https://napista-ponte.<sua-conta>.workers.dev
 *   3. No servidor do Zap: NAPISTA_TOKEN_URL=https://napista-ponte.<sua-conta>.workers.dev/token
 *                          NAPISTA_TOKEN_RELAY_KEY=<o mesmo valor do RELAY_KEY>
 */
const DESTINO = "https://auth.napista.com.br/realms/marketplace-dealer/protocol/openid-connect/token";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== "POST" || url.pathname !== "/token") return new Response("not found", { status: 404 });
    if (!env.RELAY_KEY || request.headers.get("x-relay-key") !== env.RELAY_KEY) return new Response("unauthorized", { status: 401 });

    const resposta = await fetch(DESTINO, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: await request.text(),
    });
    return new Response(resposta.body, {
      status: resposta.status,
      headers: { "Content-Type": resposta.headers.get("Content-Type") ?? "application/json" },
    });
  },
};
