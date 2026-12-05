"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import { botaoPrimario, botaoSecundario, fetcher, secao } from "../comum";
import { ConversaInstagram, quandoInstagram } from "./conversa-instagram";

type Conversa = { id: string; nome: string | null; username: string | null; ultimoTexto: string; ultimaMensagemEm: string; ultimaEntradaEm: string | null; naoLidas: number; respondidaEm: string | null; telefone: string | null; negociacaoId: string | null };
type Caixa = {
  gerencia: boolean;
  configurada: boolean;
  webhook: string | null;
  conta: { username: string; nome: string | null; status: "CONECTADA" | "ERRO" | "DESCONECTADA"; erro: string | null; webhookEm: string | null; expiraEm: string | null } | null;
  naoLidas: number;
  conversas: Conversa[];
};

const RETORNO: Record<string, { texto: string; erro?: boolean }> = {
  conectada: { texto: "Instagram conectado. As mensagens diretas novas vão aparecer aqui." },
  "conectada-sem-webhook": { texto: "Instagram conectado, mas a Meta ainda não confirmou o envio das mensagens novas. Veja o aviso abaixo.", erro: true },
  negada: { texto: "A autorização foi negada no Instagram.", erro: true },
  invalida: { texto: "O retorno do Instagram não confere com o pedido. Tente conectar de novo.", erro: true },
  falhou: { texto: "A conexão com o Instagram não foi concluída.", erro: true },
  "outra-loja": { texto: "Esta conta do Instagram já está conectada em outra loja.", erro: true },
  "nao-configurada": { texto: "A integração com o Instagram ainda não foi configurada no servidor.", erro: true },
};

const quando = quandoInstagram;

/** Caixa de entrada do Instagram da loja: conversas à esquerda, mensagens e resposta à direita. */
export function CaixaInstagram() {
  const { data, mutate } = useSWR<Caixa>("/api/instagram/conversas", fetcher, { refreshInterval: 10_000 });
  const params = useSearchParams();
  const [aberta, setAberta] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; erro?: boolean } | null>(null);
  useEffect(() => {
    const r = params.get("ig");
    const detalhe = params.get("erro");
    if (r && RETORNO[r]) setAviso(detalhe ? { ...RETORNO[r], texto: `${RETORNO[r].texto} Motivo: ${detalhe.slice(0, 300)}` } : RETORNO[r]);
  }, [params]);
  if (!data) return <p className="text-sm text-neutral-500">Carregando…</p>;
  const conta = data.conta;
  const conectada = conta?.status === "CONECTADA";

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      {aviso && (
        <p role="status" className={`rounded-md px-3 py-2 text-sm ${aviso.erro ? "bg-red-500/10 text-red-600" : "bg-accent/10 text-accent"}`}>
          {aviso.texto}
        </p>
      )}

      {!conectada ? (
        <section className={secao} data-testid="instagram-conectar">
          <h2 className="text-sm font-semibold">Instagram da loja</h2>
          {conta?.status === "ERRO" && conta.erro && <p className="rounded-md bg-red-500/10 px-3 py-2 text-xs text-red-600">{conta.erro}</p>}
          <p className="text-sm text-neutral-600">Conecte a conta profissional (comercial) do Instagram da loja. As mensagens diretas passam a chegar aqui, e a equipe responde sem sair do Zap. Quando o cliente passa o WhatsApp, vira negociação no CRM.</p>
          {!data.configurada && <p className="rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-700">A integração ainda não foi configurada no servidor (app da Meta).</p>}
          {data.gerencia ? (
            <div>
              <a href="/api/instagram/conectar" className={`${botaoPrimario} inline-block ${data.configurada ? "" : "pointer-events-none opacity-50"}`}>
                {conta ? "Reconectar o Instagram" : "Conectar o Instagram"}
              </a>
            </div>
          ) : (
            <p className="text-xs text-neutral-500">Peça à gestão da loja para conectar.</p>
          )}
        </section>
      ) : (
        <section className={`${secao} !flex-row flex-wrap items-center justify-between`}>
          <div>
            <p className="text-sm font-semibold">@{conta!.username}</p>
            <p className="text-xs text-neutral-500">{data.naoLidas > 0 ? `${data.naoLidas} mensagem(ns) não lida(s)` : "Tudo lido"}</p>
          </div>
          {!conta!.webhookEm && <p className="rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-700">As mensagens novas ainda não estão chegando (a Meta não confirmou o webhook). Peça à Dilon Tech para conferir o endereço de webhook do app.</p>}
          {data.gerencia && (
            <button className={botaoSecundario} onClick={async () => { if (confirm("Desconectar o Instagram? O histórico fica, mas as mensagens novas param de chegar.")) { await fetch("/api/instagram/desconectar", { method: "POST" }); mutate(); } }}>
              Desconectar
            </button>
          )}
        </section>
      )}

      {data.gerencia && data.webhook && (
        <details className="text-xs text-neutral-500">
          <summary className="cursor-pointer">Dados para configurar o app da Meta (Dilon Tech)</summary>
          <p className="mt-1">URL de callback do webhook: <code className="break-all rounded bg-neutral-100 px-1">{data.webhook}</code> · campo assinado: <code className="rounded bg-neutral-100 px-1">messages</code></p>
        </details>
      )}

      {(conectada || data.conversas.length > 0) && (
        <div className="grid gap-4 md:grid-cols-[320px_1fr]" data-testid="caixa-instagram">
          <ul className="flex max-h-[70vh] flex-col divide-y divide-neutral-100 overflow-y-auto rounded-lg border border-neutral-200 bg-surface">
            {data.conversas.length === 0 && <li className="p-6 text-center text-sm text-neutral-500">Nenhuma conversa ainda.</li>}
            {data.conversas.map((c) => {
              const espera = c.ultimaEntradaEm && (!c.respondidaEm || c.respondidaEm < c.ultimaEntradaEm);
              return (
                <li key={c.id}>
                  <button onClick={() => setAberta(c.id)} className={`flex w-full flex-col gap-0.5 px-3 py-3 text-left hover:bg-neutral-50 ${aberta === c.id ? "bg-accent/5" : ""}`}>
                    <span className="flex items-center justify-between gap-2">
                      <span className={`truncate text-sm ${c.naoLidas ? "font-semibold" : "font-medium"}`}>{c.nome ?? (c.username ? `@${c.username}` : "Contato do Instagram")}</span>
                      <span className="shrink-0 text-xs text-neutral-400">{quando(c.ultimaMensagemEm)}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-neutral-500">{c.ultimoTexto}</span>
                      {c.naoLidas > 0 && <span className="shrink-0 rounded-full bg-accent px-1.5 text-[11px] text-white">{c.naoLidas}</span>}
                    </span>
                    {espera && <span className="text-[11px] text-amber-700">aguardando resposta há {quando(c.ultimaEntradaEm!)}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {aberta ? <ConversaInstagram key={aberta} id={aberta} onMudou={() => mutate()} /> : <div className="hidden items-center justify-center rounded-lg border border-dashed border-neutral-300 p-8 text-sm text-neutral-500 md:flex">Escolha uma conversa.</div>}
        </div>
      )}
    </div>
  );
}

