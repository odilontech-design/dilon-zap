"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { BLOCOS_DO_DIA, CAMPOS_DO_DIA, HTML_COMERCIAL, HTML_MARKETING, HTML_NAO_PROMETER, HTML_POSVENDA, QUEM_ROTULO, type QuemFaz } from "@/lib/rotina/dados";

type Dados = {
  marcas: { dia: string; tarefa: string; userId: string }[];
  numeros: { dia: string; campo: string; valor: number }[];
  pessoas: { id: string; name: string }[];
  euId: string;
};
type Aba = "hoje" | "semana" | "comercial" | "marketing" | "posvenda";
const ABAS: [Aba, string][] = [["hoje", "Hoje"], ["semana", "Semana"], ["comercial", "Comercial"], ["marketing", "Marketing"], ["posvenda", "Pós-venda"]];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const somaDias = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const segundaDe = (s: string) => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };

const fetcher = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "não foi possível carregar");
  return r.json();
};

async function enviar(url: string, corpo: unknown): Promise<string | null> {
  const r = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  return r.ok ? null : ((await r.json().catch(() => ({}))) as { error?: string }).error ?? "não foi possível salvar";
}

export function RotinaPainel() {
  const [aba, setAba] = useState<Aba>("hoje");
  useEffect(() => {
    const h = location.hash.replace("#", "") as Aba;
    if (ABAS.some((a) => a[0] === h)) setAba(h);
  }, []);
  function ir(a: Aba) { setAba(a); history.replaceState(null, "", `#${a}`); window.scrollTo(0, 0); }

  const hoje = iso(new Date());
  const de = somaDias(hoje, -70);
  const ate = somaDias(hoje, 14);
  const { data, error, mutate } = useSWR<Dados>(`/api/equipe/rotina?de=${de}&ate=${ate}`, fetcher, { refreshInterval: 20_000 });

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <header>
        <h1 className="text-lg font-semibold">Rotina da equipe</h1>
        <p className="text-sm text-neutral-500">Dilon Motors: marketing, comercial e pós-venda, dia a dia. O que um marca, o outro vê em instantes.</p>
        <nav className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1 text-sm whitespace-nowrap" aria-label="Seções da rotina">
          {ABAS.map(([id, rotulo]) => (
            <button key={id} type="button" onClick={() => ir(id)} aria-current={aba === id ? "page" : undefined} className={`shrink-0 rounded-md px-3 py-1.5 ${aba === id ? "bg-accent/10 font-medium text-accent" : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"}`}>
              {rotulo}
            </button>
          ))}
        </nav>
      </header>
      {error && <p className="rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-600">{(error as Error).message}</p>}
      {aba === "hoje" && <Hoje hoje={hoje} data={data} mutate={mutate} />}
      {aba === "semana" && <Semana hoje={hoje} data={data} />}
      {aba === "comercial" && <Texto html={HTML_COMERCIAL} />}
      {aba === "marketing" && <Texto html={HTML_MARKETING} />}
      {aba === "posvenda" && <Texto html={HTML_POSVENDA} />}
    </div>
  );
}

/* ------------------------------------------------------------------ Hoje */

function Hoje({ hoje, data, mutate }: { hoje: string; data?: Dados; mutate: (d?: Dados | Promise<Dados | undefined>, o?: { revalidate: boolean }) => Promise<unknown> }) {
  const [dia, setDia] = useState(() => { const d = new Date(); if (d.getDay() === 0) d.setDate(d.getDate() + 1); return iso(d); });
  const [filtro, setFiltro] = useState<"T" | QuemFaz>("T");
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => { try { const f = localStorage.getItem("rotina-filtro"); if (f === "F" || f === "P" || f === "T") setFiltro(f); } catch {} }, []);
  function trocaFiltro(f: "T" | QuemFaz) { setFiltro(f); try { localStorage.setItem("rotina-filtro", f); } catch {} }

  const marcadas = useMemo(() => new Map((data?.marcas ?? []).filter((m) => m.dia === dia).map((m) => [m.tarefa, m.userId])), [data, dia]);
  const nomes = useMemo(() => new Map((data?.pessoas ?? []).map((p) => [p.id, p.name])), [data]);
  const dow = parse(dia).getDay();
  const blocos = BLOCOS_DO_DIA.map((b) => ({ ...b, tarefas: b.tarefas.filter((t) => t.d.includes(dow) && (filtro === "T" || t.q === "A" || t.q === filtro)) })).filter((b) => b.tarefas.length);
  const total = blocos.reduce((n, b) => n + b.tarefas.length, 0);
  const feitas = blocos.reduce((n, b) => n + b.tarefas.filter((t) => marcadas.has(t.id)).length, 0);
  const titulo = parse(dia).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  async function alternar(tarefa: string, feita: boolean) {
    setAviso(null);
    if (data) {
      const outras = data.marcas.filter((m) => !(m.dia === dia && m.tarefa === tarefa));
      void mutate({ ...data, marcas: feita ? [...outras, { dia, tarefa, userId: data.euId }] : outras }, { revalidate: false });
    }
    const erro = await enviar("/api/equipe/rotina/marca", { dia, tarefa, feita });
    if (erro) setAviso(erro);
    void mutate();
  }

  return (
    <>
      <section className="rounded-lg border border-neutral-200 bg-surface p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-label="Dia anterior" onClick={() => setDia(somaDias(dia, -1))} className={botao}>←</button>
          <div className="min-w-0">
            <h2 className="text-base font-semibold">{titulo.charAt(0).toUpperCase() + titulo.slice(1)}</h2>
            <p className="text-xs text-neutral-500">{dia === hoje ? "Hoje" : dia < hoje ? "Dia passado" : dia === somaDias(hoje, 1) ? "Amanhã" : "Dia futuro"}</p>
          </div>
          <span className="flex-1" />
          <button type="button" onClick={() => setDia(hoje)} className={botao}>Hoje</button>
          <button type="button" aria-label="Próximo dia" onClick={() => setDia(somaDias(dia, 1))} className={botao}>→</button>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-100" role="progressbar" aria-valuenow={feitas} aria-valuemin={0} aria-valuemax={total} aria-label="Tarefas feitas">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${total ? Math.round((feitas / total) * 100) : 0}%` }} />
          </div>
          <span className="text-xs text-neutral-500">{feitas} de {total} feitas</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Quem vê o quê">
          {([["T", "Tudo"], ["F", "Felipe"], ["P", "Luiz"]] as const).map(([id, rotulo]) => (
            <button key={id} type="button" aria-pressed={filtro === id} onClick={() => trocaFiltro(id)} className={`rounded-full border px-3 py-1 text-xs ${filtro === id ? "border-accent bg-accent/10 font-medium text-accent" : "border-neutral-200 text-neutral-600 hover:border-accent"}`}>{rotulo}</button>
          ))}
        </div>
        {aviso && <p className="mt-3 rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-600">{aviso}</p>}
      </section>

      {blocos.length === 0 ? (
        <p className="rounded-lg border border-neutral-200 bg-surface p-4 text-sm text-neutral-500">Sem tarefas para este dia. Descanse, e deixe o Zap respondendo.</p>
      ) : (
        blocos.map((b) => (
          <section key={b.id}>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500">{b.hora}</h3>
            <ul className="flex flex-col gap-1.5">
              {b.tarefas.map((t) => {
                const por = marcadas.get(t.id);
                return (
                  <li key={t.id} className={`grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 rounded-lg border border-neutral-200 bg-surface px-3 py-2.5 sm:grid-cols-[1.5rem_minmax(0,1fr)_auto]`}>
                    <input id={`t-${t.id}`} type="checkbox" checked={!!por} disabled={!data} onChange={(e) => alternar(t.id, e.target.checked)} className="mt-1 h-4 w-4 cursor-pointer accent-[rgb(var(--accent))]" />
                    <label htmlFor={`t-${t.id}`} className="min-w-0 cursor-pointer">
                      <span className={por ? "text-neutral-400 line-through" : ""}>{t.t}</span>
                      {t.dica && <span className="mt-0.5 block text-xs text-neutral-500">{t.dica}</span>}
                    </label>
                    <span className="col-start-2 flex items-center gap-2 text-[11px] sm:col-start-3">
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-medium text-neutral-600">{QUEM_ROTULO[t.q as QuemFaz]}</span>
                      {por && <span className="text-neutral-500" title="Quem marcou">✓ {(nomes.get(por) ?? "alguém").split(" ")[0]}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      <details className="rounded-lg border border-neutral-200 bg-surface">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Antes de falar com qualquer cliente: o que NÃO prometer</summary>
        <Texto html={HTML_NAO_PROMETER} semMoldura />
      </details>

      <Numeros dia={dia} data={data} mutate={mutate} />
    </>
  );
}

const botao = "rounded-md border border-neutral-200 px-3 py-1.5 text-sm hover:border-accent";

function Numeros({ dia, data, mutate }: { dia: string; data?: Dados; mutate: (d?: Dados | Promise<Dados | undefined>, o?: { revalidate: boolean }) => Promise<unknown> }) {
  const [erro, setErro] = useState<string | null>(null);
  const valores = new Map((data?.numeros ?? []).filter((n) => n.dia === dia).map((n) => [n.campo, n.valor]));

  async function salvar(campo: string, texto: string, atual: number | undefined) {
    const valor = texto.trim() === "" ? null : Math.round(Number(texto));
    if (valor !== null && (Number.isNaN(valor) || valor < 0)) return setErro("Use só números, de 0 para cima.");
    if ((valor ?? undefined) === atual) return;
    setErro(null);
    const e = await enviar("/api/equipe/rotina/numero", { dia, campo, valor });
    if (e) setErro(e);
    void mutate();
  }

  return (
    <section className="rounded-lg border border-neutral-200 bg-surface p-4">
      <h2 className="text-base font-semibold">Números do dia</h2>
      <p className="mb-3 text-xs text-neutral-500">Preencha no fim do expediente. Quem fez o contato preenche o seu pedaço, o outro completa.</p>
      {erro && <p className="mb-3 rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-600">{erro}</p>}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
        {CAMPOS_DO_DIA.map(([id, rotulo]) => (
          <CampoNumero key={`${dia}-${id}`} id={id} rotulo={rotulo} valor={valores.get(id)} desligado={!data} aoSalvar={(t) => salvar(id, t, valores.get(id))} />
        ))}
      </div>
    </section>
  );
}

function CampoNumero({ id, rotulo, valor, desligado, aoSalvar }: { id: string; rotulo: string; valor: number | undefined; desligado: boolean; aoSalvar: (texto: string) => void }) {
  const [texto, setTexto] = useState(valor === undefined ? "" : String(valor));
  const focado = useRef(false);
  // Número que chegou da outra pessoa entra no campo, a menos que esta pessoa esteja digitando nele.
  useEffect(() => { if (!focado.current) setTexto(valor === undefined ? "" : String(valor)); }, [valor]);
  return (
    <div>
      <label htmlFor={`n-${id}`} className="mb-1 block text-xs text-neutral-500">{rotulo}</label>
      <input id={`n-${id}`} type="number" min={0} inputMode="numeric" disabled={desligado} value={texto} onFocus={() => (focado.current = true)} onChange={(e) => setTexto(e.target.value)} onBlur={() => { focado.current = false; aoSalvar(texto); }} className="w-full rounded-md border border-neutral-300 bg-surface px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-accent/40" />
    </div>
  );
}

/* ---------------------------------------------------------------- Semana */

function Semana({ hoje, data }: { hoje: string; data?: Dados }) {
  const ini = segundaDe(hoje);
  const semanas = [ini, somaDias(ini, -7), somaDias(ini, -14), somaDias(ini, -21)];
  const soma = (inicio: string, campo: string): number | null => {
    let t = 0, tem = false;
    for (const n of data?.numeros ?? []) if (n.campo === campo && n.dia >= inicio && n.dia <= somaDias(inicio, 6)) { t += n.valor; tem = true; }
    return tem ? t : null;
  };
  const taxa = (a: number | null, b: number | null) => (a === null || b === null || b === 0 ? "sem dados" : `${Math.round((a / b) * 100)}%`);
  const conv: [string, string, string, string][] = [
    ["Respostas ÷ abordagens", "respostas", "abordagens", "6%"],
    ["Demos agendadas ÷ respostas", "demos_agendadas", "respostas", "35%"],
    ["Testes ÷ demos feitas", "testes", "demos_feitas", "70%"],
    ["Pagantes ÷ testes", "pagantes", "testes", "45%"],
  ];
  return (
    <>
      <section className="rounded-lg border border-neutral-200 bg-surface p-4">
        <h2 className="text-base font-semibold">Placar da semana</h2>
        <p className="mb-3 text-xs text-neutral-500">Semana de segunda a domingo, somando os números do dia. A coluna "Referência" é um ponto de partida (hipótese), não uma promessa: ajustem depois de 2 semanas de dados reais.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead><tr className="text-left text-xs text-neutral-500"><th className="py-2 pr-3 font-medium">Indicador</th><th className="px-2 text-right font-medium">Esta semana</th><th className="px-2 text-right font-medium">Semana passada</th><th className="px-2 text-right font-medium">2 atrás</th><th className="px-2 text-right font-medium">3 atrás</th><th className="pl-2 text-right font-medium">Referência</th></tr></thead>
            <tbody>
              {CAMPOS_DO_DIA.map(([id, rotulo, ref]) => {
                const v = semanas.map((s) => soma(s, id));
                const cls = ref !== null && v[0] !== null ? (v[0] >= ref ? "font-semibold text-emerald-700" : "font-semibold text-red-600") : "";
                return (
                  <tr key={id} className="border-t border-neutral-100">
                    <td className="py-2 pr-3">{rotulo}</td>
                    {v.map((x, i) => <td key={i} className={`px-2 text-right ${i === 0 ? cls : ""}`}>{x ?? "-"}</td>)}
                    <td className="pl-2 text-right text-neutral-500">{ref ?? "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="rounded-lg border border-neutral-200 bg-surface p-4">
        <h2 className="text-base font-semibold">De uma etapa para a outra</h2>
        <p className="mb-3 text-xs text-neutral-500">Onde a venda trava aparece aqui. Se uma taxa fica abaixo da referência por duas semanas seguidas, mude aquela etapa (a mensagem, o horário, a demonstração), não o volume.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead><tr className="text-left text-xs text-neutral-500"><th className="py-2 pr-3 font-medium">Taxa</th><th className="px-2 text-right font-medium">Esta semana</th><th className="px-2 text-right font-medium">Semana passada</th><th className="pl-2 text-right font-medium">Referência</th></tr></thead>
            <tbody>
              {conv.map(([nome, a, b, ref]) => (
                <tr key={nome} className="border-t border-neutral-100"><td className="py-2 pr-3">{nome}</td><td className="px-2 text-right">{taxa(soma(semanas[0], a), soma(semanas[0], b))}</td><td className="px-2 text-right">{taxa(soma(semanas[1], a), soma(semanas[1], b))}</td><td className="pl-2 text-right text-neutral-500">{ref}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="rounded-lg border border-neutral-200 bg-surface p-4 text-sm">
        <h2 className="mb-2 text-base font-semibold">Ritual de sexta, 17h (30 minutos)</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Olhar o placar acima. Qual taxa ficou mais longe da referência?</li>
          <li>Ver as empresas paradas no CRM há mais de 5 dias. Cada uma recebe uma ação ou sai do funil.</li>
          <li>Listar o que gerou conversa no Instagram e repetir na semana seguinte.</li>
          <li>Listar os motivos de perda da semana. Três perdas pelo mesmo motivo viram uma mudança no roteiro.</li>
          <li>Definir uma única mudança para a próxima semana, para saber depois se funcionou.</li>
        </ol>
        <p className="mt-3 text-xs text-neutral-500">Conta como pagante quem pagou a primeira mensalidade, não quem aceitou o teste. Nenhum número daqui vai para site, Instagram ou conversa com cliente sem conferir o painel do Zap.</p>
      </section>
    </>
  );
}

/* ----------------------------------------------------------- Textos fixos */

/** Texto fixo da gestão (nunca vem de cliente nem de formulário). Os botões "Copiar" copiam a mensagem logo acima. */
function Texto({ html, semMoldura }: { html: string; semMoldura?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const clique = (e: Event) => {
      const b = (e.target as HTMLElement).closest("button[data-copiar]") as HTMLButtonElement | null;
      if (!b) return;
      const pre = el.querySelector(`#${b.getAttribute("data-copiar")}`);
      const texto = pre?.textContent ?? "";
      const original = b.textContent;
      const ok = () => { b.textContent = "Copiado"; setTimeout(() => (b.textContent = original), 1500); };
      navigator.clipboard?.writeText(texto).then(ok, () => { b.textContent = "Selecione e copie"; });
    };
    el.addEventListener("click", clique);
    return () => el.removeEventListener("click", clique);
  }, [html]);
  return (
    <div ref={ref} className={`rotina-texto ${semMoldura ? "px-4 pb-4" : "flex flex-col gap-5"}`} dangerouslySetInnerHTML={{ __html: html }} />
  );
}
