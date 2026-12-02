// Exclusão de contato com negociação: motivo, texto da nota e contato "fantasma" da negociação.
// Rodar de apps/web com: npx tsx lib/contato-excluido.test-manual.ts
import assert from "node:assert/strict";
import { contatoDaNegociacao, motivoValido, textoDaNotaDeExclusao } from "./contato-excluido";

assert.equal(motivoValido("  duplicado   no cadastro "), "duplicado no cadastro");
assert.equal(motivoValido("ok"), null, "curto demais");
assert.equal(motivoValido("   "), null);
assert.equal(motivoValido(undefined), null);
assert.equal(motivoValido(42), null);
assert.equal(motivoValido("x".repeat(301)), null);
assert.equal(motivoValido("x".repeat(300))?.length, 300);

// 02/12/2026 13:47 UTC = 10:47 em Brasília
const nota = textoDaNotaDeExclusao({ nome: "Kelly Barcellos Da Silva DC2", telefone: "5521969864680", por: "Camila", em: new Date("2026-12-02T13:47:00Z"), motivo: "cliente pediu para sair da base" });
assert.equal(nota, "Contato excluído por Camila em 02/12/2026 às 10:47. Contato: Kelly Barcellos Da Silva DC2 (5521969864680). Motivo: cliente pediu para sair da base");
assert.match(textoDaNotaDeExclusao({ nome: null, telefone: null, por: "Ana", em: new Date("2026-12-02T13:47:00Z"), motivo: "teste" }), /Contato: sem nome\. Motivo: teste$/);

const vivo = contatoDaNegociacao({ contact: { id: "c1", name: "Ana", phoneNumber: null, waJid: "5511999999999@s.whatsapp.net", avatarUrl: "u" }, contatoNome: null, contatoTelefone: null });
assert.deepEqual(vivo, { id: "c1", nome: "Ana", telefone: "5511999999999", avatarUrl: "u", excluido: false });
const lid = contatoDaNegociacao({ contact: { id: "c2", name: null, phoneNumber: null, waJid: "123@lid", avatarUrl: null }, contatoNome: null, contatoTelefone: null });
assert.equal(lid.telefone, null, "@lid não é número");
const morto = contatoDaNegociacao({ contact: null, contatoNome: "Kelly", contatoTelefone: "5521969864680" });
assert.deepEqual(morto, { id: "", nome: "Kelly", telefone: "5521969864680", avatarUrl: null, excluido: true });
assert.equal(contatoDaNegociacao({ contact: null, contatoNome: null, contatoTelefone: null }).nome, "Contato excluído");

console.log("contato-excluido: ok");
