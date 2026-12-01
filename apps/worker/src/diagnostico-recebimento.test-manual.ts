// Diagnóstico de recebimento: conta pacotes por tipo e origem.
// Rodar de apps/worker com: npx tsx src/diagnostico-recebimento.test-manual.ts
import assert from "node:assert/strict";
import { novaDiag, origemDaMensagem, registrarPacote, registrarUpsert, resumir } from "./diagnostico-recebimento";

assert.equal(origemDaMensagem("5511999999999@s.whatsapp.net"), "individual");
assert.equal(origemDaMensagem("262577271636115@lid"), "individual");
assert.equal(origemDaMensagem("120363139893032285@g.us"), "grupo");
assert.equal(origemDaMensagem("status@broadcast"), "status");
assert.equal(origemDaMensagem(undefined), "outro");
assert.equal(origemDaMensagem("newsletter@newsletter"), "outro");

const t0 = 1_000_000;
const d = novaDiag("cmta5f9jk00b38d5t047yucyo", "cmta5f9jk00b38d5t047yucyo", t0);
registrarPacote(d, { tag: "message", attrs: { from: "262577271636115@lid" } }, t0 + 60_000);
registrarPacote(d, { tag: "message", attrs: { from: "status@broadcast" } }, t0 + 120_000);
registrarPacote(d, { tag: "message", attrs: { from: "120363@g.us" } }, t0 + 180_000);
registrarPacote(d, { tag: "receipt", attrs: {} }, t0 + 240_000);
registrarPacote(d, { tag: "ib", attrs: {} }, t0 + 250_000);
registrarPacote(d, new Uint8Array([1, 2, 3]), t0 + 260_000); // bytes soltos: ignorados
registrarPacote(d, null, t0 + 260_000);
registrarPacote(d, { attrs: {} }, t0 + 260_000); // sem tag: ignorado
registrarUpsert(d, "notify", 2, t0 + 270_000);
registrarUpsert(d, "append", 1, t0 + 280_000);

const r = resumir(d, t0 + 600_000);
assert.equal(r.pacotes, 5, "só nós com tag contam");
assert.deepEqual(r.porTipo, { message: 3, receipt: 1, ib: 1 });
assert.deepEqual(r.mensagensPorOrigem, { individual: 1, grupo: 1, status: 1, outro: 0 });
assert.equal(r.ultimaMensagemHaMin, 7, "última mensagem há 7 min (180 s depois do início, agora = 600 s)");
assert.equal(r.ultimoReciboHaMin, 6);
assert.deepEqual(r.upserts, { notify: 2, append: 1 });
assert.equal(r.noArHaMin, 10);
assert.equal(r.sessao, "cmta5f9j", "só o começo do id aparece");

// Sessão muda: nunca recebeu nada.
const muda = resumir(novaDiag("abc12345xyz", "ten12345xyz", t0), t0 + 300_000);
assert.deepEqual([muda.pacotes, muda.ultimaMensagemHaMin, muda.ultimoPacoteHaMin, muda.ultimoUpsertHaMin], [0, null, null, null]);

console.log("diagnostico-recebimento: ok");
