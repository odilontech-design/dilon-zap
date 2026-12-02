// Correção do número da OS do papel: validação e troca nos textos do Financeiro.
// Rodar de apps/web com: npx tsx lib/otica-corrigir-numero.test-manual.ts
import assert from "node:assert/strict";
import { ErroDeNumero, NUMERO_MAXIMO_DA_OS, trocarNumeroNoTexto, validarNumeroDaOS } from "./otica-corrigir-numero";

assert.equal(validarNumeroDaOS(17), 17);
assert.equal(validarNumeroDaOS(1), 1);
assert.equal(validarNumeroDaOS(NUMERO_MAXIMO_DA_OS), NUMERO_MAXIMO_DA_OS);
for (const ruim of [0, -5, 1.5, NUMERO_MAXIMO_DA_OS + 1, "17", null, undefined, NaN]) {
  assert.throws(() => validarNumeroDaOS(ruim), ErroDeNumero, String(ruim));
}

assert.equal(trocarNumeroNoTexto("OS 0017 · Claudio (talão antigo)", 17, 71), "OS 0071 · Claudio (talão antigo)");
assert.equal(trocarNumeroNoTexto("OS 0017: talão antigo, recebido na data do talão", 17, 12345), "OS 12345: talão antigo, recebido na data do talão");
assert.equal(trocarNumeroNoTexto("OS 0018 · Outro (talão antigo)", 17, 71), null, "texto de outra OS não é tocado");
assert.equal(trocarNumeroNoTexto("Venda avulsa", 17, 71), null);
// "OS 0017" não pode casar com "OS 00171" como prefixo de outro número de 5 dígitos? Aqui o formato é fixo por número.
assert.equal(trocarNumeroNoTexto("OS 17000 · X (talão antigo)", 17, 5), null, "número maior que 4 dígitos não confunde com o menor");

console.log("otica-corrigir-numero: ok");
