// Prévia da lista do Inbox.
// Rodar de apps/web com: npx tsx lib/previa-da-mensagem.test-manual.ts
import assert from "node:assert/strict";
import { previaDaMensagem } from "./previa-da-mensagem";

assert.equal(previaDaMensagem("Olá, tudo bem?", null), "Olá, tudo bem?");
assert.equal(previaDaMensagem("", null), "");
assert.equal(previaDaMensagem("", "AUDIO"), "🎤 Áudio");
assert.equal(previaDaMensagem("", "VIDEO"), "🎥 Vídeo");
assert.equal(previaDaMensagem("", "DOCUMENT", "contrato.pdf"), "📄 Documento");
assert.equal(previaDaMensagem("", "IMAGE"), "📷 Imagem");
assert.equal(previaDaMensagem("", "IMAGE", "figurinha.webp"), "🏷️ Figurinha");
assert.equal(previaDaMensagem("Segue o comprovante", "IMAGE"), "📷 Segue o comprovante");
assert.equal(previaDaMensagem("  ", "AUDIO"), "🎤 Áudio", "legenda só de espaços não conta");
assert.equal(previaDaMensagem("Ficha do cliente", "DOCUMENT"), "📄 Ficha do cliente");

console.log("previa-da-mensagem: ok");
