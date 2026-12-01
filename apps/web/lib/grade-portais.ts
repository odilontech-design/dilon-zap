import { prisma } from "@dilon-zap/db";
import { nomeDoVeiculo } from "@/lib/veiculos-regras";
import { NOME_PORTAL } from "@/lib/relatorios-veiculos";
import { baseDoSite, linkDoCarro } from "@/lib/vitrine";
import { ambienteDoNapista } from "@dilon-zap/portais";
import { urlDoAnuncio, type AnuncioDaGrade, type CarroDaGrade } from "@/lib/grade-portais-filtros";

export type { AnuncioDaGrade, CarroDaGrade };

/**
 * Veículos > Anúncios: a grade de carros por portal. Uma linha por carro à venda e uma coluna por portal onde a loja
 * tem conta: como está o anúncio (publicado, na fila, com erro ou não anunciado), com ligar e tirar por carro e
 * "publicar os que faltam" por portal. Só leitura aqui; as ações usam as funções de anúncio de cada portal.
 */

export const PORTAIS_DA_GRADE = ["WEBMOTORS", "MOBIAUTO", "NAPISTA", "MERCADO_LIVRE", "OLX"] as const;
export type PortalDaGrade = (typeof PORTAIS_DA_GRADE)[number];

export async function gradeDePortais(tenantId: string) {
  const napistaEmProducao = ambienteDoNapista() === "production";
  const [loja, contas, carros] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { slug: true, veiculosConfig: { select: { vitrineAtiva: true, mostrarReservados: true, dominio: true } } } }),
    prisma.portalConta.findMany({ where: { tenantId, portal: { in: [...PORTAIS_DA_GRADE] } }, select: { portal: true, status: true } }),
    prisma.veiculo.findMany({
      where: { tenantId, status: { in: ["DISPONIVEL", "RESERVADO"] } },
      orderBy: { entradaEm: "asc" },
      take: 1000,
      select: {
        id: true, marca: true, modelo: true, versao: true, anoFabricacao: true, anoModelo: true, placa: true, status: true, entradaEm: true, kmInformado: true, zeroKm: true, precoCents: true, precoClassificadosCents: true, km: true, naVitrine: true,
        fotos: { orderBy: { ordem: "asc" }, take: 1, select: { id: true } },
        _count: { select: { fotos: true } },
        publicacoes: { where: { portal: { in: [...PORTAIS_DA_GRADE] } }, select: { portal: true, ativo: true, status: true, url: true, idExterno: true, erro: true, plano: true } },
      },
    }),
  ]);

  // Só entram as colunas dos portais com conta da loja ou com algum anúncio já feito.
  const comAnuncio = new Set(carros.flatMap((c) => c.publicacoes.map((p) => p.portal)));
  const portais = PORTAIS_DA_GRADE.filter((p) => contas.some((c) => c.portal === p) || comAnuncio.has(p)).map((portal) => {
    const conta = contas.find((c) => c.portal === portal);
    const ativos = carros.flatMap((c) => c.publicacoes.filter((p) => p.portal === portal && p.ativo));
    const aVenda = carros.filter((c) => c.status === "DISPONIVEL");
    const fora = aVenda.filter((c) => !c.publicacoes.some((p) => p.portal === portal && p.ativo));
    return {
      portal,
      nome: NOME_PORTAL[portal],
      conectado: conta?.status === "CONECTADA",
      situacaoConta: conta?.status ?? null,
      publicados: ativos.filter((p) => p.status === "PUBLICADO").length,
      naFila: ativos.filter((p) => p.status === "FILA" || p.status === "ENVIADO").length,
      comErro: ativos.filter((p) => p.status === "ERRO").length,
      /** O que "Atualizar agora" reenvia: na fila ou com erro. */
      pendentes: ativos.filter((p) => p.status === "FILA" || p.status === "ERRO").length,
      fora: fora.length,
      foraSemKm: fora.filter((c) => !c.kmInformado && !c.zeroKm).length,
    };
  });

  return {
    portais,
    aVenda: carros.filter((c) => c.status === "DISPONIVEL").length,
    carros: carros.map(
      (c): CarroDaGrade => ({
        id: c.id,
        nome: nomeDoVeiculo({ ...c, versao: null }),
        versao: c.versao,
        anoModelo: c.anoModelo,
        placa: c.placa,
        status: c.status === "RESERVADO" ? "RESERVADO" : "DISPONIVEL",
        naVitrine: c.naVitrine,
        dias: Math.max(0, Math.floor((Date.now() - c.entradaEm.getTime()) / 86_400_000)),
        precoCents: c.precoCents,
        precoClassificadosCents: c.precoClassificadosCents && c.precoClassificadosCents > 0 ? c.precoClassificadosCents : null,
        km: c.km,
        semKm: !c.kmInformado && !c.zeroKm,
        capaId: c.fotos[0]?.id ?? null,
        totalFotos: c._count.fotos,
        linkPublico:
          loja && c.naVitrine && loja.veiculosConfig?.vitrineAtiva && (baseDoSite() || loja.veiculosConfig.dominio) && (c.status !== "RESERVADO" || loja.veiculosConfig.mostrarReservados)
            ? linkDoCarro(loja.slug, c.id, loja.veiculosConfig.dominio)
            : null,
        anuncios: Object.fromEntries(
          portais.map((p) => {
            const pub = c.publicacoes.find((x) => x.portal === p.portal);
            return [p.portal, pub ? ({ ativo: pub.ativo, status: pub.status, url: urlDoAnuncio(p.portal, pub, { napistaEmProducao }), erro: pub.erro, plano: pub.plano } satisfies AnuncioDaGrade) : null];
          }),
        ) as Record<string, AnuncioDaGrade | null>,
      }),
    ),
  };
}

/**
 * "Atualizar agora": devolve à fila os anúncios do portal que estão na fila ou com erro, zerando a espera entre
 * tentativas, para o worker (que roda a cada minuto) tentar no próximo ciclo em vez de esperar 5 minutos a 6 horas.
 * Só mexe nos anúncios ligados dos carros à venda, e só da loja pedida. Quem já está publicado e igual não é tocado.
 */
export async function atualizarAgora(tenantId: string, portal: PortalDaGrade): Promise<{ reenviados: number }> {
  const r = await prisma.publicacaoPortal.updateMany({
    where: { tenantId, portal, ativo: true, status: { in: ["FILA", "ERRO"] }, veiculo: { status: "DISPONIVEL" } },
    data: { status: "FILA", erro: null, hashEnviado: null, tentativas: 0, proximaTentativaEm: null },
  });
  return { reenviados: r.count };
}
