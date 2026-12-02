// Ponte do endpoint de token do NaPista: escolha do endereço e do cabeçalho.
// Rodar de packages/portais com: npx tsx src/napista/token-ponte.test-manual.ts
import assert from "node:assert/strict";
import { cabecalhosDoTokenNapista, urlDoTokenNapista } from "./cliente";

const PRODUCAO = "https://auth.napista.com.br/realms/marketplace-dealer/protocol/openid-connect/token";
const TESTE = "https://auth.development.napista.com.br/realms/marketplace-dealer/protocol/openid-connect/token";

function com(env: Record<string, string | undefined>, f: () => void) {
  const antes = { ...process.env };
  for (const k of ["NAPISTA_AMBIENTE", "NAPISTA_AUTH_URL", "NAPISTA_TOKEN_URL", "NAPISTA_TOKEN_RELAY_KEY"]) delete process.env[k];
  for (const [k, v] of Object.entries(env)) if (v !== undefined) process.env[k] = v;
  try {
    f();
  } finally {
    for (const k of ["NAPISTA_AMBIENTE", "NAPISTA_AUTH_URL", "NAPISTA_TOKEN_URL", "NAPISTA_TOKEN_RELAY_KEY"]) {
      if (antes[k] === undefined) delete process.env[k];
      else process.env[k] = antes[k];
    }
  }
}

// Sem ponte: direto ao NaPista (produção por padrão, teste só com NAPISTA_AMBIENTE=development).
com({}, () => {
  assert.equal(urlDoTokenNapista(), PRODUCAO);
  assert.deepEqual(cabecalhosDoTokenNapista(), { "Content-Type": "application/x-www-form-urlencoded" });
});
com({ NAPISTA_AMBIENTE: "development" }, () => assert.equal(urlDoTokenNapista(), TESTE));
// Chave sem ponte não vai a lugar nenhum.
com({ NAPISTA_TOKEN_RELAY_KEY: "segredo" }, () => assert.equal(cabecalhosDoTokenNapista()["x-relay-key"], undefined));

// Com ponte: o endereço da ponte (sem "/" no fim) e a chave no cabeçalho.
com({ NAPISTA_TOKEN_URL: "https://ponte.exemplo.workers.dev/token/", NAPISTA_TOKEN_RELAY_KEY: " segredo " }, () => {
  assert.equal(urlDoTokenNapista(), "https://ponte.exemplo.workers.dev/token");
  assert.equal(cabecalhosDoTokenNapista()["x-relay-key"], "segredo");
});
// Ponte sem chave: não inventa cabeçalho (a ponte vai recusar e o erro aparece).
com({ NAPISTA_TOKEN_URL: "https://ponte.exemplo.workers.dev/token" }, () => assert.equal(cabecalhosDoTokenNapista()["x-relay-key"], undefined));
// Variável só com espaços conta como ausente.
com({ NAPISTA_TOKEN_URL: "   " }, () => assert.equal(urlDoTokenNapista(), PRODUCAO));

console.log("token-ponte: ok");
