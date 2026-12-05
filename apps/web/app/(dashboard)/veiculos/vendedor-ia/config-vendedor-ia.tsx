"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { botaoPrimario, campo, erroDaResposta, fetcher, rotulo, secao } from "../comum";

type Dados = {
  config: {
    ativo: boolean;
    nomeAssistente: string;
    instrucoes: string | null;
    modelo: string;
    esforco: "low" | "medium" | "high";
    setorTransferenciaId: string | null;
    limiteLeadsMes: number;
    limiteCustoMesCents: number | null;
    leadsContratados: number | null;
    respostaImediata: boolean;
    respostaImediataPorHora: number;
    acompanhamento: boolean;
    acompanhamentoPorHora: number;
    rodizio: boolean;
    rodizioUsuarioIds: string[];
    instagram: boolean;
  };
  setores: { id: string; nome: string }[];
  usuarios: { id: string; name: string; role: string }[];
  estimativas: { id: string; nome: string; aproximado: boolean; usdPorLead: number }[];
  painel: {
    leads: number;
    transferidas: number;
    custoMicrosUsd: number;
    custoMedioMicrosUsd: number | null;
    porMotivo: { motivo: string; total: number }[];
    ultimas: { conversationId: string; contato: string; status: "ATIVA" | "TRANSFERIDA"; motivo: string | null; resumo: string | null; turnos: number; atualizadaEm: string; custoMicrosUsd: number }[];
  };
};

const ROTULO_ESFORCO = { low: "Baixo (respostas rápidas, recomendado para conversa)", medium: "Médio", high: "Alto (mais raciocínio, mais caro)" };

const usd = (micros: number) => (micros / 1_000_000).toLocaleString("pt-BR", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4 });
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const EXEMPLO = `Endereço: Av. Brasil, 1000, Centro. Abrimos de segunda a sexta das 8h às 18h e sábado das 8h às 12h.
Aceitamos carro na troca (avaliação na loja) e financiamos em até 60x com os principais bancos.
Todos os carros são revisados e têm 3 meses de garantia de motor e câmbio.`;

/** Configuração do Vendedor IA e o painel do mês (leads, transferências, custo real). */
export function ConfigVendedorIa() {
  const { data, error, mutate } = useSWR<Dados>("/api/vendedor-ia/config", fetcher, { refreshInterval: 30_000 });
  const [f, setF] = useState<Dados["config"] | null>(null);
  const [cambio, setCambio] = useState("5,50");
  const [aviso, setAviso] = useState<{ texto: string; erro?: boolean } | null>(null);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => {
    if (data && !f) setF(data.config);
  }, [data, f]);

  if (error) return <p className="text-sm text-red-600">{(error as Error).message}</p>;
  if (!data || !f) return <p className="text-sm text-neutral-500">Carregando…</p>;
  const taxa = Number(cambio.replace(",", ".")) || 0;
  const p = data.painel;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setAviso(null);
    setSalvando(true);
    const r = await fetch("/api/vendedor-ia/config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    setSalvando(false);
    if (!r.ok) return setAviso({ texto: await erroDaResposta(r), erro: true });
    setAviso({ texto: f!.ativo ? "Vendedor IA ligado. Ele atende as próximas mensagens de clientes no número geral." : "Configuração salva. O Vendedor IA está desligado." });
    mutate();
  }

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <section className={secao}>
        <h2 className="text-sm font-semibold">Este mês</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          {[
            ["Leads atendidos", String(p.leads)],
            ["Passados a vendedor", String(p.transferidas)],
            ["Custo da IA", `${usd(p.custoMicrosUsd)} · ${brl((p.custoMicrosUsd / 1e6) * taxa)}`],
            ["Custo médio por lead", p.custoMedioMicrosUsd === null ? "—" : `${usd(p.custoMedioMicrosUsd)} · ${brl((p.custoMedioMicrosUsd / 1e6) * taxa)}`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-md bg-neutral-50 p-3">
              <p className="text-xs text-neutral-500">{k}</p>
              <p className="text-sm font-semibold tabular-nums">{v}</p>
            </div>
          ))}
        </div>
        {p.porMotivo.length > 0 && <p className="text-xs text-neutral-500">Motivos das transferências: {p.porMotivo.map((m) => `${m.motivo} (${m.total})`).join(", ")}.</p>}
        {p.ultimas.length > 0 && (
          <ul className="divide-y divide-neutral-100 text-sm">
            {p.ultimas.map((u) => (
              <li key={u.conversationId} className="flex flex-col gap-0.5 py-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={`/inbox?open=${u.conversationId}`} className="font-medium hover:text-accent">
                    {u.contato}
                  </Link>
                  <span className="text-xs text-neutral-500">
                    {u.status === "ATIVA" ? "IA atendendo" : `passado a vendedor${u.motivo ? ` · ${u.motivo}` : ""}`} · {u.turnos} resposta(s) · {usd(u.custoMicrosUsd)}
                  </span>
                </div>
                {u.resumo && <p className="whitespace-pre-line text-xs text-neutral-600">{u.resumo}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={salvar} className="flex flex-col gap-4">
        <section className={secao}>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={f.ativo} onChange={(e) => setF({ ...f, ativo: e.target.checked })} />
            Vendedor IA ligado
          </label>
          <p className="text-xs text-neutral-500">
            Responde as mensagens de clientes no número geral, busca no estoque, manda fotos e fichas e passa para um vendedor quando o cliente quer negociar, financiar, dar
            carro na troca ou visitar a loja. Assim que alguém da equipe responde na conversa, a IA sai dela. Ligado, a saudação, o menu de triagem e o aviso de ausência do
            número geral ficam desligados (voltam ao desligar a IA).
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className={rotulo}>Nome do assistente</span>
              <input id="ia-nome" value={f.nomeAssistente} onChange={(e) => setF({ ...f, nomeAssistente: e.target.value })} className={campo} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={rotulo}>Passar para o setor</span>
              <select id="ia-setor" value={f.setorTransferenciaId ?? ""} onChange={(e) => setF({ ...f, setorTransferenciaId: e.target.value || null })} className={campo}>
                <option value="">Fila geral (Pendentes)</option>
                {data.setores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className={rotulo}>O que a IA precisa saber da loja</span>
            <textarea id="ia-instrucoes" rows={6} value={f.instrucoes ?? ""} onChange={(e) => setF({ ...f, instrucoes: e.target.value })} placeholder={EXEMPLO} className={campo} />
            <span className="text-xs text-neutral-500">Endereço, horário, formas de pagamento, garantia, o que não prometer. Os carros ela consulta sozinha no estoque.</span>
          </label>
        </section>

        <section className={secao}>
          <h2 className="text-sm font-semibold">Modelo e custo</h2>
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            Câmbio para a conversão:
            <input aria-label="Câmbio" value={cambio} onChange={(e) => setCambio(e.target.value)} className="w-20 rounded-md border border-neutral-300 bg-surface px-2 py-1 text-sm" />
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-neutral-500">
                <th className="py-1 font-normal" />
                <th className="py-1 font-normal">Modelo</th>
                <th className="py-1 text-right font-normal">Estimado por lead</th>
                <th className="py-1 text-right font-normal">300 leads/mês</th>
                <th className="py-1 text-right font-normal">1.000 leads/mês</th>
              </tr>
            </thead>
            <tbody>
              {data.estimativas.map((m) => (
                <tr key={m.id} className="border-t border-neutral-100">
                  <td className="py-1.5">
                    <input type="radio" name="modelo" aria-label={m.nome} checked={f.modelo === m.id} onChange={() => setF({ ...f, modelo: m.id })} />
                  </td>
                  <td className="py-1.5">
                    {m.nome}
                    {m.aproximado ? " *" : ""}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">{brl(m.usdPorLead * taxa)}</td>
                  <td className="py-1.5 text-right tabular-nums">{brl(m.usdPorLead * taxa * 300)}</td>
                  <td className="py-1.5 text-right tabular-nums">{brl(m.usdPorLead * taxa * 1000)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-neutral-500">
            Estimativa para um lead típico (6 respostas da IA, consulta ao estoque em 60% delas). O custo real de cada conversa aparece no painel acima e é o que vale.
            {data.estimativas.some((m) => m.aproximado) ? " * preço de cache aproximado." : ""}
          </p>
          <label className="flex max-w-md flex-col gap-1">
            <span className={rotulo}>Esforço de raciocínio</span>
            <select id="ia-esforco" value={f.esforco} onChange={(e) => setF({ ...f, esforco: e.target.value as Dados["config"]["esforco"] })} className={campo}>
              {(Object.keys(ROTULO_ESFORCO) as (keyof typeof ROTULO_ESFORCO)[]).map((k) => (
                <option key={k} value={k}>
                  {ROTULO_ESFORCO[k]}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className={rotulo}>Limite de leads novos por mês{data.config.leadsContratados !== null ? ` (contratado: até ${data.config.leadsContratados})` : ""}</span>
              <input id="ia-limite-leads" inputMode="numeric" value={f.limiteLeadsMes} onChange={(e) => setF({ ...f, limiteLeadsMes: Number(e.target.value.replace(/\D/g, "")) || 1 })} className={campo} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={rotulo}>Limite de custo por mês (US$, vazio = sem limite)</span>
              <input
                id="ia-limite-custo"
                inputMode="decimal"
                value={f.limiteCustoMesCents === null ? "" : String(f.limiteCustoMesCents / 100)}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(",", "."));
                  setF({ ...f, limiteCustoMesCents: e.target.value.trim() && Number.isFinite(n) ? Math.max(100, Math.round(n * 100)) : null });
                }}
                className={campo}
              />
            </label>
          </div>
          <p className="text-xs text-neutral-500">Passou de um limite, a IA para de assumir conversas novas no mês; as que já está atendendo seguem até passar para um vendedor.</p>
        </section>

        <section className={secao}>
          <h2 className="text-sm font-semibold">Resposta imediata ao lead do portal</h2>
          <label className="flex items-start gap-2 text-sm">
            <input id="ia-resposta-imediata" type="checkbox" checked={f.respostaImediata} onChange={(e) => setF({ ...f, respostaImediata: e.target.checked })} className="mt-1" />
            <span>
              Quando chegar um lead dos portais (Na Pista, MobiAuto, Webmotors) com celular, a IA manda na hora uma primeira mensagem pelo WhatsApp da loja, com a ficha e as fotos do carro. Se o cliente responder, a IA continua a conversa.
            </span>
          </label>
          <label className="flex flex-col gap-1 sm:max-w-xs">
            <span className={rotulo}>Máximo de primeiras mensagens por hora</span>
            <input id="ia-resposta-por-hora" inputMode="numeric" value={f.respostaImediataPorHora} onChange={(e) => setF({ ...f, respostaImediataPorHora: Math.min(60, Number(e.target.value.replace(/\D/g, "")) || 1) })} className={campo} />
          </label>
          <p className="text-xs text-neutral-500">
            Só vale para leads que chegarem depois de ligar (os antigos não recebem). Só das 7h às 22h, até 1 hora depois do lead chegar, com pelo menos 20 segundos entre uma mensagem e outra, e nunca para quem já está em conversa com a loja. O teto por hora protege o número da loja: muitas mensagens para números novos de uma vez podem levar o WhatsApp a bloquear o número. Cada lead atendido conta no limite de leads do mês. Precisa do Vendedor IA ligado.
          </p>
        </section>

        <section className={secao}>
          <h2 className="text-sm font-semibold">Instagram</h2>
          <label className="flex items-start gap-2 text-sm">
            <input id="ia-instagram" type="checkbox" checked={f.instagram} onChange={(e) => setF({ ...f, instagram: e.target.checked })} className="mt-1" />
            <span>A IA também responde as mensagens diretas do Instagram da loja.</span>
          </label>
          <p className="text-xs text-neutral-500">
            Precisa do Instagram conectado (Veículos &gt; Instagram) e do Vendedor IA ligado. Só responde mensagens que chegarem depois de ligar, e só dentro das 24 horas que o Instagram permite. A IA escreve em texto simples e manda a ficha do carro com o link da vitrine (o Instagram não recebe fotos por aqui). Se uma pessoa da equipe responder, a IA sai da conversa; quando passa para a equipe, todos recebem aviso no celular. Cada lead atendido conta no limite de leads do mês. Se o Instagram da loja tiver resposta automática, ela continua funcionando junto: desligue-a no app do Instagram para o cliente não receber duas mensagens.
          </p>
        </section>

        <section className={secao}>
          <h2 className="text-sm font-semibold">Acompanhamento automático</h2>
          <label className="flex items-start gap-2 text-sm">
            <input id="ia-acompanhamento" type="checkbox" checked={f.acompanhamento} onChange={(e) => setF({ ...f, acompanhamento: e.target.checked })} className="mt-1" />
            <span>
              Quando o cliente que a IA estava atendendo some, a IA retoma a conversa: um primeiro toque depois de 24 horas sem resposta e, se continuar em silêncio, um segundo depois de mais 3 dias. Nunca um terceiro. Se o cliente responder, a IA continua a conversa normalmente.
            </span>
          </label>
          <label className="flex flex-col gap-1 sm:max-w-xs">
            <span className={rotulo}>Máximo de toques por hora</span>
            <input id="ia-acompanhamento-por-hora" inputMode="numeric" value={f.acompanhamentoPorHora} onChange={(e) => setF({ ...f, acompanhamentoPorHora: Math.min(30, Number(e.target.value.replace(/\D/g, "")) || 1) })} className={campo} />
          </label>
          <p className="text-xs text-neutral-500">
            Só vale para conversas que começarem depois de ligar, e só as que a IA atende. Só de segunda a sábado, das 9h às 19h, no máximo 30 por dia e com pelo menos 90 segundos entre um toque e outro. Para na hora se o cliente pedir para parar, se uma pessoa da loja já falou com ele ou se você apertar &quot;Assumir&quot; na conversa. O texto é curto, sem preço e sem pressão. Comece com um teto baixo (3 por hora): muitas mensagens seguidas para quem não respondeu podem fazer o WhatsApp tratar o número da loja como disparo em massa.
          </p>
        </section>

        <section className={secao}>
          <h2 className="text-sm font-semibold">Rodízio de vendedores</h2>
          <label className="flex items-start gap-2 text-sm">
            <input id="ia-rodizio" type="checkbox" checked={f.rodizio} onChange={(e) => setF({ ...f, rodizio: e.target.checked })} className="mt-1" />
            <span>
              Quando a IA passa uma conversa para a equipe (visita, negociação, financiamento, ou o cliente pediu uma pessoa), o próximo vendedor da lista vira o responsável e recebe um aviso no celular. Assim o painel de leads mostra quem atende cada cliente e quão rápido.
            </span>
          </label>
          <fieldset className="flex flex-col gap-1">
            <legend className={rotulo}>Quem participa (na ordem da lista)</legend>
            {data.usuarios.map((u) => (
              <label key={u.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={f.rodizioUsuarioIds.includes(u.id)}
                  onChange={(e) => setF({ ...f, rodizioUsuarioIds: e.target.checked ? [...f.rodizioUsuarioIds, u.id] : f.rodizioUsuarioIds.filter((x) => x !== u.id) })}
                />
                <span>{u.name}</span>
                <span className="text-xs text-neutral-500">{u.role === "OWNER" ? "dono" : "vendedor"}</span>
              </label>
            ))}
          </fieldset>
          <p className="text-xs text-neutral-500">
            Sem ninguém marcado, nada é atribuído. Uma conversa que já tem responsável nunca muda de mãos, e a IA e o acompanhamento só param de atender a conversa depois que ela é passada. O aviso no celular só sai das 7h às 22h; a atribuição vale a qualquer hora.
          </p>
        </section>

        {aviso && <p className={`rounded-md px-3 py-2 text-sm ${aviso.erro ? "bg-red-500/10 text-red-600" : "bg-accent/10 text-accent"}`}>{aviso.texto}</p>}
        <div>
          <button disabled={salvando} className={botaoPrimario}>
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </div>
  );
}
