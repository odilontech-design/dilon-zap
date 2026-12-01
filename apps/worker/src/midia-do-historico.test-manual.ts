// Mídia do histórico: escolha das mensagens a baixar e reconhecimento do marcador.
// Rodar de apps/worker com: npx tsx src/midia-do-historico.test-manual.ts
import assert from "node:assert/strict";
import { ehMarcadorDeMidia, escolherMidiasParaBaixar, TAMANHO_MAXIMO_BYTES } from "./midia-do-historico";

const agora = 1_800_000_000_000;
const seg = (msAtras: number) => Math.floor((agora - msAtras) / 1000);
const h = 60 * 60 * 1000;

const escolhidas = escolherMidiasParaBaixar(
  [
    { id: "texto", timestampSeg: seg(1 * h), temMidia: false, tamanhoBytes: null },
    { id: "velha", timestampSeg: seg(49 * h), temMidia: true, tamanhoBytes: 1000 },
    { id: "grande", timestampSeg: seg(1 * h), temMidia: true, tamanhoBytes: TAMANHO_MAXIMO_BYTES + 1 },
    { id: "a", timestampSeg: seg(5 * h), temMidia: true, tamanhoBytes: 1000 },
    { id: "b", timestampSeg: seg(2 * h), temMidia: true, tamanhoBytes: null },
    { id: "c", timestampSeg: seg(10 * h), temMidia: true, tamanhoBytes: 500 },
  ],
  agora
);
assert.deepEqual(escolhidas.map((c) => c.id), ["b", "a", "c"], "só recentes, com mídia, no tamanho, mais novas primeiro");

const muitas = Array.from({ length: 100 }, (_, i) => ({ id: `m${i}`, timestampSeg: seg(i * 1000), temMidia: true, tamanhoBytes: 1 }));
assert.equal(escolherMidiasParaBaixar(muitas, agora).length, 60, "teto de 60 por importação");
assert.equal(escolherMidiasParaBaixar(muitas, agora, 48 * h, 5).length, 5);

for (const ok of ["[áudio]", "[imagem]", "[vídeo]", "[figurinha]", "[arquivo: 2ba8703d.pdf]", "[arquivo: sem nome]", " [áudio] "]) {
  assert.equal(ehMarcadorDeMidia(ok), true, ok);
}
for (const nao of ["Tudo ok para amanhã", "[áudio] oi", "legenda", "", "arquivo"]) {
  assert.equal(ehMarcadorDeMidia(nao), false, nao);
}

console.log("midia-do-historico: ok");
