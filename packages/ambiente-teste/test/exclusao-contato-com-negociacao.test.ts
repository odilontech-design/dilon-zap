import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { prisma } from "@dilon-zap/db";
import { excluirContatoMantendoNegociacoes } from "../../../apps/web/lib/contato-excluido-servidor";
import { excluirContatosEmLote } from "../../../apps/web/lib/contatos-lote";

/**
 * Excluir contato que tem negociação (Believe, 02/12): a negociação FICA, sem o contato, com o nome e o telefone dele,
 * quem excluiu, quando e por quê, e uma nota no CRM. Dados fictícios.
 */

describe("exclusão de contato com negociação (banco)", () => {
  let tenantId = "";
  let outroId = "";
  let userId = "";
  let funilId = "";
  let stageId = "";

  before(async () => {
    tenantId = (await prisma.tenant.create({ data: { name: "excl-neg", slug: "excl-neg-teste" } })).id;
    outroId = (await prisma.tenant.create({ data: { name: "excl-neg-outro", slug: "excl-neg-outro" } })).id;
    funilId = (await prisma.funil.create({ data: { tenantId, nome: "Vendas" } })).id;
    stageId = (await prisma.stage.create({ data: { tenantId, funilId, name: "Contato", position: 0 } })).id;
    userId = (await prisma.user.create({ data: { tenantId, name: "Camila", email: "camila-excl@teste.invalid", passwordHash: "x", role: "OWNER" } })).id;
  });

  after(async () => {
    await prisma.tenant.deleteMany({ where: { id: { in: [tenantId, outroId] } } });
  });

  async function contatoComNegociacoes(n: number, titulos: string[]) {
    const c = await prisma.contact.create({ data: { tenantId, waJid: `55000000070${n}@s.whatsapp.net`, name: `Cliente ${n}`, phoneNumber: `55000000070${n}` } });
    const negs = [];
    for (const titulo of titulos) {
      negs.push(await prisma.negociacao.create({ data: { tenantId, contactId: c.id, funilId, stageId, titulo, valorCents: 12345, status: "GANHA" } }));
    }
    return { c, negs };
  }

  test("a negociação continua, sem o contato, com o registro de quem excluiu, quando e por quê", async () => {
    const { c, negs } = await contatoComNegociacoes(1, ["Plano anual", "Renovação"]);
    await prisma.historicoDeEtapa.create({ data: { negociacaoId: negs[0].id, tipo: "CRIADA", paraStageId: stageId, paraEtapaNome: "Contato" } });
    const agora = new Date("2026-12-02T13:47:00Z");

    const r = await excluirContatoMantendoNegociacoes({
      tenantId,
      contato: { id: c.id, name: c.name, waName: null, phoneNumber: c.phoneNumber, waJid: c.waJid },
      por: { id: userId, name: "Camila" },
      motivo: "cadastro duplicado",
      agora,
    });
    assert.equal(r.negociacoesMantidas, 2);

    assert.equal(await prisma.contact.count({ where: { id: c.id } }), 0, "o contato foi excluído");
    assert.equal(await prisma.historicoDeEtapa.count({ where: { negociacaoId: negs[0].id } }), 1, "o histórico de etapas da negociação continua");
    const depois = await prisma.negociacao.findMany({ where: { id: { in: negs.map((n) => n.id) } }, orderBy: { titulo: "asc" } });
    assert.equal(depois.length, 2, "as duas negociações continuam");
    for (const n of depois) {
      assert.equal(n.contactId, null);
      assert.equal(n.contatoNome, "Cliente 1");
      assert.equal(n.contatoTelefone, "550000000701");
      assert.equal(n.contatoExcluidoPor, "Camila");
      assert.equal(n.contatoExcluidoMotivo, "cadastro duplicado");
      assert.equal(n.contatoExcluidoEm?.toISOString(), agora.toISOString());
      assert.equal(n.valorCents, 12345, "valor e status intactos");
      assert.equal(n.status, "GANHA");
    }
    const notas = await prisma.negociacaoNota.findMany({ where: { negociacaoId: { in: negs.map((n) => n.id) } } });
    assert.equal(notas.length, 2, "uma nota por negociação");
    for (const nota of notas) {
      assert.match(nota.texto, /^Contato excluído por Camila em 02\/12\/2026 às 10:47\. Contato: Cliente 1 \(550000000701\)\. Motivo: cadastro duplicado$/);
      assert.equal(nota.porNome, "Camila");
    }
  });

  test("contato sem negociação: só a exclusão, nada a registrar", async () => {
    const c = await prisma.contact.create({ data: { tenantId, waJid: "550000000702@s.whatsapp.net", name: "Sem funil" } });
    const r = await excluirContatoMantendoNegociacoes({ tenantId, contato: { id: c.id, name: c.name, waName: null, phoneNumber: null, waJid: c.waJid }, por: { id: userId, name: "Camila" }, motivo: "teste" });
    assert.equal(r.negociacoesMantidas, 0);
    assert.equal(await prisma.contact.count({ where: { id: c.id } }), 0);
  });

  test("a exclusão em lote continua recusando contato com negociação (não apaga em massa)", async () => {
    const { c, negs } = await contatoComNegociacoes(3, ["Fica"]);
    const r = await excluirContatosEmLote(tenantId, [c.id]);
    assert.equal(r.excluidos, 0);
    assert.match(r.ignorados[0]?.motivo ?? "", /negociação/);
    assert.equal(await prisma.negociacao.count({ where: { id: negs[0].id } }), 1);
    assert.equal(await prisma.contact.count({ where: { id: c.id } }), 1);
  });

  test("uma negociação de outra empresa com o mesmo telefone não é tocada", async () => {
    const { c } = await contatoComNegociacoes(4, ["Da empresa"]);
    const funilOutro = (await prisma.funil.create({ data: { tenantId: outroId, nome: "Outro" } })).id;
    const stageOutro = (await prisma.stage.create({ data: { tenantId: outroId, funilId: funilOutro, name: "x", position: 0 } })).id;
    const contatoOutro = await prisma.contact.create({ data: { tenantId: outroId, waJid: c.waJid, name: "Mesmo número, outra empresa" } });
    const negOutro = await prisma.negociacao.create({ data: { tenantId: outroId, contactId: contatoOutro.id, funilId: funilOutro, stageId: stageOutro, titulo: "Outra", valorCents: 1 } });

    await excluirContatoMantendoNegociacoes({ tenantId, contato: { id: c.id, name: c.name, waName: null, phoneNumber: c.phoneNumber, waJid: c.waJid }, por: { id: userId, name: "Camila" }, motivo: "limpeza" });

    const intacta = await prisma.negociacao.findUnique({ where: { id: negOutro.id } });
    assert.equal(intacta?.contactId, contatoOutro.id);
    assert.equal(intacta?.contatoExcluidoEm, null);
  });
});
