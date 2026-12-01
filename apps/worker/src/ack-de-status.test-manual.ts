// ACK dos pacotes de Status.
// Rodar de apps/worker com: npx tsx src/ack-de-status.test-manual.ts
import assert from "node:assert/strict";
import { ackDeStatus } from "./ack-de-status";

assert.deepEqual(ackDeStatus({ tag: "status", attrs: { id: "A1", from: "5511999999999@s.whatsapp.net", type: "media", participant: "x@lid" } }), {
  tag: "ack",
  attrs: { id: "A1", to: "5511999999999@s.whatsapp.net", class: "status", participant: "x@lid", type: "media" },
});
assert.deepEqual(ackDeStatus({ tag: "status", attrs: { id: "A2" } }), {
  tag: "ack",
  attrs: { id: "A2", to: "status@broadcast", class: "status" },
});
assert.equal(ackDeStatus({ tag: "status", attrs: {} }), null, "sem id não dá para confirmar");
assert.equal(ackDeStatus({ tag: "message", attrs: { id: "M1", from: "status@broadcast" } }), null, "só a tag status");
assert.equal(ackDeStatus({ tag: "receipt", attrs: { id: "R1" } }), null);
assert.equal(ackDeStatus(new Uint8Array([1, 2])), null);
assert.equal(ackDeStatus(null), null);

console.log("ack-de-status: ok");
