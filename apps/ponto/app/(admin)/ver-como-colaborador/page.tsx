import Link from "@/components/link";
import { prisma } from "@dilon-zap/ponto-db";
import { requireAdmin } from "@/lib/session";
import { espelhoDoMes, SELECAO_EMPRESA_CALCULO } from "@/lib/calculo";
import { horaNoFuso, hojeNoFuso, inicioDoDiaUtc, validarMes } from "@/lib/datas";
import { LegendaEspelho, ResumoEspelho, TabelaEspelho } from "@/components/espelho";
import { Card, TituloPagina } from "@/components/ui";
import { RegistrarPonto } from "../../(colaborador)/bater/registrar-ponto";

export const dynamic = "force-dynamic";

/**
 * Visão do administrador sobre as telas de quem marca ponto ("Registrar" e
 * "Meu ponto"), com os dados de um colaborador da própria empresa. Só leitura:
 * o botão de registro fica desligado e nada é enviado ao servidor.
 */
export default async function VerComoColaborador({ searchParams }: { searchParams: { colaborador?: string; mes?: string } }) {
  const u = await requireAdmin();
  const fuso = u.empresa.timezone;
  const mes = validarMes(searchParams.mes, fuso);

  const colaboradores = await prisma.colaborador.findMany({
    where: { empresaId: u.empresaId, ativo: true },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true },
  });
  // Sempre dentro da empresa da sessão: um id de outra empresa cai no primeiro da lista.
  const atual = colaboradores.find((c) => c.id === searchParams.colaborador) ?? colaboradores[0];

  if (!atual) {
    return (
      <>
        <TituloPagina titulo="Ver como o colaborador" />
        <Card className="p-5 text-sm text-neutral-600">Cadastre um colaborador para ver a tela dele.</Card>
      </>
    );
  }

  const [empresa, colaborador, marcacoes] = await Promise.all([
    prisma.empresa.findUniqueOrThrow({ where: { id: u.empresaId }, select: { ...SELECAO_EMPRESA_CALCULO, exigirLocalizacao: true } }),
    prisma.colaborador.findFirstOrThrow({ where: { id: atual.id, empresaId: u.empresaId }, include: { jornada: { select: { semana: true } } } }),
    prisma.marcacao.findMany({
      where: { colaboradorId: atual.id, instante: { gte: new Date(Date.now() - 20 * 3600_000) } },
      orderBy: { instante: "asc" },
      select: { id: true, nsr: true, instante: true },
    }),
  ]);
  const espelho = await espelhoDoMes(empresa, colaborador, mes);
  const inicioHoje = inicioDoDiaUtc(hojeNoFuso(fuso), fuso);

  return (
    <>
      <TituloPagina
        titulo="Ver como o colaborador"
        descricao="É assim que a pessoa vê o sistema no celular. Aqui é só visualização: o botão de registro fica desligado e nada é gravado."
      />

      <div className="mb-5 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap">
        {colaboradores.map((c) => (
          <Link
            key={c.id}
            href={`/ver-como-colaborador?colaborador=${c.id}`}
            className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-sm ${
              c.id === atual.id ? "border-accent bg-accent/10 text-accent font-medium" : "border-neutral-300 text-neutral-700 hover:bg-neutral-100"
            }`}
          >
            {c.nome.split(" ").slice(0, 2).join(" ")}
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <section aria-label="Tela Registrar ponto">
          <p className="mb-2 text-sm font-medium text-neutral-900">Tela “Registrar ponto”</p>
          <Card className="mx-auto max-w-sm p-4">
            <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800">Modo de visualização: nada é gravado.</p>
            <RegistrarPonto
              somenteVisualizacao
              fuso={fuso}
              agoraServidor={Date.now()}
              comFoto={colaborador.modoRegistro === "COM_FOTO"}
              pedirLocalizacao={empresa.exigirLocalizacao}
              recentes={marcacoes.map((m) => ({ id: m.id, nsr: m.nsr, hora: horaNoFuso(m.instante, fuso), deHoje: m.instante >= inicioHoje }))}
              proxima={marcacoes.length % 2 === 0 ? "Entrada" : "Saída"}
            />
          </Card>
        </section>

        <section aria-label="Tela Meu ponto">
          <p className="mb-2 text-sm font-medium text-neutral-900">Tela “Meu ponto”</p>
          <div className="space-y-4">
            <ResumoEspelho espelho={espelho} />
            <LegendaEspelho />
            <Card>
              <TabelaEspelho espelho={espelho} colaboradorId={colaborador.id} mostrarFotos formato="cartoes" />
            </Card>
          </div>
        </section>
      </div>
    </>
  );
}
