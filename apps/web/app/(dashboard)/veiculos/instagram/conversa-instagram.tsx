"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { botaoPrimario, botaoSecundario, campo, erroDaResposta, fetcher } from "../comum";

type Detalhe = { conversa: { id: string; nome: string | null; username: string | null; ultimaEntradaEm: string | null; telefone: string | null; negociacaoId: string | null; vendedorIa?: { status: "ATIVA" | "TRANSFERIDA"; motivo: string | null; resumo: string | null } | null }; mensagens: { id: string; direcao: "ENTRADA" | "SAIDA"; texto: string; enviadaEm: string }[]; podeResponderAte: string | null };

/** "agora", "5 min", "3 h", "2 d": a idade de uma mensagem, curta, para as listas de conversa. */
export function quandoInstagram(iso: string): string {
  const d = new Date(iso);
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h`;
  return `${Math.floor(min / 1440)} d`;
}

/**
 * Uma conversa do Instagram: mensagens, resposta (só dentro de 24 h da última mensagem do cliente) e a criação
 * da negociação. Usada na tela Veículos > Instagram e dentro do Inbox. `altura` limita a altura na primeira;
 * no Inbox ocupa o painel todo.
 */
export function ConversaInstagram({ id, onMudou, altura = "max-h-[70vh]", onVoltar }: { id: string; onMudou: () => void; altura?: string; onVoltar?: () => void }) {
  const { data, mutate } = useSWR<Detalhe>(`/api/instagram/conversas/${id}`, fetcher, { refreshInterval: 8_000 });
  const [texto, setTexto] = useState("");
  const [tel, setTel] = useState("");
  const [aviso, setAviso] = useState<{ texto: string; erro?: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }); }, [data?.mensagens.length]);
  if (!data) return <div className="rounded-lg border border-neutral-200 bg-surface p-6 text-sm text-neutral-500">Carregando…</div>;
  const dentroDaJanela = !!data.podeResponderAte && new Date(data.podeResponderAte).getTime() > Date.now();

  async function enviar() {
    if (!texto.trim()) return;
    setEnviando(true);
    setAviso(null);
    try {
      const r = await fetch(`/api/instagram/conversas/${id}/enviar`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto }) });
      if (!r.ok) return setAviso({ texto: await erroDaResposta(r), erro: true });
      setTexto("");
      mutate();
      onMudou();
    } finally {
      setEnviando(false);
    }
  }
  async function criarNegociacao() {
    setAviso(null);
    const r = await fetch(`/api/instagram/conversas/${id}/negociacao`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ telefone: tel }) });
    if (!r.ok) return setAviso({ texto: await erroDaResposta(r), erro: true });
    setAviso({ texto: "Negociação criada no CRM, com uma tarefa de chamar no WhatsApp." });
    setTel("");
    mutate();
    onMudou();
  }

  return (
    <div className={`flex ${altura} flex-col overflow-hidden rounded-lg border border-neutral-200 bg-surface`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3">
        {onVoltar && (
          <button onClick={onVoltar} className="text-xs text-accent hover:underline md:hidden">← Voltar</button>
        )}
        <div>
          <p className="text-sm font-semibold">{data.conversa.nome ?? (data.conversa.username ? `@${data.conversa.username}` : "Contato do Instagram")}</p>
          {data.conversa.username && <p className="text-xs text-neutral-500">@{data.conversa.username}</p>}
        </div>
        {data.conversa.negociacaoId ? (
          <Link href="/crm" className="text-xs text-accent hover:underline">Negociação no CRM{data.conversa.telefone ? ` · WhatsApp ${data.conversa.telefone}` : ""}</Link>
        ) : (
          <div className="flex items-center gap-2">
            <input aria-label="WhatsApp do cliente" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="WhatsApp do cliente" className={`${campo} w-44 !py-1.5`} />
            <button className={botaoSecundario} disabled={!tel.trim()} onClick={criarNegociacao}>Criar negociação</button>
          </div>
        )}
      </div>
      {data.conversa.vendedorIa?.status === "ATIVA" && <p className="border-b border-emerald-100 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">O Vendedor IA está atendendo esta conversa. Se você responder por aqui, ele sai.</p>}
      {data.conversa.vendedorIa?.status === "TRANSFERIDA" && (
        <p className="border-b border-amber-100 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          A IA passou esta conversa para a equipe{data.conversa.vendedorIa.motivo ? ` (${data.conversa.vendedorIa.motivo})` : ""}.{data.conversa.vendedorIa.resumo ? ` Resumo: ${data.conversa.vendedorIa.resumo}` : ""}
        </p>
      )}
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto bg-neutral-50 px-4 py-3">
        {data.mensagens.map((m) => (
          <div key={m.id} className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${m.direcao === "SAIDA" ? "self-end bg-accent text-white" : "self-start border border-neutral-200 bg-surface"}`}>
            {m.texto}
            <span className={`mt-1 block text-[10px] ${m.direcao === "SAIDA" ? "text-white/70" : "text-neutral-400"}`}>{new Date(m.enviadaEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
          </div>
        ))}
        <div ref={fim} />
      </div>
      <div className="flex flex-col gap-2 border-t border-neutral-100 p-3">
        {aviso && <p className={`text-xs ${aviso.erro ? "text-red-600" : "text-accent"}`}>{aviso.texto}</p>}
        {!dentroDaJanela && <p className="rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-700">Passaram mais de 24 horas desde a última mensagem do cliente: o Instagram não deixa mais responder por aqui. Se ele passou o WhatsApp, chame por lá.</p>}
        <div className="flex gap-2">
          <textarea aria-label="Resposta" value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); } }} rows={2} maxLength={1000} disabled={!dentroDaJanela} placeholder={dentroDaJanela ? "Escreva a resposta (Enter envia)" : "Fora da janela de 24 h"} className={`${campo} flex-1 resize-none`} />
          <button className={botaoPrimario} disabled={enviando || !dentroDaJanela || !texto.trim()} onClick={enviar}>Enviar</button>
        </div>
      </div>
    </div>
  );
}
