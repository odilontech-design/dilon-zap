"use client";

import { quandoInstagram } from "../veiculos/instagram/conversa-instagram";

/**
 * O Instagram dentro do Inbox. O Inbox do WhatsApp não é tocado: as conversas do Instagram continuam
 * guardadas à parte (InstagramConversa) e aparecem aqui como um segundo canal, com a etiqueta "Instagram".
 */

export type ConversaDoInstagram = {
  id: string;
  nome: string | null;
  username: string | null;
  ultimoTexto: string;
  ultimaMensagemEm: string;
  ultimaEntradaEm: string | null;
  naoLidas: number;
  respondidaEm: string | null;
  telefone: string | null;
  negociacaoId: string | null;
  /** O Vendedor IA: atendendo (ATIVA) ou já passou a conversa para a equipe (TRANSFERIDA, com o motivo). */
  vendedorIa?: { status: "ATIVA" | "TRANSFERIDA"; motivo: string | null } | null;
};

export type CaixaDoInstagram = {
  conta: { username: string; status: "CONECTADA" | "ERRO" | "DESCONECTADA" } | null;
  naoLidas: number;
  conversas: ConversaDoInstagram[];
};

export type Canal = "WHATSAPP" | "INSTAGRAM";

/** Chave de escolha entre WhatsApp e Instagram. Só aparece quando a empresa tem uma conta do Instagram conectada. */
export function SeletorDeCanal({ canal, onEscolher, naoLidasInstagram }: { canal: Canal; onEscolher: (c: Canal) => void; naoLidasInstagram: number }) {
  const base = "flex-1 px-2 py-2 text-xs font-medium border-b-2 flex items-center justify-center gap-1.5";
  const ativo = "border-accent text-accent";
  const inativo = "border-transparent text-neutral-500 hover:text-neutral-800";
  return (
    <div className="flex border-b border-neutral-200" role="tablist" aria-label="Canal">
      <button role="tab" aria-selected={canal === "WHATSAPP"} onClick={() => onEscolher("WHATSAPP")} className={`${base} ${canal === "WHATSAPP" ? ativo : inativo}`}>
        WhatsApp
      </button>
      <button role="tab" aria-selected={canal === "INSTAGRAM"} onClick={() => onEscolher("INSTAGRAM")} data-testid="canal-instagram" className={`${base} ${canal === "INSTAGRAM" ? ativo : inativo}`}>
        Instagram
        {naoLidasInstagram > 0 && <span className="text-[10px] rounded-full bg-accent px-1.5 py-0.5 text-white">{naoLidasInstagram > 99 ? "99+" : naoLidasInstagram}</span>}
      </button>
    </div>
  );
}

/** A lista de conversas do Instagram, no mesmo desenho da lista do WhatsApp, cada uma com a etiqueta Instagram. */
export function ListaDoInstagram({ conversas, aberta, onAbrir }: { conversas: ConversaDoInstagram[]; aberta: string | null; onAbrir: (id: string) => void }) {
  return (
    <div className="flex-1 overflow-y-auto" data-testid="lista-instagram">
      {conversas.length === 0 && <p className="text-sm text-neutral-500 px-4 py-6">Nenhuma conversa do Instagram ainda.</p>}
      {conversas.map((c) => {
        const esperando = !!c.ultimaEntradaEm && (!c.respondidaEm || c.respondidaEm < c.ultimaEntradaEm);
        const nome = c.nome ?? (c.username ? `@${c.username}` : "Contato do Instagram");
        return (
          <button key={c.id} onClick={() => onAbrir(c.id)} className={`w-full text-left px-4 py-3 border-b border-neutral-100 hover:bg-neutral-50 ${aberta === c.id ? "bg-neutral-100" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <p className={`text-sm truncate ${c.naoLidas > 0 ? "font-semibold" : "font-medium"}`}>{nome}</p>
              <span className="text-[11px] text-neutral-400 shrink-0">{quandoInstagram(c.ultimaMensagemEm)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 mt-0.5">
              <p className={`text-xs truncate ${c.naoLidas > 0 ? "text-neutral-800" : "text-neutral-500"}`}>{c.ultimoTexto}</p>
              {c.naoLidas > 0 && (
                <span className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[10px] font-semibold flex items-center justify-center">
                  {c.naoLidas > 9 ? "9+" : c.naoLidas}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 mt-1.5 flex-wrap">
              <span className="text-[10px] rounded-full bg-pink-100 text-pink-800 px-2 py-0.5 font-medium">Instagram</span>
              {c.vendedorIa?.status === "ATIVA" && <span className="text-[10px] rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 font-medium" title="O Vendedor IA está atendendo esta conversa">IA atendendo</span>}
              {c.vendedorIa?.status === "TRANSFERIDA" && <span className="text-[10px] rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 font-medium" title={c.vendedorIa.motivo ? `A IA passou para a equipe: ${c.vendedorIa.motivo}` : "A IA passou para a equipe"}>⤷ passou para a equipe</span>}
              {esperando && <span className="text-[10px] rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 font-medium">aguardando resposta há {quandoInstagram(c.ultimaEntradaEm!)}</span>}
            </div>
          </button>
        );
      })}
    </div>
  );
}
