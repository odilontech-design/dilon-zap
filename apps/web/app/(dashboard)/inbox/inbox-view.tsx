"use client";

import { rotuloDeData } from "@/lib/rotulo-data";
import { esperaSemResposta, textoDaEspera } from "@/lib/sem-resposta";
import { salvarContato } from "@/lib/salvar-contato";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRecurso, useTermoPedido } from "@/components/recursos-context";
import { TextoWhatsApp, semMarcacao } from "@/components/texto-whatsapp";
import { lerVcards } from "@/lib/vcard";
import { casaComBusca } from "@/lib/busca";
import { useRouter, useSearchParams } from "next/navigation";
import { rolarAte, rolarParaOFim } from "@/lib/rolagem";
import useSWR from "swr";
import EmojiPickerReact, { EmojiStyle } from "emoji-picker-react";
import {
  aplicarMarca,
  aplicarLinhas,
  organizarTexto,
  precisaOrganizar,
  type Marca,
  type TipoDeLinha,
} from "@/lib/formatar-texto";
import { Avatar } from "@/components/avatar";
import { ConversaInstagram } from "../veiculos/instagram/conversa-instagram";
import { ListaDoInstagram, SeletorDeCanal, type CaixaDoInstagram, type Canal } from "./instagram-no-inbox";
import { VisualizadorDeImagens } from "@/components/visualizador-de-imagens";
import {
  contactLabel,
  formatListTimestamp,
  formatPhoneDisplay,
  formatTime,
  telefoneDoAutor,
  formatarTelefone,
  type ContactRef,
} from "@/lib/contact";
import { readableTextColor, tagColor, type TagDef } from "@/lib/tags";
import { OrderPanel, type Pedido } from "@/components/order-panel";
import { EtapasPorFunil } from "@/components/etapas-por-funil";
import { ContactCard } from "@/components/contact-card";
import { SeloPendencia, type PendenciaResumo } from "@/components/selo-pendencia";
import { MOTIVOS_FECHAMENTO, MOTIVO_OUTRO } from "@/lib/close-reasons";
import {
  CONVERSATION_LIST_INTERVAL,
  MESSAGES_INTERVAL,
  SESSION_HEALTH_INTERVAL,
  STATUS_COUNTS_INTERVAL,
  UNREAD_COUNT_INTERVAL,
} from "@/lib/polling";
import { EscolherVeiculo } from "@/components/escolher-veiculo";
import { SimuladorDeFinanciamento } from "@/components/simulador-financiamento";
import { AgenteDaConversa } from "@/components/agente-da-conversa";
import { AgenteDeCarros } from "@/components/agente-de-carros";

type ConversationStatus = "OPEN" | "PENDING" | "RESOLVED";
type MessageStatus = "PENDING" | "SENT" | "DELIVERED" | "READ" | "FAILED";

type MarcadorAtendimento = {
  numero: number;
  iniciadoEm: string;
  encerradoEm: string | null;
  motivo: string | null;
  encerradoPor: string | null;
  emAndamento: boolean;
};

/** Um marcador achatado: cada ciclo vira um evento de início e um de fim. */
type EventoAtendimento = {
  chave: string;
  tipo: "inicio" | "fim";
  numero: number;
  quando: number;
  iso: string;
  motivo: string | null;
  por: string | null;
  emAndamento: boolean;
};

type ConversationSummary = {
  id: string;
  ticketNumber: number;
  status: ConversationStatus;
  tags: string[];
  contact: ContactRef;
  assignedTo: { id: string; name: string } | null;
  // Setor da conversa. Convive com assignedTo em vez de substituir: setor
  // responde de quem e o assunto, assignedTo responde quem esta cuidando.
  // Setor sem responsavel e a fila — o estado que a equipe do setor puxa.
  setor: { id: string; nome: string; cor: string } | null;
  unreadCount: number;
  // Calculado no servidor em relação a quem pediu: o mesmo registro é aviso
  // pra quem recebeu a conversa e nada pros outros.
  transferidaParaMim: boolean;
  transferidaPor: string | null;
  // Só com busca: pedaço da mensagem onde o que foi digitado aparece.
  trechoDaBusca?: string;
  messages: { body: string; direction: "INBOUND" | "OUTBOUND"; createdAt: string }[];
};

type ConversationDetail = {
  id: string;
  ticketNumber: number;
  status: ConversationStatus;
  tags: string[];
  contact: ContactRef & { stageId: string | null; notes: string | null; grupoParticipantes?: number | null; pendencia?: PendenciaResumo | null };
  assignedTo: { id: string; name: string } | null;
  setor: { id: string; nome: string } | null;
  closeReason: string | null;
};

type SetorDef = { id: string; nome: string; ativo: boolean };

/** Um trecho do histórico ficou escondido (outro setor) — ver historico-setor.ts. */
/** Um encaminhamento entre setores, com o motivo que o atendente escreveu. */
type MarcadorSetor = {
  id: string;
  criadoEm: string;
  deSetorNome: string | null;
  paraSetorNome: string | null;
  paraPessoaNome: string | null;
  motivo: string;
  porNome: string | null;
};

type MediaType = "AUDIO" | "IMAGE" | "DOCUMENT" | "VIDEO";

type QuotedMessage = {
  id: string;
  body: string;
  direction: "INBOUND" | "OUTBOUND";
  mediaType: MediaType | null;
  isDeleted: boolean;
  sender: { name: string } | null;
  // Autor, quando a mensagem citada é de alguém num grupo.
  autorNome?: string | null;
};

type MessageReaction = { id: string; emoji: string; fromMe: boolean };

type Message = {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  status: MessageStatus;
  body: string;
  createdAt: string;
  mediaType: MediaType | null;
  mediaMimeType: string | null;
  mediaFileName: string | null;
  mediaDurationSeconds: number | null;
  sender: { name: string } | null;
  // Quem mandou, em mensagem de grupo. Nulo em chat 1:1.
  autorNome: string | null;
  // JID de quem mandou, no grupo. Quase sempre @lid, sem número.
  autorJid: string | null;
  // Telefone de quem mandou, resolvido pela API a partir dos membros do grupo
  // (o @lid sozinho não diz o número). Nulo fora de grupo ou se ninguém
  // atualizou os participantes ainda.
  autorTelefone: string | null;
  isEdited: boolean;
  bodyOriginal?: string | null;
  contatoVcard?: string | null;
  isDeleted: boolean;
  isForwarded: boolean;
  retryRequestedAt: string | null;
  retryServedAt: string | null;
  quotedMessage: QuotedMessage | null;
  reactions: MessageReaction[];
};

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const SENT_STATUSES: MessageStatus[] = ["SENT", "DELIVERED", "READ"];

// Depois disso sem o WhatsApp confirmar a entrega, o Inbox avisa em vez de
// mostrar só o ✓ de "saiu daqui".
//
// Existe porque a falha era SILENCIOSA: quando o aparelho do cliente não
// consegue decifrar a mensagem (ele mostra "Aguardando mensagem" no lugar do
// texto), pra atendente estava tudo certo — ela achava que respondeu e o
// cliente achava que foi ignorado, e ninguém descobria até o cliente reclamar.
//
// 10 min é folgado de propósito: confirmação normal chega em segundos, e
// cliente sem sinal pode legitimamente demorar. Por isso o aviso fala em "sem
// confirmação", nunca em "não entregue" — não é prova de falha, é um "confere
// isso". Avisar demais treina a atendente a ignorar o aviso.
const DELIVERY_WARN_AFTER_MS = 10 * 60 * 1000;

function quotedLabel(quoted: QuotedMessage, contact: ContactRef) {
  // Num grupo o contato da conversa é o grupo: quem falou é o autor da mensagem.
  return quoted.direction === "OUTBOUND" ? quoted.sender?.name ?? "Você" : quoted.autorNome ?? contactLabel(contact);
}

function quotedSnippet(quoted: QuotedMessage) {
  if (quoted.isDeleted) return "Mensagem apagada";
  if (quoted.body) return quoted.body;
  if (quoted.mediaType === "IMAGE") return "📷 Imagem";
  if (quoted.mediaType === "AUDIO") return "🎤 Áudio";
  if (quoted.mediaType === "VIDEO") return "🎥 Vídeo";
  if (quoted.mediaType === "DOCUMENT") return "📄 Documento";
  return "";
}

type TenantUser = { id: string; name: string };

// Lança em resposta não-OK em vez de devolver o corpo de erro como se fosse
// dado válido — sem isso, um { error: "..." } de um 404/400 era tratado como
// se fosse o objeto esperado (ex: a conversa), e a tela quebrava tentando ler
// campos que não existem nesse corpo de erro.
// Sessão que acabou (logout em outra aba, cookie vencido): as rotas respondem com um
// redirecionamento para /login e o navegador devolve a página de login com status 200.
// Sem reconhecer isso, a tela tentava ler a página de login como se fosse a conversa e
// dizia que a conversa "não está mais disponível" (relatado em 07/11).
class SessaoExpirada extends Error {
  constructor() {
    super("sessão expirada");
    this.name = "SessaoExpirada";
  }
}

async function fetcher(url: string) {
  const res = await fetch(url);
  if (res.status === 401 || (res.redirected && new URL(res.url).pathname.startsWith("/login"))) {
    throw new SessaoExpirada();
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(typeof body.error === "string" ? body.error : `falha ao buscar ${url}`);
  }
  return res.json();
}

const TABS: { key: ConversationStatus; label: string }[] = [
  { key: "OPEN", label: "Ativos" },
  { key: "PENDING", label: "Pendentes" },
  { key: "RESOLVED", label: "Fechados" },
];

const STATUS_ACTION_LABEL: Record<ConversationStatus, string> = {
  OPEN: "Reabrir",
  PENDING: "Marcar pendente",
  RESOLVED: "Resolver",
};

// Bipe curto gerado na hora via Web Audio — sem precisar de um arquivo de
// áudio externo pra empacotar. Dois tons subindo, parecido com o "pop" do
// WhatsApp.
function playNotificationSound() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    [880, 1108].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.09 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.15);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.16);
    });
    setTimeout(() => ctx.close(), 500);
  } catch {
    // navegador sem suporte a Web Audio, ou bloqueou por falta de interação — sem som mesmo
  }
}

export function InboxView({ ehFinanceiro, meuId, alertaSemRespostaMin = null }: { ehFinanceiro: boolean; meuId: string; alertaSemRespostaMin?: number | null }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<ConversationStatus>("OPEN");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [tagFilter, setTagFilter] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [showNewConversation, setShowNewConversation] = useState(false);

  // Instagram como segundo canal do Inbox. A rota responde erro nas empresas sem o recurso Veículos, e aí
  // `instagram` fica indefinido e o seletor de canal nem aparece: o Inbox do WhatsApp segue exatamente como era.
  const [canal, setCanal] = useState<Canal>("WHATSAPP");
  const [instagramAberta, setInstagramAberta] = useState<string | null>(null);
  const { data: instagram, mutate: mutateInstagram } = useSWR<CaixaDoInstagram>("/api/instagram/conversas", fetcher, {
    refreshInterval: 10_000,
    shouldRetryOnError: false,
  });
  const temInstagram = !!instagram?.conta;
  const noInstagram = temInstagram && canal === "INSTAGRAM";
  const abertoNaTela = noInstagram ? instagramAberta : selectedId;

  const query = new URLSearchParams({ status: tab });
  if (search.trim()) query.set("search", search.trim());
  if (tagFilter) query.set("tag", tagFilter);
  if (assigneeFilter) query.set("assignedToId", assigneeFilter);
  if (unreadOnly) query.set("unreadOnly", "1");

  const {
    data: conversations,
    error: erroDaLista,
    mutate: mutateList,
  } = useSWR<ConversationSummary[]>(
    `/api/conversations?${query.toString()}`,
    fetcher,
    { refreshInterval: CONVERSATION_LIST_INTERVAL }
  );
  // Sessão expirada: volta para o login em vez de ficar com a lista parada. A página de login só
  // é a resposta da API quando NÃO há sessão, então não há laço possível.
  useEffect(() => {
    if (erroDaLista?.name === "SessaoExpirada") window.location.assign("/login");
  }, [erroDaLista]);
  const { data: users } = useSWR<TenantUser[]>("/api/users", fetcher);
  const { data: tagDefs } = useSWR<TagDef[]>("/api/tags", fetcher);
  // Mesmo filtro da lista, sem o status: o número de cada aba bate com o que
  // ela mostra quando a atendente, o setor ou a busca estão escolhidos.
  const filtroDasAbas = new URLSearchParams(query);
  filtroDasAbas.delete("status");
  const { data: statusCounts } = useSWR<Record<ConversationStatus, number> & { naoLidas?: Record<ConversationStatus, number> }>(
    `/api/conversations/status-counts?${filtroDasAbas.toString()}`,
    fetcher,
    { refreshInterval: STATUS_COUNTS_INTERVAL }
  );
  const availableTags = Array.from(new Set((conversations ?? []).flatMap((c) => c.tags))).sort();
  const activeFilterCount = [tagFilter, assigneeFilter, unreadOnly ? "1" : ""].filter(Boolean).length;

  // Contagem global (todas as abas) só pra saber quando tocar o som — uma
  // mensagem nova pode chegar numa conversa que não está na aba aberta agora.
  const { data: unread } = useSWR<{ count: number }>("/api/conversations/unread-count", fetcher, {
    refreshInterval: UNREAD_COUNT_INTERVAL,
  });
  const previousUnreadRef = useRef<number | null>(null);
  useEffect(() => {
    if (unread === undefined) return;
    if (previousUnreadRef.current !== null && unread.count > previousUnreadRef.current) {
      playNotificationSound();
    }
    previousUnreadRef.current = unread.count;
  }, [unread]);

  // Vindo de "Conversar" na tela de Contatos: abre direto a conversa criada,
  // na aba certa pro status dela, sem precisar procurar na lista.
  useEffect(() => {
    const openId = searchParams.get("open");
    if (!openId) return;

    fetcher(`/api/conversations/${openId}`).then((conversation: ConversationDetail) => {
      if (!conversation?.id) return;
      setTab(conversation.status);
      handleSelectConversation(conversation.id);
    });
    router.replace("/inbox");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na primeira renderização, com o ?open= inicial
  }, []);

  function handleSelectConversation(id: string) {
    setSelectedId(id);
    fetch(`/api/conversations/${id}/read`, { method: "POST" }).then(() => mutateList());
  }

  return (
    <div className="flex h-[calc(100dvh-3rem)] md:h-screen">
      <div
        className={`${
          abertoNaTela ? "hidden" : "flex"
        } md:flex w-full md:w-80 shrink-0 border-r border-neutral-200 flex-col`}
      >
        <div className="flex items-center justify-between px-4 py-4 border-b border-neutral-200">
          <h1 className="text-lg font-semibold">Inbox</h1>
          <button
            onClick={() => setShowNewConversation(true)}
            className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
          >
            + Nova conversa
          </button>
        </div>
        {temInstagram && <SeletorDeCanal canal={canal} onEscolher={(c) => { setCanal(c); setSelectedId(null); setInstagramAberta(null); }} naoLidasInstagram={instagram?.naoLidas ?? 0} />}
        {noInstagram && <ListaDoInstagram conversas={instagram?.conversas ?? []} aberta={instagramAberta} onAbrir={setInstagramAberta} />}
        {!noInstagram && (<>
        <div className="flex border-b border-neutral-200">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => {
                setTab(t.key);
                setSelectedId(null);
              }}
              className={`flex-1 px-2 py-2 text-xs font-medium border-b-2 flex items-center justify-center gap-1.5 ${
                tab === t.key
                  ? "border-accent text-accent"
                  : "border-transparent text-neutral-500 hover:text-neutral-800"
              }`}
            >
              {t.label}
              {/* Total de conversas da aba, já com o filtro aplicado. As não
                  lidas ficam no menu da esquerda e na dica ao passar o mouse. */}
              {!!statusCounts?.[t.key] && (
                <span
                  title={
                    statusCounts.naoLidas?.[t.key]
                      ? `${statusCounts[t.key]} conversa(s), ${statusCounts.naoLidas[t.key]} mensagem(ns) não lida(s)`
                      : `${statusCounts[t.key]} conversa(s)`
                  }
                  className={`text-[10px] rounded-full px-1.5 py-0.5 ${
                    tab === t.key ? "bg-accent/15 text-accent" : "bg-neutral-200 text-neutral-600"
                  }`}
                >
                  {statusCounts[t.key]}
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 px-3 py-2 border-b border-neutral-200">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, número ou mensagem..."
            className="flex-1 rounded-md border border-neutral-300 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`relative shrink-0 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
              showFilters ? "border-accent text-accent" : "border-neutral-300 text-neutral-600 hover:bg-neutral-50"
            }`}
          >
            Filtros
            {activeFilterCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-accent text-white text-[9px] flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
        {showFilters && (
          <div className="flex flex-col gap-2 px-3 py-3 border-b border-neutral-200 bg-neutral-50 text-xs">
            <div>
              <label className="block text-[10px] font-medium text-neutral-500 mb-1">Tag</label>
              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                className="w-full rounded-md border border-neutral-300 px-2 py-1.5 text-xs"
              >
                <option value="">Todas</option>
                {availableTags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-medium text-neutral-500 mb-1">Atribuído a</label>
              <select
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
                className="w-full rounded-md border border-neutral-300 px-2 py-1.5 text-xs"
              >
                <option value="">Todos</option>
                <option value="sem">Sem responsável</option>
                {users?.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-1.5 text-neutral-600">
              <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} />
              Só não lidas
            </label>
            {activeFilterCount > 0 && (
              <button
                onClick={() => {
                  setTagFilter("");
                  setAssigneeFilter("");
                  setUnreadOnly(false);
                }}
                className="self-start text-accent hover:underline"
              >
                Limpar filtros
              </button>
            )}
          </div>
        )}
        <div className="flex-1 overflow-y-auto">
          {conversations?.length === 0 && (
            <p className="text-sm text-neutral-500 px-4 py-6">Nenhuma conversa nessa aba.</p>
          )}
          {conversations?.map((c) => (
            <button
              key={c.id}
              onClick={() => handleSelectConversation(c.id)}
              className={`w-full text-left px-4 py-3 border-b border-neutral-100 hover:bg-neutral-50 ${
                selectedId === c.id ? "bg-neutral-100" : ""
              }`}
            >
              <div className="flex gap-3">
                <Avatar contact={c.contact} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className={`text-sm truncate ${c.unreadCount > 0 ? "font-semibold" : "font-medium"}`}>
                        {contactLabel(c.contact)}
                      </p>
                      <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                        #{c.ticketNumber}
                      </span>
                    </div>
                    {c.messages[0] && (
                      <span className="text-[11px] text-neutral-400 shrink-0">
                        {formatListTimestamp(c.messages[0].createdAt)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p
                      className={`text-xs truncate ${c.unreadCount > 0 ? "text-neutral-800" : "text-neutral-500"}`}
                    >
                      {semMarcacao(c.messages[0]?.body ?? "")}
                    </p>
                    {c.unreadCount > 0 && (
                      <span className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[10px] font-semibold flex items-center justify-center">
                        {c.unreadCount > 9 ? "9+" : c.unreadCount}
                      </span>
                    )}
                  </div>
                  {/* Achada pelo texto: mostra onde a palavra aparece, pra
                      conferir o endereço sem abrir a conversa. */}
                  {c.trechoDaBusca && (
                    <p
                      title={c.trechoDaBusca}
                      className="mt-0.5 text-[11px] leading-snug text-neutral-600 bg-amber-50 rounded px-1.5 py-0.5 line-clamp-2"
                    >
                      …{c.trechoDaBusca}…
                    </p>
                  )}
                  <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                    {/* Some sozinho quando o responsável abre a conversa (ver
                        a rota /read) — não precisa de botão de "ok, vi". */}
                    {c.transferidaParaMim && (
                      <span
                        className="text-[10px] rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 font-medium"
                        title={
                          c.transferidaPor
                            ? `${c.transferidaPor} passou esta conversa pra você`
                            : "Esta conversa foi passada pra você"
                        }
                      >
                        ⤷ transferida pra você
                      </span>
                    )}
                    {(() => {
                      const espera = esperaSemResposta(c.status, c.messages[0], alertaSemRespostaMin);
                      return espera !== null ? (
                        <span
                          className="text-[10px] rounded-full bg-red-100 text-red-800 px-2 py-0.5 font-medium"
                          title="O cliente escreveu e ainda ninguém respondeu"
                        >
                          ⏰ sem resposta há {textoDaEspera(espera)}
                        </span>
                      ) : null;
                    })()}
                    {c.assignedTo && (
                      <span className="text-[10px] rounded-full bg-neutral-100 px-2 py-0.5 text-neutral-600">
                        {c.assignedTo.name}
                      </span>
                    )}
                    {c.setor && (
                      <span
                        className="text-[10px] rounded-full px-2 py-0.5"
                        style={{ backgroundColor: c.setor.cor, color: readableTextColor(c.setor.cor) }}
                        title={
                          c.assignedTo
                            ? `Setor ${c.setor.nome}`
                            : `Na fila do setor ${c.setor.nome} — ninguém assumiu ainda`
                        }
                      >
                        {c.setor.nome}
                        {!c.assignedTo && " · na fila"}
                      </span>
                    )}
                    {c.tags.map((tag) => {
                      const color = tagColor(tagDefs, tag);
                      return (
                        <span
                          key={tag}
                          className="text-[10px] rounded-full px-2 py-0.5"
                          style={{ backgroundColor: color, color: readableTextColor(color) }}
                        >
                          {tag}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
        </>)}
      </div>
      <div className={`${abertoNaTela ? "block" : "hidden"} md:block flex-1 min-w-0`}>
        {noInstagram && instagramAberta ? (
          <div className="h-full p-3">
            <ConversaInstagram key={instagramAberta} id={instagramAberta} altura="h-full" onMudou={() => mutateInstagram()} onVoltar={() => setInstagramAberta(null)} />
          </div>
        ) : noInstagram ? (
          <div className="flex items-center justify-center h-full text-sm text-neutral-400">Selecione uma conversa</div>
        ) : selectedId ? (
          <ConversationThread
            conversationId={selectedId}
            ehFinanceiro={ehFinanceiro}
            meuId={meuId}
            onChanged={() => mutateList()}
            onBack={() => setSelectedId(null)}
          />
        ) : (
          <div className="flex items-center justify-center h-full text-sm text-neutral-400">
            Selecione uma conversa
          </div>
        )}
      </div>

      {showNewConversation && (
        <NewConversationModal
          onClose={() => setShowNewConversation(false)}
          onStarted={(conversationId) => {
            setShowNewConversation(false);
            setTab("OPEN");
            mutateList();
            handleSelectConversation(conversationId);
          }}
        />
      )}
    </div>
  );
}

type ContatoDaAgenda = {
  id: string;
  name: string | null;
  waJid: string;
  phoneNumber: string | null;
  avatarUrl: string | null;
  lastStatusAt: string | null;
};

function NewConversationModal({
  onClose,
  onStarted,
}: {
  onClose: () => void;
  onStarted: (conversationId: string) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busca, setBusca] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reusa a mesma agenda que a tela de Contatos já busca — mesma chave do
  // SWR, então quem passou por lá nesta sessão abre o modal com a lista
  // pronta na hora, sem esperar um round-trip novo.
  const { data: contatos } = useSWR<ContatoDaAgenda[]>("/api/contacts", fetcher);

  const encontrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo || !contatos) return [];
    const digitos = termo.replace(/\D/g, "");
    return contatos
      .filter((c) => {
        const nome = (c.name ?? "").toLowerCase();
        const foneDigitos = (c.phoneNumber ?? "").replace(/\D/g, "");
        return nome.includes(termo) || (digitos.length >= 3 && foneDigitos.includes(digitos));
      })
      .slice(0, 8);
  }, [busca, contatos]);

  async function iniciarComContato(contactId: string) {
    setSaving(true);
    setError(null);
    const convRes = await fetch(`/api/contacts/${contactId}/start-conversation`, { method: "POST" });
    setSaving(false);
    if (!convRes.ok) {
      const body = await convRes.json().catch(() => ({}));
      setError(typeof body.error === "string" ? body.error : "não deu pra iniciar a conversa");
      return;
    }
    const conversation = await convRes.json();
    onStarted(conversation.id);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const contactRes = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() || undefined, phone }),
    });
    if (!contactRes.ok) {
      setSaving(false);
      const body = await contactRes.json().catch(() => ({}));
      setError(typeof body.error === "string" ? body.error : "telefone inválido");
      return;
    }
    const contact = await contactRes.json();
    await iniciarComContato(contact.id);
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-surface rounded-lg p-6 w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-lg">
        <h2 className="text-base font-semibold mb-4">Nova conversa</h2>

        <div className="mb-4">
          <label className="block text-xs font-medium text-neutral-700 mb-1">Buscar na agenda</label>
          <input
            autoFocus
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome ou número..."
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          />
          {busca.trim() && (
            <div className="mt-1.5 max-h-48 overflow-y-auto rounded-md border border-neutral-200 divide-y divide-neutral-100">
              {encontrados.length === 0 ? (
                <p className="px-3 py-2.5 text-sm text-neutral-400">
                  {contatos ? "Ninguém na agenda com esse nome ou número." : "Buscando..."}
                </p>
              ) : (
                encontrados.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={saving}
                    onClick={() => iniciarComContato(c.id)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-neutral-50 disabled:opacity-50"
                  >
                    <Avatar contact={c} size={28} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-neutral-900">
                        {c.name || "Contato sem nome"}
                      </span>
                      {c.phoneNumber && <span className="block text-xs text-neutral-500">{c.phoneNumber}</span>}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="mb-1 flex items-center gap-2 text-xs text-neutral-400">
          <span className="h-px flex-1 bg-neutral-200" />
          não achou? cadastre um novo
          <span className="h-px flex-1 bg-neutral-200" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Nome (opcional)</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Telefone (com DDD)</label>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="21967411481"
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2 mt-2">
            <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-neutral-500 hover:text-neutral-800">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Iniciando..." : "Iniciar conversa"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * A conversa aberta. Exportada pra tela de Grupos usar a mesma, em modoGrupo:
 * mídia, resposta, reação e envio são idênticos, e duas cópias divergiriam.
 * O que muda no grupo é o que ele não tem — status, responsável, ficha,
 * pedido, bloqueio e etiqueta — e o autor em cima de cada mensagem.
 */
export function ConversationThread({
  conversationId,
  ehFinanceiro,
  meuId,
  onChanged,
  onBack,
  modoGrupo = false,
}: {
  conversationId: string;
  ehFinanceiro: boolean;
  /** Quem está logado — ver o seletor de responsável. */
  meuId: string;
  onChanged: () => void;
  onBack: () => void;
  modoGrupo?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [showContact, setShowContact] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showTextos, setShowTextos] = useState(false);
  const [pedindoMotivo, setPedindoMotivo] = useState(false);
  const [pedindoBloqueio, setPedindoBloqueio] = useState(false);
  // Setor escolhido no seletor, esperando o motivo. Só vira transferência
  // depois que o atendente escreve do que se trata.
  // Encaminhamento esperando o motivo. `tipo` diz se o destino é um setor (vira
  // fila, sem responsável) ou uma pessoa — os dois pedem motivo, mas gravam
  // campos diferentes.
  const [transferindoPara, setTransferindoPara] = useState<{
    tipo: "setor" | "pessoa";
    id: string | null;
    nome: string;
  } | null>(null);
  const [vendoParticipantes, setVendoParticipantes] = useState(false);
  const [agendando, setAgendando] = useState(false);
  const [pedidoAberto, setPedidoAberto] = useState<Pedido | null>(null);
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState(false);
  // Áudio gravado espera aqui, com player, até a pessoa ouvir e mandar (ou
  // descartar) — antes ele saía direto ao parar a gravação, sem chance de
  // corrigir um áudio errado.
  const [audioPendente, setAudioPendente] = useState<{ file: File; url: string } | null>(null);
  const [segundosGravando, setSegundosGravando] = useState(0);
  useEffect(() => {
    if (!recording) return;
    setSegundosGravando(0);
    const t = setInterval(() => setSegundosGravando((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);
  const tempoGravando = `${Math.floor(segundosGravando / 60)}:${String(segundosGravando % 60).padStart(2, "0")}`;
  // Imagem/arquivo colado ou anexado espera aqui até confirmar — igual o
  // WhatsApp mostra a prévia antes de mandar, em vez de sair enviando na
  // hora que a pessoa cola ou escolhe o arquivo.
  const [anexoPendente, setAnexoPendente] = useState<{ file: File; url: string; ehImagem: boolean } | null>(
    null
  );
  const [legendaAnexo, setLegendaAnexo] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  // Só vale no celular: no computador a linha de ações aparece sempre.
  const [acoesAbertas, setAcoesAbertas] = useState(false);
  // Imagem aberta no visualizador, por id da mensagem. Guarda o id e não o
  // índice: chega mensagem nova o tempo todo, e índice apontaria pra outra
  // imagem no meio da conferência.
  const [imagemAberta, setImagemAberta] = useState<string | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [forwardBatch, setForwardBatch] = useState<Message[] | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [reactionBarFor, setReactionBarFor] = useState<string | null>(null);
  // Mensagens editadas com a versão original aberta (clique em "editado").
  const [originaisAbertas, setOriginaisAbertas] = useState<Set<string>>(new Set());
  const [enviandoContato, setEnviandoContato] = useState(false);
  // Clicar na citação leva à mensagem original e a destaca por um instante,
  // como no WhatsApp (pedido da Hemoderi, 14/10).
  const [destacada, setDestacada] = useState<string | null>(null);
  function irParaMensagem(id: string) {
    const alvo = document.getElementById(`msg-${id}`);
    if (!alvo) {
      alert("A mensagem original não está nesta conversa (pode ter sido apagada).");
      return;
    }
    rolarAte(messagesContainerRef.current, alvo);
    setDestacada(id);
    window.setTimeout(() => setDestacada((atual) => (atual === id ? null : atual)), 2000);
  }
  // Busca DENTRO da conversa (a lupa do WhatsApp): acha a palavra no texto, no
  // nome de quem escreveu e no nome do arquivo, e anda entre os resultados.
  // Vale também para Grupos, que usam esta mesma tela (André, Hemoderi, 19/10).
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [termoBusca, setTermoBusca] = useState("");
  const [indiceBusca, setIndiceBusca] = useState(0);
  const buscaInputRef = useRef<HTMLInputElement>(null);
  const [fullReactionPickerFor, setFullReactionPickerFor] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const draftInputRef = useRef<HTMLTextAreaElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const {
    data: conversation,
    error: conversationError,
    mutate: mutateConversation,
  } = useSWR<ConversationDetail>(`/api/conversations/${conversationId}`, fetcher);

  // Polling mais folgado que o das mensagens: agendamento muda de estado no
  // máximo a cada 30s (o ciclo do worker), então consultar mais rápido só
  // gastaria requisição.
  // Pedidos abertos desta conversa. Não traz fechados nem cancelados: o que
  // interessa dentro da conversa é o que ainda está em andamento.
  // Chave nula quando Pedidos está fora do plano: o SWR simplesmente não
  // busca. Sem isso a rota responderia 403 a cada 30 segundos, pra sempre,
  // numa tela que fica aberta o dia inteiro.
  const temPedidos = useRecurso("PEDIDOS");
  // Biblioteca de documentos e vídeos dos produtos (ver PainelMateriais em
  // Produtos). Em grupo não aparece: é material pra mandar a cliente.
  const temMateriais = useRecurso("MATERIAIS");
  const [escolhendoMaterial, setEscolhendoMaterial] = useState(false);
  // Revenda de veículos: mandar um carro do estoque na conversa.
  const temVeiculos = useRecurso("VEICULOS");
  // O vendedor de IA por conversa existe só onde o SDR está ligado (hoje, a Dilon Tech).
  const temSdr = useRecurso("SDR");
  const temIaDeCarros = useRecurso("VENDEDOR_IA");
  const [escolhendoVeiculo, setEscolhendoVeiculo] = useState(false);
  const [simulandoFinanciamento, setSimulandoFinanciamento] = useState(false);
  const { data: pedidos, mutate: mutatePedidos } = useSWR<Pedido[]>(
    temPedidos && !modoGrupo ? `/api/orders?conversationId=${conversationId}` : null,
    fetcher,
    { refreshInterval: 30_000 }
  );
  // Array.isArray e não `?? []`: se a rota devolver um objeto de erro (plano
  // mudou com a tela aberta, sessão expirou), `?? []` deixaria o objeto
  // passar e o .filter logo abaixo derrubaria o Inbox inteiro. Desligar um
  // módulo secundário não pode quebrar a tela principal do produto.
  const termoPedido = useTermoPedido();
  const pedidosAbertos = (Array.isArray(pedidos) ? pedidos : []).filter(
    (p) => p.status === "RASCUNHO" || p.status === "AGUARDANDO_FINANCEIRO"
  );

  const { data: agendamentos, mutate: mutateAgendamentos } = useSWR<AgendamentoItem[]>(
    `/api/scheduled-messages?conversationId=${conversationId}`,
    fetcher,
    { refreshInterval: 30_000 }
  );
  const { data: messagesData, mutate: mutateMessages } = useSWR<{
    mensagens: Message[];
    marcadores: MarcadorSetor[];
    historicoOculto: boolean;
  }>(`/api/conversations/${conversationId}/messages`, fetcher, { refreshInterval: MESSAGES_INTERVAL });
  const messages = messagesData?.mensagens;
  // Resultados em ordem de tela (antigas primeiro). A busca começa a valer com
  // 2 letras, para não acender a conversa inteira.
  const resultadosBusca = useMemo(() => {
    const termo = termoBusca.trim();
    if (!buscaAberta || termo.length < 2) return [] as string[];
    return (messages ?? [])
      .filter((m) => !m.isDeleted && casaComBusca([m.body, m.autorNome ?? "", m.sender?.name ?? "", m.mediaFileName ?? ""].join(" "), termo))
      .map((m) => m.id);
  }, [messages, termoBusca, buscaAberta]);
  const idsDaBusca = useMemo(() => new Set(resultadosBusca), [resultadosBusca]);
  const resultadoAtual = resultadosBusca.length > 0 ? resultadosBusca[Math.min(indiceBusca, resultadosBusca.length - 1)] : null;

  function abrirBusca() {
    setBuscaAberta(true);
    requestAnimationFrame(() => buscaInputRef.current?.select());
  }
  function fecharBusca() {
    setBuscaAberta(false);
    setTermoBusca("");
    setIndiceBusca(0);
  }
  function andarNaBusca(passo: 1 | -1) {
    if (resultadosBusca.length === 0) return;
    setIndiceBusca((i) => (Math.min(i, resultadosBusca.length - 1) + passo + resultadosBusca.length) % resultadosBusca.length);
  }
  // Ao digitar, começa pelo resultado mais RECENTE (é o que se procura quase sempre).
  useEffect(() => {
    setIndiceBusca(Math.max(resultadosBusca.length - 1, 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando o termo muda
  }, [termoBusca, buscaAberta]);
  // Leva a tela até o resultado atual.
  useEffect(() => {
    if (!resultadoAtual) return;
    rolarAte(messagesContainerRef.current, document.getElementById(`msg-${resultadoAtual}`));
  }, [resultadoAtual, indiceBusca]);
  // As imagens desta conversa, em ordem, pra navegar entre elas no
  // visualizador. Apagada fica de fora: o conteúdo já não existe mais.
  const imagensDaConversa = useMemo(
    () =>
      (messages ?? [])
        .filter((m) => m.mediaType === "IMAGE" && !m.isDeleted)
        .map((m) => ({
          id: m.id,
          body: m.body,
          createdAt: m.createdAt,
          // Em grupo, autorNome é quem mandou; no 1:1 de saída, quem atendeu.
          autor:
            m.direction === "OUTBOUND" ? (m.sender?.name ?? "Enviada pela empresa") : m.autorNome,
        })),
    [messages]
  );
  const marcadoresSetor = messagesData?.marcadores ?? [];
  // Parte da conversa pertence a outro setor e nem veio da API. Sem o aviso, o
  // atendimento pareceria começar do nada no meio do assunto.
  const historicoOculto = messagesData?.historicoOculto ?? false;
  const { data: users } = useSWR<TenantUser[]>("/api/users", fetcher);
  const { data: tagDefs } = useSWR<TagDef[]>("/api/tags", fetcher);
  // Lista de setores só quando a empresa usa Setores — mesmo recurso que
  // já esconde o item "Setores" do menu pra quem não tem no plano.
  const temSetores = useRecurso("SETORES");
  const { data: setores } = useSWR<SetorDef[]>(temSetores ? "/api/setores" : null, fetcher);

  // Ciclos de atendimento desta conversa. Rota própria e sem polling rápido:
  // isto só muda quando alguém fecha ou reabre, e não precisa viajar junto das
  // mensagens a cada poucos segundos.
  const { data: atendimentos } = useSWR<{ marcadores: MarcadorAtendimento[] }>(
    // Grupo não tem ciclo de atendimento, então não tem marcador a buscar.
    modoGrupo ? null : `/api/conversations/${conversationId}/atendimentos`,
    fetcher,
    { refreshInterval: 60_000 }
  );

  // Achatado em eventos com data, uma vez só, pra o loop de mensagens não
  // refazer conta a cada linha.
  const eventosAtendimento = useMemo(() => {
    const lista: EventoAtendimento[] = [];
    for (const m of atendimentos?.marcadores ?? []) {
      lista.push({
        chave: `ini-${m.numero}`,
        tipo: "inicio",
        numero: m.numero,
        quando: new Date(m.iniciadoEm).getTime(),
        iso: m.iniciadoEm,
        motivo: null,
        por: null,
        emAndamento: m.emAndamento,
      });
      if (m.encerradoEm) {
        lista.push({
          chave: `fim-${m.numero}`,
          tipo: "fim",
          numero: m.numero,
          quando: new Date(m.encerradoEm).getTime(),
          iso: m.encerradoEm,
          motivo: m.motivo,
          por: m.encerradoPor,
          emAndamento: false,
        });
      }
    }
    return lista.sort((a, b) => a.quando - b.quando);
  }, [atendimentos]);

  // Estado da conexão do número. Reusa o endpoint que a tela de Conectar
  // número já usa, com intervalo próprio: aqui é aviso de fundo, não alguém
  // parado esperando o QR aparecer.
  const { data: numeros } = useSWR<NumeroDaEmpresa[]>("/api/whatsapp/status", fetcher, {
    refreshInterval: SESSION_HEALTH_INTERVAL,
  });

  // A rota devolve TODOS os números da empresa (ver WhatsAppSession.setorId).
  // Havendo um conectado, não há o que avisar: a conversa sai por algum deles.
  // Nenhum conectado, o primeiro serve de amostra pro texto do aviso.
  //
  // Array.isArray e não só `?? null`: esta rota já devolveu um objeto só, e
  // quando virou lista o `.status` passou a ser undefined — o que caía no
  // ramo "desconectado" e BLOQUEAVA o envio no Inbox inteiro. Se um dia ela
  // mudar de forma de novo, que apareça como "sem aviso", não como "ninguém
  // consegue mandar mensagem".
  const sessao: SessaoWhatsApp = Array.isArray(numeros)
    ? (numeros.find((n) => n.status === "CONNECTED") ?? numeros[0] ?? null)
    : null;
  const aviso = avisoDaSessao(sessao);

  // Ao trocar de conversa, sempre volta a acompanhar o final (igual WhatsApp).
  useEffect(() => {
    isNearBottomRef.current = true;
  }, [conversationId]);

  // Resposta/edição/seleção em andamento não deve "vazar" pra outra conversa
  // que o atendente abra em seguida.
  useEffect(() => {
    setReplyTo(null);
    setEditingMessage(null);
    setSelectionMode(false);
    setSelectedMessageIds([]);
  }, [conversationId]);

  // Rola pro final quando as mensagens chegam (inclui a abertura inicial —
  // messages?.length vai de undefined pra N assim que o SWR resolve) e de
  // novo a cada mensagem nova via polling, mas só se o atendente já estava
  // perto do final (senão puxaria ele pra baixo no meio da leitura de um
  // histórico antigo). Imagem/áudio tem seu próprio gatilho em scrollToBottom
  // via onLoad, porque termina de carregar bem depois desse efeito rodar.
  function scrollToBottom(behavior: ScrollBehavior = "auto") {
    if (isNearBottomRef.current) {
      rolarParaOFim(messagesContainerRef.current, behavior === "smooth");
    }
  }

  useEffect(() => {
    scrollToBottom();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scrollToBottom não precisa disparar o efeito de novo
  }, [conversationId, messages?.length]);

  function handleMessagesScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 150;
  }

  async function patchConversation(body: Record<string, unknown>) {
    await fetch(`/api/conversations/${conversationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    mutateConversation();
    onChanged();
  }

  // O campo cresce com o texto, até um teto. useLayoutEffect e não useEffect:
  // medir depois de o navegador pintar faria o campo piscar do tamanho antigo
  // pro novo a cada letra. O teto existe porque um texto colado de 40 linhas
  // empurraria a conversa inteira pra fora da tela; passando dele o campo rola.
  useLayoutEffect(() => {
    const campo = draftInputRef.current;
    if (!campo) return;
    campo.style.height = "auto";
    campo.style.height = `${Math.min(campo.scrollHeight, 200)}px`;
  }, [draft]);

  // Aplica uma marca (negrito, itálico...) na seleção do campo e devolve a
  // seleção ajustada, pra a pessoa poder apertar de novo e desfazer.
  function formatarSelecao(marca: Marca) {
    const campo = draftInputRef.current;
    const inicio = campo?.selectionStart ?? draft.length;
    const fim = campo?.selectionEnd ?? draft.length;
    const edicao = aplicarMarca(draft, inicio, fim, marca);
    setDraft(edicao.texto);
    requestAnimationFrame(() => {
      campo?.focus();
      campo?.setSelectionRange(edicao.inicio, edicao.fim);
    });
  }

  // Lista e citação valem por linha, não pela seleção — ver aplicarLinhas.
  function formatarLinhas(tipo: TipoDeLinha) {
    const campo = draftInputRef.current;
    const inicio = campo?.selectionStart ?? draft.length;
    const fim = campo?.selectionEnd ?? draft.length;
    const edicao = aplicarLinhas(draft, inicio, fim, tipo);
    setDraft(edicao.texto);
    requestAnimationFrame(() => {
      campo?.focus();
      campo?.setSelectionRange(edicao.inicio, edicao.fim);
    });
  }

  // Arruma o texto colado de IA, e-mail ou planilha. Só a pedido: algumas
  // trocas seriam erradas num texto escrito de propósito, então a decisão é da
  // pessoa — e ela vê o resultado no campo antes de enviar.
  function organizarRascunho() {
    setDraft(organizarTexto(draft));
    requestAnimationFrame(() => draftInputRef.current?.focus());
  }

  // Enter envia, Shift+Enter quebra a linha — igual ao WhatsApp Web. No
  // celular é o contrário: o teclado virtual não tem Shift, e sem isso a
  // atendente de celular não teria como escrever em mais de uma linha.
  function aoTeclarNoCampo(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey) return;
    // Enter que confirma uma palavra do teclado japonês/chinês/coreano não é envio.
    if (e.nativeEvent.isComposing) return;
    if (typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches) return;

    e.preventDefault();
    e.currentTarget.form?.requestSubmit();
  }

  function insertEmoji(emoji: string) {
    const input = draftInputRef.current;
    const start = input?.selectionStart ?? draft.length;
    const end = input?.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + emoji + draft.slice(end);
    setDraft(next);
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  // Abre o rascunho da conversa, ou cria um se ainda não existe. A API
  // devolve o rascunho existente em vez de criar outro — sem isso, cada
  // clique deixaria um pedido vazio pra trás.
  async function abrirPedido() {
    const jaAberto = pedidosAbertos[0];
    if (jaAberto) {
      setPedidoAberto(jaAberto);
      return;
    }
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId }),
    });
    if (!res.ok) {
      alert("não deu pra abrir o pedido");
      return;
    }
    const lista = await mutatePedidos();
    const criado = (lista ?? []).find((p) => p.status === "RASCUNHO");
    if (criado) setPedidoAberto(criado);
  }

  // Coloca o texto no campo em vez de enviar direto: quase todo texto pronto
  // precisa de um ajuste antes de sair, e um clique que já dispara mensagem
  // pro cliente não tem desfazer.
  function usarTextoPronto(corpo: string) {
    setDraft(corpo);
    setShowTextos(false);
    requestAnimationFrame(() => {
      draftInputRef.current?.focus();
      const fim = corpo.length;
      draftInputRef.current?.setSelectionRange(fim, fim);
    });
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    // Trava só quando escrever nao adianta (LOGGED_OUT/PENDING_QR). Em queda
    // passageira o envio segue liberado, porque a fila entrega depois.
    if (aviso?.bloqueiaEnvio) return;
    const text = draft;
    setDraft("");

    if (editingMessage) {
      setEditingMessage(null);
      const res = await fetch(`/api/messages/${editingMessage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        alert(typeof body.error === "string" ? body.error : "não deu pra editar a mensagem");
      }
      mutateMessages();
      return;
    }

    setReplyTo(null);
    await fetch("/api/messages/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, text, quotedMessageId: replyTo?.id }),
    });
    mutateMessages();
  }

  function handleReply(message: Message) {
    setEditingMessage(null);
    setReplyTo(message);
    draftInputRef.current?.focus();
  }

  function handleEdit(message: Message) {
    setReplyTo(null);
    setEditingMessage(message);
    setDraft(message.body);
    draftInputRef.current?.focus();
  }

  async function handleDelete(message: Message) {
    if (!confirm("Apagar essa mensagem pra todos?")) return;
    if (editingMessage?.id === message.id) setEditingMessage(null);
    const res = await fetch(`/api/messages/${message.id}`, { method: "DELETE" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      alert(typeof body.error === "string" ? body.error : "não deu pra apagar a mensagem");
    }
    mutateMessages();
  }

  function handleForward(message: Message) {
    setForwardBatch([message]);
  }

  // Clicar no mesmo emoji que já é a nossa reação atual remove — igual ao
  // app oficial do WhatsApp (não dá pra "somar" duas reações da mesma pessoa).
  async function handleReact(message: Message, emoji: string) {
    setReactionBarFor(null);
    setFullReactionPickerFor(null);
    const mine = message.reactions.find((r) => r.fromMe);
    if (mine?.emoji === emoji) {
      await fetch(`/api/messages/${message.id}/react`, { method: "DELETE" });
    } else {
      await fetch(`/api/messages/${message.id}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
    }
    mutateMessages();
  }

  function toggleSelectionMode() {
    setSelectionMode((v) => !v);
    setSelectedMessageIds([]);
  }

  function toggleMessageSelected(id: string) {
    setSelectedMessageIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function openBatchForward() {
    // messages já vem em ordem cronológica (asc) — preserva essa ordem no
    // encaminhamento, independente da ordem em que foram marcadas.
    const batch = (messages ?? []).filter((m) => selectedMessageIds.includes(m.id));
    if (batch.length === 0) return;
    setForwardBatch(batch);
  }

  async function uploadAndSend(file: File, legenda?: string) {
    // A mesma trava do texto. Sem ela, anexo e áudio saíam por fora do
    // bloqueio e falhavam calados com o número desconectado — três áudios
    // gravados na Guttierres em 22/09 morreram exatamente assim.
    if (aviso?.bloqueiaEnvio) {
      alert("O número está desconectado do WhatsApp. Leia o QR Code em Conectar número antes de enviar.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("conversationId", conversationId);
      const uploadRes = await fetch("/api/messages/attachments", { method: "POST", body: form });
      if (!uploadRes.ok) {
        const body = await uploadRes.json().catch(() => ({}));
        alert(
          typeof body.error === "string"
            ? body.error
            : `não deu pra enviar o anexo (erro ${uploadRes.status} ao subir o arquivo)`
        );
        return;
      }
      const media = await uploadRes.json();
      const sendRes = await fetch("/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // durationSeconds vem calculado no upload (áudio já convertido) — é
        // isso que tira o player do "0:00/0:00" na nossa própria tela.
        // text é a legenda escolhida na prévia — sem ela, a foto chegava
        // sempre sem legenda nenhuma, mesmo quando a pessoa escrevia algo.
        body: JSON.stringify({ conversationId, media, text: legenda?.trim() || undefined }),
      });
      // Antes a resposta era ignorada: se a criação da mensagem falhasse, o
      // anexo sumia da tela sem nenhum aviso (relatado pelo Financeiro da
      // Guttierres com um PDF).
      if (!sendRes.ok) {
        const body = await sendRes.json().catch(() => ({}));
        alert(
          typeof body.error === "string"
            ? body.error
            : `não deu pra enviar o anexo (erro ${sendRes.status} ao criar a mensagem)`
        );
        return;
      }
      mutateMessages();
    } catch (err) {
      alert(`não deu pra enviar o anexo: ${err instanceof Error ? err.message : "falha de conexão"}`);
    } finally {
      setUploading(false);
    }
  }

  // Abre a prévia (imagem, ou nome do arquivo pros outros tipos) em vez de
  // mandar na hora — igual o WhatsApp deixa revisar e escrever a legenda
  // antes de confirmar. Usado tanto por colar quanto pelo 📎.
  function abrirPreviaDeAnexo(file: File) {
    if (aviso?.bloqueiaEnvio) {
      alert("O número está desconectado do WhatsApp. Leia o QR Code em Conectar número antes de enviar.");
      return;
    }
    setAnexoPendente({ file, url: URL.createObjectURL(file), ehImagem: file.type.startsWith("image/") });
    setLegendaAnexo("");
  }

  function fecharPreviaDeAnexo() {
    if (anexoPendente) URL.revokeObjectURL(anexoPendente.url);
    setAnexoPendente(null);
    setLegendaAnexo("");
  }

  async function confirmarEnvioDoAnexo() {
    if (!anexoPendente) return;
    const { file } = anexoPendente;
    fecharPreviaDeAnexo(); // já libera a tela — o envio segue em segundo plano, igual ao resto do composer
    await uploadAndSend(file, legendaAnexo);
  }

  // Print colado direto no campo de mensagem — sem isso a atendente tinha
  // que salvar a imagem num arquivo antes, só pra poder clicar em 📎 e achar
  // esse arquivo de novo. Ctrl+V já é o gesto natural de quem acabou de tirar
  // um print (Windows/Mac colam a imagem, não um caminho de arquivo).
  function handlePasteImage(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
    if (!item) return; // colar texto normal continua colando texto normal

    e.preventDefault();
    const file = item.getAsFile();
    if (!file) return;

    // Cole de área de transferência não vem com nome — sem isso o servidor
    // teria que adivinhar a extensão só pelo mimetype.
    const extensao = file.type.split("/")[1] || "png";
    abrirPreviaDeAnexo(new File([file], `print.${extensao}`, { type: file.type }));
  }

  async function startRecording() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    recordedChunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || "audio/webm" });
      // O nome segue o formato real: Safari e o Chrome recente gravam em MP4.
      const ext = blob.type.includes("ogg") ? "ogg" : blob.type.includes("mp4") ? "m4a" : "webm";
      const file = new File([blob], `audio.${ext}`, { type: blob.type });
      setAudioPendente({ file, url: URL.createObjectURL(blob) });
    };
    recorder.start();
    mediaRecorderRef.current = recorder;
    setRecording(true);
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }

  function descartarAudio() {
    if (audioPendente) URL.revokeObjectURL(audioPendente.url);
    setAudioPendente(null);
  }

  async function enviarAudio() {
    if (!audioPendente) return;
    const { file, url } = audioPendente;
    setAudioPendente(null);
    URL.revokeObjectURL(url);
    await uploadAndSend(file);
  }

  async function handleBlock(noWhatsApp: boolean) {
    if (!conversation) return;
    setPedindoBloqueio(false);

    const res = await fetch("/api/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        waJid: conversation.contact.waJid,
        reason: noWhatsApp ? "Bloqueado pelo inbox (e no WhatsApp)" : "Bloqueado pelo inbox",
        noWhatsApp,
      }),
    });

    const body = await res.json().catch(() => ({}));
    // O bloqueio na plataforma pode ter dado certo e o do WhatsApp não. Conta
    // o que faltou em vez de deixar a atendente achando que o cliente foi
    // bloqueado na conta quando não foi.
    if (body.avisoWhatsApp) {
      alert(`Bloqueado aqui na plataforma, mas não no WhatsApp: ${body.avisoWhatsApp}`);
    }
  }

  // Acontece quando a conversa foi atribuída a outra pessoa (ou desatribuída
  // de você) enquanto estava aberta — ela sai da sua visibilidade na hora e
  // o servidor passa a responder 404. Sem esse aviso, a tela quebrava tentando
  // ler os dados de uma conversa que o fetch nem trouxe.
  if (conversationError?.name === "SessaoExpirada") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm text-neutral-600">Sua sessão expirou. Entre de novo para continuar.</p>
        <a href="/login" className="text-sm text-accent hover:underline">
          Entrar de novo
        </a>
      </div>
    );
  }

  if (conversationError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm text-neutral-600">
          Essa conversa não está mais disponível pra você — provavelmente foi atribuída a outra pessoa.
        </p>
        <button onClick={onBack} className="text-sm text-accent hover:underline">
          ← Voltar pra lista
        </button>
      </div>
    );
  }

  if (!conversation) return <div className="p-6 text-sm text-neutral-400">Carregando...</div>;

  return (
    <div className="flex h-full">
      <div className="flex flex-col flex-1 min-w-0">
        <div className="border-b border-neutral-200 px-3 md:px-6 py-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-1">
              <button
                onClick={onBack}
                aria-label="Voltar para a lista"
                className="md:hidden -ml-1 p-1 text-neutral-500 hover:text-accent"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                // Grupo não tem ficha: CPF, funil e anotação são de pessoa.
                onClick={() => !modoGrupo && setShowContact((v) => !v)}
                className={`flex items-center gap-2.5 text-left ${modoGrupo ? "cursor-default" : "hover:opacity-70"}`}
              >
                <Avatar contact={conversation.contact} />
                <div>
                  <p className="text-sm font-semibold">{contactLabel(conversation.contact)}</p>
                  {modoGrupo ? (
                    <p className="text-xs text-neutral-400">
                      Grupo
                      {conversation.contact.grupoParticipantes
                        ? ` · ${conversation.contact.grupoParticipantes} participantes`
                        : ""}
                    </p>
                  ) : (
                    <p className="text-xs font-mono text-neutral-400 flex items-center gap-1.5 flex-wrap">
                      #{conversation.ticketNumber}
                      <PresencaDoContato conversationId={conversationId} />
                      <SeloPendencia pendencia={conversation.contact.pendencia} />
                    </p>
                  )}
                </div>
              </button>
            </div>
            {/* No celular as ações ficam recolhidas atrás deste botão. Nove
                botões e dois seletores quebravam em três linhas e tomavam mais
                de um terço da tela, deixando duas ou três mensagens à vista.
                No computador o botão some e a linha aparece inteira. */}
            <button
              type="button"
              onClick={() => setAcoesAbertas((v) => !v)}
              aria-expanded={acoesAbertas}
              className="md:hidden flex items-center gap-1 rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700"
            >
              Ações
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`transition-transform ${acoesAbertas ? "rotate-180" : ""}`}
                aria-hidden
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            <div
              className={`${acoesAbertas ? "flex" : "hidden"} md:flex w-full md:w-auto items-center gap-2 flex-wrap`}
            >
              {/* Status, responsável e ficha são do fluxo de atendimento; grupo não tem nenhum dos três. */}
              {!modoGrupo && (
              <>
              {TABS.filter((t) => t.key !== conversation.status).map((t) => (
                <button
                  key={t.key}
                  // Resolver passa pelo motivo; os outros status vão direto.
                  onClick={() =>
                    t.key === "RESOLVED" ? setPedindoMotivo(true) : patchConversation({ status: t.key })
                  }
                  className="text-xs rounded-md border border-neutral-300 px-2.5 py-1.5 hover:bg-neutral-50"
                >
                  {STATUS_ACTION_LABEL[t.key]}
                </button>
              ))}
              <select
                value={conversation.assignedTo?.id ?? ""}
                // Passar pra OUTRA pessoa pede o motivo, igual ao encaminhamento
                // por setor: quem recebe chega sem contexto do mesmo jeito, e
                // antes só o setor perguntava. Puxar pra si e tirar o
                // responsável vão direto — pedir motivo a quem assumiu a
                // conversa pra si é atrito sem ganho.
                onChange={(e) => {
                  const id = e.target.value || null;
                  if (!id || id === meuId) {
                    patchConversation({ assignedToId: id });
                    return;
                  }
                  setTransferindoPara({
                    tipo: "pessoa",
                    id,
                    nome: e.target.selectedOptions[0]?.text ?? "outro atendente",
                  });
                }}
                className="text-xs rounded-md border border-neutral-300 px-2 py-1.5"
              >
                <option value="">Atribuir a...</option>
                {users?.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              {temSetores && (
                <select
                  value={conversation.setor?.id ?? ""}
                  // Não encaminha na hora: pergunta o motivo antes. O seletor
                  // continua controlado pela conversa, então desistir do modal
                  // já devolve ele pro setor atual sozinho.
                  onChange={(e) =>
                    setTransferindoPara({
                      tipo: "setor",
                      id: e.target.value || null,
                      nome: e.target.selectedOptions[0]?.text ?? "fila geral",
                    })
                  }
                  className="text-xs rounded-md border border-neutral-300 px-2 py-1.5"
                  title="Encaminhar para outro setor"
                >
                  <option value="">Sem setor</option>
                  {(setores ?? [])
                    .filter((s) => s.ativo || s.id === conversation.setor?.id)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nome}
                      </option>
                    ))}
                </select>
              )}
              <button
                onClick={() => setShowContact((v) => !v)}
                className="text-xs rounded-md border border-neutral-300 px-2.5 py-1.5 hover:bg-neutral-50"
              >
                Ver contato
              </button>
              </>
              )}
              {modoGrupo && (
                <button
                  onClick={() => setVendoParticipantes(true)}
                  className="text-xs rounded-md border border-neutral-300 px-2.5 py-1.5 hover:bg-neutral-50"
                >
                  Participantes
                </button>
              )}
              <button
                onClick={() => (buscaAberta ? fecharBusca() : abrirBusca())}
                title="Pesquisar nesta conversa"
                aria-label="Pesquisar nesta conversa"
                className={`text-xs rounded-md border px-2.5 py-1.5 ${
                  buscaAberta ? "border-accent text-accent bg-accent/5" : "border-neutral-300 hover:bg-neutral-50"
                }`}
              >
                🔍
              </button>
              <button
                onClick={toggleSelectionMode}
                className={`text-xs rounded-md border px-2.5 py-1.5 ${
                  selectionMode ? "border-accent text-accent bg-accent/5" : "border-neutral-300 hover:bg-neutral-50"
                }`}
              >
                {selectionMode ? "Cancelar seleção" : "Selecionar"}
              </button>
              <button
                onClick={abrirPedido}
                title={`${termoPedido.singular} desta conversa`}
                hidden={!temPedidos || modoGrupo}
                className="text-xs rounded-md border border-neutral-300 px-2.5 py-1.5 hover:bg-neutral-50"
              >
                {termoPedido.singular}
                {pedidosAbertos.length > 0 && (
                  <span className="ml-1.5 rounded-full bg-accent text-white px-1.5 text-[10px]">
                    {pedidosAbertos.length}
                  </span>
                )}
              </button>
              {(temMateriais || temPedidos) && !modoGrupo && (
                <button
                  onClick={() => setEscolhendoMaterial(true)}
                  className="text-xs rounded-md border border-neutral-300 px-2.5 py-1.5 hover:bg-neutral-50"
                >
                  Material
                </button>
              )}
              {temVeiculos && !modoGrupo && (
                <button
                  onClick={() => setEscolhendoVeiculo(true)}
                  title="Enviar um carro do estoque"
                  className="text-xs rounded-md border border-neutral-300 px-2.5 py-1.5 hover:bg-neutral-50"
                >
                  Carro
                </button>
              )}
              {temVeiculos && !modoGrupo && (
                <button
                  onClick={() => setSimulandoFinanciamento(true)}
                  title="Simular o financiamento de um carro para o cliente"
                  className="text-xs rounded-md border border-neutral-300 px-2.5 py-1.5 hover:bg-neutral-50"
                >
                  Financiar
                </button>
              )}
              {/* Bloquear é de pessoa: num grupo travaria a fila de envio pra
                  todo mundo dele. Pra parar de acompanhar, Gerenciar grupos. */}
              {!modoGrupo && (
                <button
                  onClick={() => setPedindoBloqueio(true)}
                  className="text-xs text-red-600 hover:underline"
                >
                  Bloquear
                </button>
              )}
            </div>
          </div>
          {!modoGrupo && (
            <TagEditor tags={conversation.tags} tagDefs={tagDefs} onChange={(tags) => patchConversation({ tags })} />
          )}
        </div>
        {selectionMode && (
          <div className="flex items-center justify-between gap-2 border-b border-neutral-200 bg-accent/5 px-3 md:px-6 py-2 text-sm">
            <span className="text-neutral-700">
              {selectedMessageIds.length > 0 ? `${selectedMessageIds.length} selecionada(s)` : "Toque nas mensagens pra selecionar"}
            </span>
            <button
              onClick={openBatchForward}
              disabled={selectedMessageIds.length === 0}
              className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
            >
              Encaminhar
            </button>
          </div>
        )}
        {aviso && <AvisoDeConexao aviso={aviso} />}
        {temSdr && !modoGrupo && <AgenteDaConversa conversationId={conversationId} />}
        {temIaDeCarros && !modoGrupo && <AgenteDeCarros conversationId={conversationId} />}

        {buscaAberta && (
          <div className="flex items-center gap-2 px-3 md:px-6 py-2 border-b border-neutral-200 bg-surface">
            <input
              ref={buscaInputRef}
              autoFocus
              value={termoBusca}
              onChange={(e) => setTermoBusca(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") fecharBusca();
                else if (e.key === "Enter") {
                  e.preventDefault();
                  andarNaBusca(e.shiftKey ? 1 : -1);
                }
              }}
              placeholder="Pesquisar nesta conversa (nome, clínica, palavra...)"
              aria-label="Pesquisar nesta conversa"
              className="flex-1 min-w-0 rounded-md border border-neutral-300 bg-surface px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <span className="text-xs text-neutral-500 tabular-nums shrink-0 min-w-[5.5rem] text-right">
              {termoBusca.trim().length < 2
                ? ""
                : resultadosBusca.length === 0
                  ? "Nada encontrado"
                  : `${Math.min(indiceBusca, resultadosBusca.length - 1) + 1} de ${resultadosBusca.length}`}
            </span>
            <button
              onClick={() => andarNaBusca(-1)}
              disabled={resultadosBusca.length === 0}
              title="Resultado anterior (Enter)"
              className="rounded-md border border-neutral-300 px-2 py-1 text-sm disabled:opacity-40 hover:bg-neutral-50"
            >
              ↑
            </button>
            <button
              onClick={() => andarNaBusca(1)}
              disabled={resultadosBusca.length === 0}
              title="Próximo resultado (Shift+Enter)"
              className="rounded-md border border-neutral-300 px-2 py-1 text-sm disabled:opacity-40 hover:bg-neutral-50"
            >
              ↓
            </button>
            <button onClick={fecharBusca} title="Fechar a pesquisa (Esc)" aria-label="Fechar a pesquisa" className="text-neutral-400 hover:text-neutral-700 text-lg leading-none px-1">
              ×
            </button>
          </div>
        )}

        <div
          ref={messagesContainerRef}
          className="fundo-conversa flex-1 overflow-y-auto px-3 md:px-6 py-4 flex flex-col gap-2"
          onScroll={handleMessagesScroll}
        >
          {historicoOculto && (
            <p className="self-center mb-2 rounded-md bg-neutral-100 px-3 py-1.5 text-center text-[11px] text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
              Parte desta conversa foi atendida por outro setor e não aparece aqui.
            </p>
          )}
          {messages?.map((m, i) => {
            // Separador de data igual ao WhatsApp: so aparece quando a mensagem
            // cai num dia diferente da anterior. Sem ele, uma conversa antiga
            // vira uma sequencia de horarios soltos e nao da pra saber se
            // 17:14 e de ontem ou de tres semanas atras.
            const mudouDeDia = i === 0 || !mesmoDia(messages[i - 1].createdAt, m.createdAt);
            // Eventos de atendimento que caem entre a mensagem anterior e esta.
            // Por DATA, e nao por contagem de mensagens: um atendimento pode ser
            // encerrado sem nenhuma mensagem depois, e o marcador precisa
            // aparecer mesmo assim.
            const desde = i === 0 ? 0 : new Date(messages[i - 1].createdAt).getTime();
            const ate = new Date(m.createdAt).getTime();
            const eventosAqui = eventosAtendimento.filter((e) => e.quando > desde && e.quando <= ate);
            const editable = m.direction === "OUTBOUND" && !m.isDeleted && !m.mediaType && SENT_STATUSES.includes(m.status);
            const deletable = m.direction === "OUTBOUND" && !m.isDeleted;
            const telefoneAutor = telefoneDoAutor(m.autorJid, m.autorTelefone);
            const myReaction = m.reactions.find((r) => r.fromMe);
            const theirReaction = m.reactions.find((r) => !r.fromMe);
            const hasReaction = !m.isDeleted && (myReaction || theirReaction);
            return (
              <Fragment key={m.id}>
              {marcadoresSetor
                .filter((mk) => {
                  const t = new Date(mk.criadoEm).getTime();
                  return t > desde && t <= ate;
                })
                .map((mk) => (
                  <MarcaTransferenciaSetor key={mk.id} marcador={mk} />
                ))}
              {eventosAqui.map((e) => (
                <MarcaAtendimento key={e.chave} evento={e} />
              ))}
              {mudouDeDia && <SeparadorDeData iso={m.createdAt} />}
              <div
                className={`flex items-center gap-2 max-w-[88%] md:max-w-[70%] ${m.direction === "OUTBOUND" ? "self-end" : "self-start"} ${hasReaction ? "mb-2" : ""}`}
              >
                {selectionMode && !m.isDeleted && (
                  <input
                    type="checkbox"
                    checked={selectedMessageIds.includes(m.id)}
                    onChange={() => toggleMessageSelected(m.id)}
                    className="shrink-0"
                  />
                )}
                <div className="relative min-w-0">
                <div
                  id={`msg-${m.id}`}
                  className={`max-w-full md:max-w-md rounded-2xl px-3.5 py-2 text-sm shadow-sm transition-shadow duration-500 ${
                    m.direction === "OUTBOUND" ? "rounded-tr-md bg-accent text-white" : "rounded-tl-md bg-surface text-neutral-900"
                  } ${
                    destacada === m.id || resultadoAtual === m.id
                      ? "ring-4 ring-amber-400"
                      : idsDaBusca.has(m.id)
                        ? "ring-2 ring-amber-200"
                        : ""
                  }`}
                >
                {m.direction === "OUTBOUND" && m.sender && (
                  <p className="text-[10px] font-semibold text-white/75 mb-0.5">{m.sender.name}</p>
                )}
                {m.direction === "INBOUND" && m.autorNome && (
                  <p className="text-[11px] font-semibold text-accent mb-0.5">
                    {m.autorNome}
                    {/* Telefone de quem falou no grupo, quando dá pra saber — a
                        equipe precisa dele pra chamar a pessoa no privado sem
                        ter que procurar em outro lugar. Some quando o autor
                        veio como @lid (aí não existe telefone). */}
                    {telefoneAutor && <span className="font-normal text-neutral-500"> · {telefoneAutor}</span>}
                  </p>
                )}
                {m.isDeleted ? (
                  <p className={`italic ${m.direction === "OUTBOUND" ? "text-white/60" : "text-neutral-400"}`}>
                    🚫 Mensagem apagada
                  </p>
                ) : (
                  <>
                    {m.isForwarded && (
                      <p className={`text-[10px] italic flex items-center gap-1 mb-0.5 ${m.direction === "OUTBOUND" ? "text-white/60" : "text-neutral-400"}`}>
                        ↪ Encaminhada
                      </p>
                    )}
                    {m.quotedMessage && (
                      <button
                        type="button"
                        onClick={() => irParaMensagem(m.quotedMessage!.id)}
                        title="Ir para a mensagem original"
                        className={`block w-full text-left mb-1.5 rounded border-l-2 pl-2 py-1 cursor-pointer hover:brightness-95 ${
                          m.direction === "OUTBOUND" ? "border-white/50 bg-surface/10 hover:bg-surface/20" : "border-accent/50 bg-black/5 hover:bg-black/10"
                        }`}
                      >
                        <p className={`text-xs font-medium ${m.direction === "OUTBOUND" ? "text-white/90" : "text-accent"}`}>
                          {quotedLabel(m.quotedMessage, conversation.contact)}
                        </p>
                        <p className={`text-xs truncate ${m.direction === "OUTBOUND" ? "text-white/70" : "text-neutral-500"}`}>
                          {quotedSnippet(m.quotedMessage)}
                        </p>
                      </button>
                    )}
                    {m.mediaType && (
                      <MessageMedia
                        message={m}
                        onLoad={() => scrollToBottom()}
                        onAmpliar={() => setImagemAberta(m.id)}
                      />
                    )}
                    {m.contatoVcard ? (
                      <CartaoDeContato vcard={m.contatoVcard} escuro={m.direction === "OUTBOUND"} />
                    ) : (
                      m.body && (
                        <p className="whitespace-pre-wrap break-words">
                          <TextoWhatsApp texto={m.body} />
                        </p>
                      )
                    )}
                    {m.isEdited && m.bodyOriginal && originaisAbertas.has(m.id) && (
                      <p
                        className={`mt-1 whitespace-pre-wrap text-xs border-l-2 pl-2 ${
                          m.direction === "OUTBOUND" ? "border-white/50 text-white/80" : "border-neutral-300 text-neutral-500"
                        }`}
                      >
                        <span className="font-medium">Original:</span> {m.bodyOriginal}
                      </p>
                    )}
                  </>
                )}
                <div
                  className={`flex items-center justify-between gap-2 mt-1 text-[10px] ${
                    m.direction === "OUTBOUND" ? "text-white/75" : "text-neutral-400"
                  }`}
                >
                  {!m.isDeleted && !selectionMode ? (
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => handleReply(m)} title="Responder" className="opacity-70 hover:opacity-100">
                        ↩
                      </button>
                      <button
                        onClick={() => setReactionBarFor(reactionBarFor === m.id ? null : m.id)}
                        title="Reagir"
                        className="opacity-70 hover:opacity-100"
                      >
                        😊
                      </button>
                      <button onClick={() => handleForward(m)} title="Encaminhar" className="opacity-70 hover:opacity-100">
                        ↪
                      </button>
                      {editable && (
                        <button onClick={() => handleEdit(m)} title="Editar" className="opacity-70 hover:opacity-100">
                          ✎
                        </button>
                      )}
                      {deletable && (
                        <button onClick={() => handleDelete(m)} title="Apagar" className="opacity-70 hover:opacity-100">
                          🗑
                        </button>
                      )}
                    </div>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-1 shrink-0">
                    {m.isEdited && !m.isDeleted && (
                      // Como no WhatsApp: clicar em "editado" mostra o texto
                      // original (pedido da Hemoderi, 13/10).
                      m.bodyOriginal ? (
                        <button
                          type="button"
                          onClick={() =>
                            setOriginaisAbertas((atual) => {
                              const novo = new Set(atual);
                              if (novo.has(m.id)) novo.delete(m.id);
                              else novo.add(m.id);
                              return novo;
                            })
                          }
                          title="Ver a versão original"
                          className="italic underline decoration-dotted hover:opacity-100"
                        >
                          editado
                        </button>
                      ) : (
                        <span className="italic">editado</span>
                      )
                    )}
                    {m.status === "PENDING" ? (
                      // Com o número desconectado, "enviando..." sem fim faria
                      // a atendente achar que já foi.
                      <span>{aviso?.bloqueiaEnvio ? "aguardando conexão" : "enviando..."}</span>
                    ) : m.status === "FAILED" ? (
                      <span className={m.direction === "OUTBOUND" ? "text-red-100" : "text-red-500"}>falhou</span>
                    ) : (
                      <>
                        <span>{formatTime(m.createdAt)}</span>
                        {m.direction === "OUTBOUND" && (
                          <MessageTicks
                            status={m.status}
                            createdAt={m.createdAt}
                            viaPlatform={Boolean(m.sender)}
                            retryRequestedAt={m.retryRequestedAt}
                            retryServedAt={m.retryServedAt}
                          />
                        )}
                      </>
                    )}
                  </div>
                </div>
                {hasReaction && (
                  <div
                    className={`absolute -bottom-2.5 flex items-center gap-0.5 ${
                      m.direction === "OUTBOUND" ? "right-1" : "left-1"
                    }`}
                  >
                    {theirReaction && (
                      <span className="rounded-full border border-neutral-200 bg-surface shadow-sm text-xs leading-none px-1 py-0.5">
                        {theirReaction.emoji}
                      </span>
                    )}
                    {myReaction && (
                      <span className="rounded-full border border-neutral-200 bg-surface shadow-sm text-xs leading-none px-1 py-0.5">
                        {myReaction.emoji}
                      </span>
                    )}
                  </div>
                )}
                {reactionBarFor === m.id && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setReactionBarFor(null)} />
                    <div
                      className={`absolute bottom-full mb-1 z-20 flex items-center gap-1 rounded-full bg-neutral-900 px-2 py-1.5 shadow-lg ${
                        m.direction === "OUTBOUND" ? "right-0" : "left-0"
                      }`}
                    >
                      {QUICK_REACTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          onClick={() => handleReact(m, emoji)}
                          className="px-0.5 text-lg leading-none transition-transform hover:scale-125"
                        >
                          {emoji}
                        </button>
                      ))}
                      <button
                        onClick={() => {
                          setReactionBarFor(null);
                          setFullReactionPickerFor(m.id);
                        }}
                        title="Mais emojis"
                        className="px-1 text-lg leading-none text-white/70 hover:text-white"
                      >
                        +
                      </button>
                    </div>
                  </>
                )}
                {fullReactionPickerFor === m.id && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setFullReactionPickerFor(null)} />
                    <div className={`absolute bottom-full mb-1 z-20 ${m.direction === "OUTBOUND" ? "right-0" : "left-0"}`}>
                      <EmojiPickerReact
                        onEmojiClick={(data) => handleReact(m, data.emoji)}
                        emojiStyle={EmojiStyle.NATIVE}
                        searchPlaceHolder="Pesquisar"
                        previewConfig={{ showPreview: false }}
                        width={320}
                        height={380}
                        lazyLoadEmojis
                      />
                    </div>
                  </>
                )}
                </div>
                </div>
              </div>
              </Fragment>
            );
          })}

          {/* O que sobrou depois da última mensagem. Encerrar sem responder é
              comum ("cliente desistiu", "resolvido por telefone"), e nesses
              casos o marcador de fim vem DEPOIS de tudo — sem isto ele
              simplesmente não apareceria. Também cobre a conversa sem nenhuma
              mensagem ainda. */}
          {eventosAtendimento
            .filter(
              (e) =>
                e.quando >
                (messages && messages.length > 0
                  ? new Date(messages[messages.length - 1].createdAt).getTime()
                  : 0)
            )
            .map((e) => (
              <MarcaAtendimento key={e.chave} evento={e} />
            ))}

          {/* Encaminhamento recém-feito, antes de qualquer mensagem nova — é
              justamente o caso de quem ACABOU de receber a conversa: se o
              marcador só aparecesse entre mensagens, o setor que recebeu abriria
              um atendimento em branco, sem saber sequer que veio transferido. */}
          {marcadoresSetor
            .filter(
              (mk) =>
                new Date(mk.criadoEm).getTime() >
                (messages && messages.length > 0
                  ? new Date(messages[messages.length - 1].createdAt).getTime()
                  : 0)
            )
            .map((mk) => (
              <MarcaTransferenciaSetor key={mk.id} marcador={mk} />
            ))}

          <div ref={messagesEndRef} />
        </div>
        <div className="border-t border-neutral-200">
          {(replyTo || editingMessage) && (
            <div className="bg-neutral-50 border-b border-neutral-200 px-3 md:px-6 py-2 flex items-center gap-2">
              <div className="flex-1 min-w-0 border-l-2 border-accent pl-2">
                <p className="text-xs font-medium text-accent truncate">
                  {editingMessage ? "Editando mensagem" : `Respondendo a ${quotedLabel(
                    {
                      id: replyTo!.id,
                      body: replyTo!.body,
                      direction: replyTo!.direction,
                      mediaType: replyTo!.mediaType,
                      isDeleted: replyTo!.isDeleted,
                      sender: replyTo!.sender,
                      autorNome: replyTo!.autorNome,
                    },
                    conversation.contact
                  )}`}
                </p>
                <p className="text-xs text-neutral-500 truncate">
                  {editingMessage
                    ? editingMessage.body
                    : quotedSnippet({
                        id: replyTo!.id,
                        body: replyTo!.body,
                        direction: replyTo!.direction,
                        mediaType: replyTo!.mediaType,
                        isDeleted: replyTo!.isDeleted,
                        sender: replyTo!.sender,
                      })}
                </p>
              </div>
              <button
                onClick={() => {
                  setReplyTo(null);
                  setEditingMessage(null);
                  setDraft("");
                }}
                aria-label="Cancelar"
                className="text-neutral-400 hover:text-neutral-700 text-lg leading-none shrink-0"
              >
                ×
              </button>
            </div>
          )}
          {/* Fica logo acima do campo de mensagem, e não numa aba escondida:
              agendamento que ninguém vê é agendamento que sai sem ninguém
              lembrar — e o segurado, pior, não sai e ninguém sabe por quê. */}
          {agendamentos && agendamentos.length > 0 && (
            <div className="border-t border-neutral-200 px-3 md:px-4 py-2 flex flex-col gap-1.5">
              {agendamentos.map((a) => (
                <AgendamentoLinha key={a.id} item={a} onMudou={mutateAgendamentos} />
              ))}
            </div>
          )}
          {/* Barra de formatação. Só aparece com texto no campo: vazia, seria
              ruído em cima de quem só quer responder "ok". Os botões usam
              onMouseDown com preventDefault pra NÃO tirar o foco do campo — um
              onClick comum desmarcaria o texto antes de a marca ser aplicada. */}
          {draft.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 px-2.5 md:px-4 pt-2 text-xs">
              {(
                [
                  { marca: "*", rotulo: "B", titulo: "Negrito (*texto*)", classe: "font-bold" },
                  { marca: "_", rotulo: "I", titulo: "Itálico (_texto_)", classe: "italic" },
                  { marca: "~", rotulo: "S", titulo: "Tachado (~texto~)", classe: "line-through" },
                  { marca: "```", rotulo: "</>", titulo: "Código (```texto```)", classe: "font-mono" },
                ] as const
              ).map((b) => (
                <button
                  key={b.marca}
                  type="button"
                  title={b.titulo}
                  aria-label={b.titulo}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    formatarSelecao(b.marca);
                  }}
                  className={`h-7 min-w-7 rounded border border-neutral-300 px-1.5 text-neutral-700 hover:bg-neutral-100 ${b.classe}`}
                >
                  {b.rotulo}
                </button>
              ))}

              <span className="mx-0.5 h-5 w-px bg-neutral-300" aria-hidden />

              {/* Lista e citação, como no WhatsApp Web. Saem como `1. `, `- ` e
                  `> ` no começo da linha, que é o que o WhatsApp reconhece. */}
              {(
                [
                  { tipo: "numerada", rotulo: "1.", titulo: "Lista numerada (1. item)" },
                  { tipo: "marcadores", rotulo: "•", titulo: "Lista com marcadores (- item)" },
                  { tipo: "citacao", rotulo: "❝", titulo: "Citação (> texto)" },
                ] as const
              ).map((b) => (
                <button
                  key={b.tipo}
                  type="button"
                  title={b.titulo}
                  aria-label={b.titulo}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    formatarLinhas(b.tipo);
                  }}
                  className="h-7 min-w-7 rounded border border-neutral-300 px-1.5 text-neutral-700 hover:bg-neutral-100"
                >
                  {b.rotulo}
                </button>
              ))}

              {/* Só quando há o que arrumar: \n escrito, Markdown ou marcador
                  de lista de outra origem. Num texto limpo o botão sumiria no
                  meio da barra sem fazer nada. */}
              {precisaOrganizar(draft) && (
                <button
                  type="button"
                  title="Arruma quebras de linha, negrito e listas de textos copiados de outro lugar"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    organizarRascunho();
                  }}
                  className="ml-1 h-7 rounded border border-accent/40 bg-accent/5 px-2 text-accent hover:bg-accent/10"
                >
                  Organizar texto colado
                </button>
              )}
            </div>
          )}
          {/* No celular a caixa de texto ganha uma linha só pra ela e os ícones
              descem pra outra (flex-wrap + order-first no textarea). Cinco
              ícones, a caixa e o Enviar numa linha só deixavam ~100px pro
              texto — o placeholder aparecia cortado e escrever era
              incômodo. No computador continua tudo na mesma linha. */}
          {audioPendente && (
            <div className="mx-2.5 md:mx-4 mt-2 flex flex-wrap items-center gap-2 rounded-md border border-neutral-200 bg-neutral-50 p-2">
              <audio controls src={audioPendente.url} className="h-9 flex-1 min-w-[200px]" />
              <button type="button" onClick={descartarAudio} className="rounded-md px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">
                Descartar
              </button>
              <button
                type="button"
                onClick={enviarAudio}
                disabled={uploading || aviso?.bloqueiaEnvio}
                className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                Enviar áudio
              </button>
            </div>
          )}
          <form
            onSubmit={handleSend}
            className="relative p-2.5 md:p-4 flex flex-wrap md:flex-nowrap gap-1.5 md:gap-2 items-end"
          >
            {showEmoji && (
              <EmojiPicker onPick={insertEmoji} onClose={() => setShowEmoji(false)} />
            )}
            {showTextos && (
              <SavedTextPicker
                contact={conversation.contact}
                onPick={usarTextoPronto}
                onClose={() => setShowTextos(false)}
              />
            )}
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) abrirPreviaDeAnexo(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => setShowEmoji((v) => !v)}
              disabled={uploading || recording}
              title="Emoji"
              className="text-lg text-neutral-500 hover:text-accent disabled:opacity-40 px-1"
            >
              😊
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || recording || !!editingMessage || aviso?.bloqueiaEnvio}
              title="Anexar imagem, áudio ou arquivo"
              className="text-lg text-neutral-500 hover:text-accent disabled:opacity-40 px-1"
            >
              📎
            </button>
            <button
              type="button"
              onClick={() => setShowTextos((v) => !v)}
              disabled={uploading || recording}
              title="Textos prontos"
              className="text-lg text-neutral-500 hover:text-accent disabled:opacity-40 px-1"
            >
              ⚡
            </button>
            <button
              type="button"
              onClick={() => setEnviandoContato(true)}
              disabled={uploading || recording || !!editingMessage || aviso?.bloqueiaEnvio}
              title="Enviar contato"
              className="text-lg text-neutral-500 hover:text-accent disabled:opacity-40 px-1"
            >
              👤
            </button>
            <button
              type="button"
              onClick={() => setAgendando(true)}
              disabled={uploading || recording || !!editingMessage}
              title="Agendar esta mensagem"
              className="text-lg text-neutral-500 hover:text-accent disabled:opacity-40 px-1"
            >
              🕐
            </button>
            <button
              type="button"
              onClick={recording ? stopRecording : startRecording}
              disabled={uploading || !!editingMessage || aviso?.bloqueiaEnvio || !!audioPendente}
              title={recording ? "Parar gravação (você ouve antes de enviar)" : "Gravar áudio"}
              className={`text-lg px-1 disabled:opacity-40 ${recording ? "text-red-600" : "text-neutral-500 hover:text-accent"}`}
            >
              {recording ? "⏹" : "🎤"}
            </button>
            {/* textarea, e não input: input de linha única descarta toda quebra
                de linha colada, e um texto de vários parágrafos chegava no
                cliente como um bloco só, sem formatação nenhuma. */}
            <textarea
              ref={draftInputRef}
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={aoTeclarNoCampo}
              onPaste={handlePasteImage}
              placeholder={
                aviso?.bloqueiaEnvio
                  ? "Número desconectado — leia o QR code em Conectar número"
                  : uploading
                    ? "Enviando anexo..."
                    : recording
                      ? `Gravando áudio... ${tempoGravando} — clique em ⏹ para parar`
                      : "Escreva uma mensagem..."
              }
              disabled={uploading || recording || aviso?.bloqueiaEnvio}
              className="order-first md:order-none flex-[1_1_100%] md:flex-1 min-w-0 resize-none self-end rounded-md border border-neutral-300 px-3 py-2 text-base md:text-sm leading-snug focus:outline-none focus:ring-2 focus:ring-accent disabled:bg-neutral-100"
            />
            <button
              type="submit"
              disabled={uploading || recording}
              className="ml-auto md:ml-0 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {editingMessage ? "Salvar" : "Enviar"}
            </button>
          </form>
        </div>
      </div>
      {pedidoAberto && (
        <OrderPanel
          pedido={pedidoAberto}
          ehFinanceiro={ehFinanceiro}
          onFechar={() => {
            setPedidoAberto(null);
            mutatePedidos();
          }}
          onMudou={mutatePedidos}
        />
      )}
      {imagemAberta && (
        <VisualizadorDeImagens
          imagens={imagensDaConversa}
          abertaId={imagemAberta}
          onTrocar={setImagemAberta}
          onFechar={() => setImagemAberta(null)}
        />
      )}
      {anexoPendente && (
        <PreviaDeAnexo
          anexo={anexoPendente}
          legenda={legendaAnexo}
          onLegendaChange={setLegendaAnexo}
          enviando={uploading}
          onCancelar={fecharPreviaDeAnexo}
          onEnviar={confirmarEnvioDoAnexo}
        />
      )}
      {agendando && (
        <AgendarMensagem
          textoInicial={draft}
          conversationId={conversationId}
          onFechar={() => setAgendando(false)}
          onAgendado={() => {
            setAgendando(false);
            setDraft("");
            mutateAgendamentos();
          }}
        />
      )}
      {pedindoBloqueio && (
        <ConfirmarBloqueio
          nome={contactLabel(conversation.contact)}
          onFechar={() => setPedindoBloqueio(false)}
          onConfirmar={handleBlock}
        />
      )}
      {pedindoMotivo && (
        <MotivoFechamento
          onFechar={() => setPedindoMotivo(false)}
          onConfirmar={(motivo) => {
            setPedindoMotivo(false);
            // Sem motivo, o campo NÃO vai no corpo: a validação exige pelo
            // menos 1 caractere, então mandar "" faria o "Fechar sem motivo"
            // devolver 400 e a conversa simplesmente não fechar.
            patchConversation(motivo ? { status: "RESOLVED", closeReason: motivo } : { status: "RESOLVED" });
          }}
        />
      )}
      {enviandoContato && (
        <EnviarContato
          onFechar={() => setEnviandoContato(false)}
          onEscolher={async (nome, telefone) => {
            const res = await fetch("/api/messages/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ conversationId, contato: { nome, telefone } }),
            });
            if (!res.ok) {
              const b = await res.json().catch(() => ({}));
              alert(typeof b.error === "string" ? b.error : "não deu pra enviar o contato");
              return;
            }
            setEnviandoContato(false);
            mutateMessages();
          }}
        />
      )}
      {escolhendoVeiculo && (
        <EscolherVeiculo
          conversationId={conversationId}
          onFechar={() => setEscolhendoVeiculo(false)}
          onEnviado={() => mutateMessages()}
          onUsarTexto={(texto) => {
            setDraft((atual) => (atual.trim() ? `${atual}\n\n${texto}` : texto));
            setEscolhendoVeiculo(false);
          }}
        />
      )}
      {simulandoFinanciamento && (
        <SimuladorDeFinanciamento
          onFechar={() => setSimulandoFinanciamento(false)}
          onUsarTexto={(texto) => {
            setDraft((atual) => (atual.trim() ? `${atual}\n\n${texto}` : texto));
            setSimulandoFinanciamento(false);
          }}
        />
      )}
      {escolhendoMaterial && (
        <EscolherMaterial
          conversationId={conversationId}
          onFechar={() => setEscolhendoMaterial(false)}
          onEnviado={() => mutateMessages()}
          // Descrição vai pro campo de digitação, não direto pro cliente: é
          // texto de referência, e o atendente quase sempre ajusta antes.
          onUsarDescricao={(texto) => {
            setDraft((atual) => (atual.trim() ? `${atual}\n\n${texto}` : texto));
            setEscolhendoMaterial(false);
          }}
        />
      )}
      {vendoParticipantes && (
        <ParticipantesDoGrupo
          grupoId={conversation.contact.id}
          onFechar={() => setVendoParticipantes(false)}
          // Atualizar os membros muda o telefone mostrado em cada mensagem,
          // então a conversa recarrega junto.
          onAtualizado={() => mutateMessages()}
        />
      )}
      {transferindoPara && (
        <MotivoTransferencia
          destino={transferindoPara.nome}
          tipo={transferindoPara.tipo}
          onFechar={() => setTransferindoPara(null)}
          onConfirmar={async (motivo) => {
            const destino = transferindoPara;
            setTransferindoPara(null);
            await patchConversation(
              destino.tipo === "setor"
                ? { setorId: destino.id, motivoTransferencia: motivo }
                : { assignedToId: destino.id, motivoTransferencia: motivo }
            );
            // As mensagens mudam junto: o marcador novo vem da mesma rota, e
            // quem encaminhou pode perder a vista do trecho que era do setor
            // dele.
            mutateMessages();
          }}
        />
      )}
      {showContact && (
        <>
          <div
            className="fixed inset-0 bg-black/40 z-30 md:hidden"
            onClick={() => setShowContact(false)}
            aria-hidden
          />
          <ContactPanel
            contact={conversation.contact}
            onClose={() => setShowContact(false)}
            onSaved={() => {
              mutateConversation();
              onChanged();
            }}
          />
        </>
      )}
      {forwardBatch && (
        <ForwardModal
          messages={forwardBatch}
          onClose={() => setForwardBatch(null)}
          onForwarded={() => {
            setForwardBatch(null);
            setSelectionMode(false);
            setSelectedMessageIds([]);
            onChanged();
          }}
        />
      )}
    </div>
  );
}

type ForwardTarget = {
  id: string;
  ticketNumber: number;
  contact: ContactRef;
};

function ForwardModal({
  messages,
  onClose,
  onForwarded,
}: {
  messages: Message[];
  onClose: () => void;
  onForwarded: () => void;
}) {
  const { data: targets } = useSWR<ForwardTarget[]>("/api/conversations/forward-targets", fetcher);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Legenda do arquivo encaminhado: só com UMA mensagem de imagem, vídeo ou
  // documento. Já vem com a legenda original; quem encaminha pode trocar ou
  // apagar (a Believe digitava a legenda numa mensagem separada, 18/11).
  const aceitaLegenda = messages.length === 1 && !!messages[0].mediaType && messages[0].mediaType !== "AUDIO";
  const [legenda, setLegenda] = useState(messages[0]?.body ?? "");

  const filtered = (targets ?? []).filter((t) =>
    contactLabel(t.contact).toLowerCase().includes(search.trim().toLowerCase())
  );

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  // Manda cada mensagem em sequência (não em paralelo) pra chegar na
  // conversa de destino na mesma ordem cronológica em que foram selecionadas.
  async function handleForward() {
    if (selected.length === 0) return;
    setSending(true);
    setError(null);
    for (const message of messages) {
      const res = await fetch(`/api/messages/${message.id}/forward`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationIds: selected, ...(aceitaLegenda ? { legenda } : {}) }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setSending(false);
        setError(typeof body.error === "string" ? body.error : "não deu pra encaminhar");
        return;
      }
    }
    setSending(false);
    onForwarded();
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-surface rounded-lg w-full max-w-sm shadow-lg flex flex-col max-h-[80vh]">
        <div className="p-4 border-b border-neutral-200">
          <h2 className="text-base font-semibold mb-1">Encaminhar mensagem</h2>
          <p className="text-xs text-neutral-500 truncate">
            {messages.length > 1
              ? `${messages.length} mensagens selecionadas`
              : messages[0].mediaType
                ? messages[0].mediaType === "IMAGE"
                  ? "📷 Imagem"
                  : messages[0].mediaType === "AUDIO"
                    ? "🎤 Áudio"
                    : messages[0].mediaType === "VIDEO"
                      ? "🎥 Vídeo"
                      : "📄 Documento"
                : messages[0].body}
          </p>
        </div>
        <div className="p-3 border-b border-neutral-200">
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar contato..."
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 && (
            <p className="text-sm text-neutral-400 px-4 py-6">Nenhum contato encontrado.</p>
          )}
          {filtered.map((t) => (
            <label key={t.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-neutral-50 cursor-pointer">
              <input
                type="checkbox"
                checked={selected.includes(t.id)}
                onChange={() => toggle(t.id)}
                className="shrink-0"
              />
              <Avatar contact={t.contact} size={32} />
              <div className="min-w-0 flex-1">
                <p className="text-sm truncate">{contactLabel(t.contact)}</p>
                <p className="text-[10px] font-mono text-neutral-400">#{t.ticketNumber}</p>
              </div>
            </label>
          ))}
        </div>
        {aceitaLegenda && (
          <div className="px-4 pt-3">
            <label className="block text-xs font-medium text-neutral-600 mb-1" htmlFor="legenda-encaminhar">
              Legenda (opcional)
            </label>
            <textarea
              id="legenda-encaminhar"
              value={legenda}
              onChange={(e) => setLegenda(e.target.value)}
              maxLength={1024}
              rows={2}
              placeholder="Escreva a legenda que vai junto do arquivo"
              className="w-full resize-none rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
        )}
        {error && <p className="text-sm text-red-600 px-4 pt-2">{error}</p>}
        <div className="flex justify-end gap-2 p-4 border-t border-neutral-200">
          <button onClick={onClose} className="px-3 py-2 text-sm text-neutral-500 hover:text-neutral-800">
            Cancelar
          </button>
          <button
            onClick={handleForward}
            disabled={selected.length === 0 || sending}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {sending ? "Encaminhando..." : `Encaminhar${selected.length > 0 ? ` (${selected.length})` : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmojiPicker({ onPick, onClose }: { onPick: (emoji: string) => void; onClose: () => void }) {
  return (
    <>
      <div className="fixed inset-0 z-10" onClick={onClose} />
      <div className="absolute bottom-full left-4 mb-2 z-20">
        <EmojiPickerReact
          onEmojiClick={(data) => onPick(data.emoji)}
          emojiStyle={EmojiStyle.NATIVE}
          searchPlaceHolder="Pesquisar"
          previewConfig={{ showPreview: false }}
          width={320}
          height={380}
          lazyLoadEmojis
        />
      </div>
    </>
  );
}

function MessageMedia({
  message,
  onLoad,
  onAmpliar,
}: {
  message: Message;
  onLoad?: () => void;
  /** Abre a imagem no visualizador da conversa. Só vale pra IMAGE. */
  onAmpliar?: () => void;
}) {
  const src = `/api/messages/${message.id}/media`;

  if (message.mediaType === "AUDIO") {
    return (
      <audio controls preload="none" src={src} className="max-w-full mb-1" style={{ height: 36 }}>
        Seu navegador não suporta áudio.
      </audio>
    );
  }

  // Figurinha: pequena e sem ampliar, como no WhatsApp. O worker grava a
  // figurinha como imagem com este nome de arquivo (ver extractInboundContent).
  if (message.mediaType === "IMAGE" && message.mediaFileName === "figurinha.webp") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- vem via redirect assinado do R2
      <img src={src} alt="figurinha" className="mb-1" style={{ width: 128, height: 128, objectFit: "contain" }} onLoad={onLoad} />
    );
  }

  if (message.mediaType === "IMAGE") {
    return (
      // Botão e não só um onClick na img: dá foco pelo teclado e é lido como
      // "ampliar" por leitor de tela, em vez de uma figura clicável muda.
      <button
        type="button"
        onClick={onAmpliar}
        className="block mb-1 cursor-zoom-in"
        aria-label="Ampliar imagem"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- vem via redirect assinado do R2, sem domínio fixo */}
        <img src={src} alt={message.body || "imagem"} className="max-w-full rounded-md" onLoad={onLoad} />
      </button>
    );
  }

  if (message.mediaType === "VIDEO") {
    return (
      <video controls preload="metadata" src={src} className="max-w-full rounded-md mb-1" style={{ maxHeight: 320 }} onLoadedData={onLoad}>
        Seu navegador não suporta vídeo.
      </video>
    );
  }

  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 rounded-md border border-current/20 px-2.5 py-2 mb-1 text-sm hover:opacity-80"
    >
      📄 {message.mediaFileName ?? "arquivo"}
    </a>
  );
}

type SavedTextItem = {
  id: string;
  categoria: string;
  titulo: string;
  corpo: string;
  atalho: string | null;
  isActive: boolean;
};

/**
 * Troca {nome} pelo primeiro nome do cliente.
 *
 * Só o primeiro nome: "Oi, Maria" soa como gente, "Oi, Maria Aparecida da
 * Silva" soa como mala direta.
 *
 * Sem nome salvo, tirar só o marcador deixa a pontuação órfã — "Oi, {nome}!"
 * vira "Oi, !". Boa parte da base é contato sem nome, então esse é o caso
 * comum, não a exceção: depois de remover, junta espaço duplicado, vírgula
 * solta no começo da linha e espaço antes de pontuação.
 */
function aplicarVariaveis(corpo: string, contact: { name?: string | null }) {
  const primeiro = contact.name?.trim().split(/\s+/)[0];
  if (primeiro) return corpo.replace(/\{nome\}/gi, primeiro);

  return corpo
    .replace(/\{nome\}/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/(^|\n)[ \t]*,[ \t]*/g, "$1")
    .replace(/[ \t]+([,!?.:;])/g, "$1")
    .replace(/,([!?.])/g, "$1")
    .trim();
}

export function SavedTextPicker({
  contact = { name: null },
  onPick,
  onClose,
}: {
  /** Sem contato (Chat da equipe), o {nome} sai do texto. */
  contact?: { name?: string | null };
  onPick: (corpo: string) => void;
  onClose: () => void;
}) {
  const { data: textos } = useSWR<SavedTextItem[]>("/api/saved-texts", fetcher);
  const [busca, setBusca] = useState("");

  const q = busca.trim().toLowerCase();
  // Texto desativado nao aparece aqui. A listagem devolve todos de proposito
  // — a tela de Textos prontos precisa mostrar os desativados pra dar pra
  // reativar — mas quem esta atendendo so pode escolher os que valem.
  // Mesmo criterio do seletor de etiquetas.
  const filtrados = (textos ?? []).filter(
    (t) =>
      t.isActive &&
      (!q ||
      t.titulo.toLowerCase().includes(q) ||
      t.corpo.toLowerCase().includes(q) ||
      t.categoria.toLowerCase().includes(q) ||
      (t.atalho ?? "").includes(q))
  );

  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} aria-hidden />
      <div className="absolute bottom-full left-2 md:left-4 mb-2 z-40 w-[min(24rem,calc(100vw-2rem))] rounded-lg border border-neutral-200 bg-surface shadow-lg">
        <div className="p-2 border-b border-neutral-200">
          <input
            autoFocus
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar texto pronto..."
            className="w-full rounded-md border border-neutral-300 bg-surface px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>

        <div className="max-h-72 overflow-y-auto">
          {!textos && <p className="px-3 py-4 text-sm text-neutral-500">Carregando...</p>}
          {textos?.length === 0 && (
            <p className="px-3 py-4 text-sm text-neutral-500">
              Nenhum texto cadastrado. O responsável cadastra em Textos prontos, no menu.
            </p>
          )}
          {textos && textos.length > 0 && filtrados.length === 0 && (
            <p className="px-3 py-4 text-sm text-neutral-500">Nada encontrado.</p>
          )}

          {filtrados.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onPick(aplicarVariaveis(t.corpo, contact))}
              className="w-full text-left px-3 py-2 hover:bg-neutral-100 border-b border-neutral-200 last:border-0"
            >
              <p className="text-sm font-medium text-neutral-800 flex items-center gap-2">
                <span className="truncate">{t.titulo}</span>
                <span className="text-[10px] uppercase tracking-wide text-neutral-400 shrink-0">{t.categoria}</span>
              </p>
              <p className="text-xs text-neutral-500 line-clamp-2 mt-0.5">{aplicarVariaveis(t.corpo, contact)}</p>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

function MessageTicks({
  status,
  createdAt,
  viaPlatform,
  retryRequestedAt,
  retryServedAt,
}: {
  status: MessageStatus;
  createdAt: string;
  viaPlatform: boolean;
  retryRequestedAt: string | null;
  retryServedAt: string | null;
}) {
  // Vem ANTES do status de propósito. O aparelho do cliente pediu reenvio
  // porque não conseguiu decifrar — e mesmo assim a mensagem pode constar
  // ENTREGUE ou até LIDA, porque o recibo é do envelope, não do conteúdo.
  // Se olhássemos o status primeiro, o ✓✓ azul esconderia justamente o caso
  // que a atendente precisa ver.
  if (retryRequestedAt) {
    if (!retryServedAt) {
      return (
        <span
          className="text-red-100 font-medium"
          title="O aparelho do cliente pediu esta mensagem de novo e não conseguimos reenviar (normalmente mídia). Ele está vendo 'Aguardando mensagem'. Reenvie."
        >
          não chegou — reenvie
        </span>
      );
    }
    return (
      <span
        className="text-white/70"
        title="O aparelho do cliente não conseguiu abrir esta mensagem de primeira e o sistema reenviou sozinho. Nada a fazer."
      >
        reenviada
      </span>
    );
  }
  if (status === "SENT") {
    // Só pra mensagem que saiu daqui: a atendente não tem como reenviar o que
    // foi mandado direto do celular, então avisar sobre essas seria ruído.
    const semConfirmacao =
      viaPlatform && Date.now() - new Date(createdAt).getTime() > DELIVERY_WARN_AFTER_MS;

    if (semConfirmacao) {
      return (
        <span
          className="text-amber-100 font-medium"
          title="O WhatsApp ainda não confirmou a entrega desta mensagem. Se o cliente disser que não recebeu, reenvie."
        >
          sem confirmação
        </span>
      );
    }
    return <span aria-label="Enviada">✓</span>;
  }
  if (status === "DELIVERED") return <span aria-label="Entregue">✓✓</span>;
  if (status === "READ") return <span className="text-sky-300" aria-label="Lida">✓✓</span>;
  return null;
}

type AgendamentoItem = {
  id: string;
  body: string;
  scheduledFor: string;
  status: "PENDING" | "HELD";
  createdBy: { name: string } | null;
};

function formatarQuando(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function AgendamentoLinha({ item, onMudou }: { item: AgendamentoItem; onMudou: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  const segurado = item.status === "HELD";

  async function agir(acao: "liberar" | "cancelar") {
    setOcupado(true);
    const res = await fetch(`/api/scheduled-messages/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ acao }),
    });
    setOcupado(false);
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      alert(typeof b.error === "string" ? b.error : "não deu pra concluir");
      return;
    }
    onMudou();
  }

  return (
    <div
      className={`rounded-md border px-3 py-2 text-xs flex items-start justify-between gap-3 ${
        segurado ? "border-amber-300 bg-amber-100" : "border-neutral-200 bg-neutral-50"
      }`}
    >
      <div className="min-w-0">
        <p className={`font-medium ${segurado ? "text-amber-900" : "text-neutral-700"}`}>
          {segurado ? "Segurada — o cliente escreveu antes da hora" : `Agendada para ${formatarQuando(item.scheduledFor)}`}
          {item.createdBy && <span className="font-normal"> · por {item.createdBy.name}</span>}
        </p>
        <p className={`truncate mt-0.5 ${segurado ? "text-amber-900/80" : "text-neutral-500"}`}>{item.body}</p>
      </div>
      <div className="flex gap-2 shrink-0">
        {segurado && (
          <button
            onClick={() => agir("liberar")}
            disabled={ocupado}
            className="text-accent hover:underline disabled:opacity-40"
          >
            Enviar agora
          </button>
        )}
        <button
          onClick={() => agir("cancelar")}
          disabled={ocupado}
          className="text-red-600 hover:underline disabled:opacity-40"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

function AgendarMensagem({
  textoInicial,
  conversationId,
  onFechar,
  onAgendado,
}: {
  textoInicial: string;
  conversationId: string;
  onFechar: () => void;
  onAgendado: () => void;
}) {
  const [texto, setTexto] = useState(textoInicial);
  const [quando, setQuando] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Atalhos pros casos que a Believe descreveu no treinamento: pós-venda em
  // dias, retomada em semana. Digitar data completa pra "daqui a 7 dias" é
  // atrito à toa.
  function daquiA(dias: number, hora: number) {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    d.setHours(hora, 0, 0, 0);
    // datetime-local espera hora LOCAL sem fuso; toISOString devolveria UTC
    // e a data apareceria deslocada no campo.
    const p = (n: number) => String(n).padStart(2, "0");
    setQuando(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!texto.trim() || !quando) return;

    setSalvando(true);
    const res = await fetch("/api/scheduled-messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationId,
        body: texto.trim(),
        // new Date(local) interpreta no fuso do navegador e toISOString
        // converte pra UTC — que é como o servidor guarda.
        scheduledFor: new Date(quando).toISOString(),
      }),
    });
    setSalvando(false);

    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      setErro(typeof b.error === "string" ? b.error : "não deu pra agendar");
      return;
    }
    onAgendado();
  }

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4" onClick={onFechar}>
      <form
        onSubmit={salvar}
        onClick={(e) => e.stopPropagation()}
        className="bg-surface rounded-lg border border-neutral-200 p-5 w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <h2 className="text-base font-semibold mb-1">Agendar mensagem</h2>
        <p className="text-xs text-neutral-500 mb-4">
          Sai automaticamente na hora marcada, com o seu nome. Se o cliente escrever antes, o envio para e você
          decide.
        </p>

        {erro && (
          <p className="mb-3 rounded-md border border-red-300 bg-red-50 text-red-700 px-3 py-2 text-sm">{erro}</p>
        )}

        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          required
          rows={4}
          placeholder="O que enviar"
          className="w-full rounded-md border border-neutral-300 bg-surface px-3 py-2 text-sm resize-y mb-3"
        />

        <div className="flex flex-wrap gap-1.5 mb-3">
          <button type="button" onClick={() => daquiA(1, 9)} className="text-xs rounded-full border border-neutral-300 px-2.5 py-1 hover:bg-neutral-100">
            Amanhã 9h
          </button>
          <button type="button" onClick={() => daquiA(3, 9)} className="text-xs rounded-full border border-neutral-300 px-2.5 py-1 hover:bg-neutral-100">
            Em 3 dias
          </button>
          <button type="button" onClick={() => daquiA(7, 9)} className="text-xs rounded-full border border-neutral-300 px-2.5 py-1 hover:bg-neutral-100">
            Em 7 dias
          </button>
          <button type="button" onClick={() => daquiA(30, 9)} className="text-xs rounded-full border border-neutral-300 px-2.5 py-1 hover:bg-neutral-100">
            Em 30 dias
          </button>
        </div>

        <label className="block text-sm mb-4">
          <span className="text-neutral-700">Quando</span>
          <input
            type="datetime-local"
            value={quando}
            onChange={(e) => setQuando(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-neutral-300 bg-surface px-3 py-2"
          />
        </label>

        <div className="flex justify-end gap-2 text-sm">
          <button type="button" onClick={onFechar} className="px-3 py-2 text-neutral-600">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={salvando || !texto.trim() || !quando}
            className="rounded-md bg-accent text-white px-4 py-2 font-medium disabled:opacity-40"
          >
            {salvando ? "Agendando..." : "Agendar"}
          </button>
        </div>
      </form>
    </div>
  );
}

/**
 * Prévia do anexo antes de enviar — imagem grande, campo de legenda e só
 * então o botão de mandar. Sem isto, colar um print ou escolher um arquivo
 * saía direto pro cliente, sem chance de conferir ou escrever nada junto —
 * o WhatsApp de verdade sempre para nessa tela antes de enviar.
 */
function PreviaDeAnexo({
  anexo,
  legenda,
  onLegendaChange,
  enviando,
  onCancelar,
  onEnviar,
}: {
  anexo: { file: File; url: string; ehImagem: boolean };
  legenda: string;
  onLegendaChange: (v: string) => void;
  enviando: boolean;
  onCancelar: () => void;
  onEnviar: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-surface rounded-lg w-full max-w-md shadow-lg flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200">
          <h2 className="text-sm font-semibold">Enviar anexo</h2>
          <button onClick={onCancelar} className="text-neutral-400 hover:text-neutral-700 text-lg leading-none">
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto flex items-center justify-center bg-neutral-50 p-4">
          {anexo.ehImagem ? (
            // eslint-disable-next-line @next/next/no-img-element -- prévia local, vem de um blob: URL
            <img src={anexo.url} alt="Prévia" className="max-h-[50vh] max-w-full rounded-md object-contain" />
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-neutral-500">
              <span className="text-4xl">📎</span>
              <span className="text-sm text-center break-all px-4">{anexo.file.name}</span>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onEnviar();
          }}
          className="flex items-center gap-2 p-3 border-t border-neutral-200"
        >
          <input
            autoFocus
            value={legenda}
            onChange={(e) => onLegendaChange(e.target.value)}
            placeholder="Adicionar legenda..."
            className="flex-1 rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <button
            type="submit"
            disabled={enviando}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {enviando ? "Enviando..." : "Enviar"}
          </button>
        </form>
      </div>
    </div>
  );
}

function ConfirmarBloqueio({
  nome,
  onFechar,
  onConfirmar,
}: {
  nome: string;
  onFechar: () => void;
  onConfirmar: (noWhatsApp: boolean) => void;
}) {
  // Começa desmarcado sempre. Bloquear na conta é irreversível do ponto de
  // vista do cliente enquanto durar, e não pode acontecer por inércia de
  // quem só queria tirar a conversa da caixa.
  const [noWhatsApp, setNoWhatsApp] = useState(false);

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4" onClick={onFechar}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface rounded-lg border border-neutral-200 p-5 w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <h2 className="text-base font-semibold mb-1">Bloquear {nome}?</h2>
        <p className="text-sm text-neutral-600 mb-4">
          A conversa some da caixa de entrada e as mensagens dela param de aparecer aqui. Dá pra desfazer em
          Bloqueios, e o cliente não percebe nada.
        </p>

        <label className="flex gap-2.5 items-start rounded-md border border-neutral-300 p-3 mb-4 cursor-pointer">
          <input
            type="checkbox"
            checked={noWhatsApp}
            onChange={(e) => setNoWhatsApp(e.target.checked)}
            className="mt-0.5"
          />
          <span className="text-sm">
            <span className="font-medium">Bloquear também no WhatsApp</span>
            <span className="block text-xs text-neutral-500 mt-0.5">
              Aí sim ela para de conseguir falar com o número da empresa por completo, e o bloqueio aparece no
              celular de quem estiver com o aparelho.
            </span>
          </span>
        </label>

        <div className="flex justify-end gap-2 text-sm">
          <button onClick={onFechar} className="px-3 py-2 text-neutral-600">
            Cancelar
          </button>
          <button
            onClick={() => onConfirmar(noWhatsApp)}
            className="rounded-md bg-red-600 text-white px-4 py-2 font-medium hover:opacity-90"
          >
            Bloquear
          </button>
        </div>
      </div>
    </div>
  );
}

function MotivoFechamento({
  onFechar,
  onConfirmar,
}: {
  onFechar: () => void;
  onConfirmar: (motivo: string) => void;
}) {
  const [escolha, setEscolha] = useState<string>("");
  const [outro, setOutro] = useState("");

  const motivoFinal = escolha === MOTIVO_OUTRO ? outro.trim() : escolha;

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4" onClick={onFechar}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface rounded-lg border border-neutral-200 p-5 w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <h2 className="text-base font-semibold mb-1">Como terminou este atendimento?</h2>
        <p className="text-xs text-neutral-500 mb-4">Aparece no funil e ajuda a entender onde as vendas param.</p>

        <div className="flex flex-col gap-1.5 mb-4">
          {MOTIVOS_FECHAMENTO.map((m) => (
            <button
              key={m}
              onClick={() => setEscolha(m)}
              className={`text-left text-sm rounded-md border px-3 py-2 ${
                escolha === m
                  ? "border-accent bg-accent/10 text-accent font-medium"
                  : "border-neutral-300 hover:bg-neutral-100"
              }`}
            >
              {m}
            </button>
          ))}
          <button
            onClick={() => setEscolha(MOTIVO_OUTRO)}
            className={`text-left text-sm rounded-md border px-3 py-2 ${
              escolha === MOTIVO_OUTRO
                ? "border-accent bg-accent/10 text-accent font-medium"
                : "border-neutral-300 hover:bg-neutral-100"
            }`}
          >
            Outro motivo
          </button>
        </div>

        {escolha === MOTIVO_OUTRO && (
          <input
            autoFocus
            value={outro}
            onChange={(e) => setOutro(e.target.value)}
            maxLength={60}
            placeholder="Escreva o motivo"
            className="w-full mb-4 rounded-md border border-neutral-300 bg-surface px-3 py-2 text-sm"
          />
        )}

        <div className="flex justify-between items-center gap-3 text-sm">
          {/* Fechar sem motivo continua possível: obrigar a classificar faria
              a atendente escolher qualquer coisa só pra se livrar da tela, e
              aí o dado do funil viraria ruído em vez de informação. */}
          <button onClick={() => onConfirmar("")} className="text-neutral-500 hover:text-neutral-700">
            Fechar sem motivo
          </button>
          <div className="flex gap-2">
            <button onClick={onFechar} className="px-3 py-2 text-neutral-600">
              Cancelar
            </button>
            <button
              onClick={() => onConfirmar(motivoFinal)}
              disabled={!motivoFinal}
              className="rounded-md bg-accent text-white px-4 py-2 font-medium disabled:opacity-40"
            >
              Resolver
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ContactPanel({
  contact,
  onClose,
  onSaved,
}: {
  contact: ContactRef & { stageId: string | null; notes?: string | null };
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(contact.name ?? "");
  const [notes, setNotes] = useState(contact.notes ?? "");
  // A mesma ficha completa da página Contatos (CPF, e-mail, endereço, pedidos).
  const [fichaAberta, setFichaAberta] = useState(false);

  const [erroSalvar, setErroSalvar] = useState<string | null>(null);

  async function save(body: Record<string, unknown>) {
    setErroSalvar(null);
    const r = await salvarContato(contact.id, body);
    if (!r.ok) setErroSalvar(`${r.erro} O que você digitou não foi gravado.`);
    onSaved();
  }

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-72 md:static md:z-auto shrink-0 border-l border-neutral-200 bg-surface p-4 flex flex-col gap-4 overflow-y-auto">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Contato</h2>
        <button onClick={onClose} className="text-neutral-400 hover:text-neutral-700" aria-label="Fechar">
          ×
        </button>
      </div>
      <div className="flex justify-center">
        <Avatar contact={contact} size={72} />
      </div>
      <div>
        <label className="block text-xs font-medium text-neutral-700 mb-1">Nome</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() !== (contact.name ?? "") && save({ name: name.trim() || null })}
          placeholder={formatPhoneDisplay(contact)}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
        />
      </div>
      {erroSalvar && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-800 border border-red-200">
          {erroSalvar}
        </p>
      )}
      <div>
        <label className="block text-xs font-medium text-neutral-700 mb-1">Telefone</label>
        <p className="text-sm text-neutral-600">{formatPhoneDisplay(contact)}</p>
      </div>
      <button
        onClick={() => setFichaAberta(true)}
        className="text-xs rounded-md border border-accent text-accent px-2.5 py-1.5 hover:bg-accent/5"
      >
        Ver ficha completa
      </button>
      {fichaAberta && (
        <ContactCard
          contactId={contact.id}
          onFechar={() => {
            setFichaAberta(false);
            onSaved();
          }}
        />
      )}
      {/* Tarefas na própria conversa (Believe, 23/10): o próximo passo nasce aqui. */}
      <EtapasPorFunil contactId={contact.id} onSalvo={onSaved} compacto comTarefas />
      <div>
        <label className="block text-xs font-medium text-neutral-700 mb-1">Anotações</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          // Salva ao sair do campo, não a cada tecla: anotação é texto
          // corrido e uma requisição por letra não serve a ninguém.
          onBlur={() => notes.trim() !== (contact.notes ?? "") && save({ notes: notes.trim() || null })}
          rows={5}
          placeholder="O que vale lembrar deste cliente na próxima conversa"
          className="w-full rounded-md border border-neutral-300 bg-surface px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-accent"
        />
        <p className="mt-1 text-[11px] text-neutral-500">
          Fica no contato, não na conversa — continua aqui no próximo atendimento.
        </p>
      </div>
    </div>
  );
}

function TagEditor({
  tags,
  tagDefs,
  onChange,
}: {
  tags: string[];
  tagDefs: TagDef[] | undefined;
  onChange: (tags: string[]) => void;
}) {
  function addTag(name: string) {
    if (!name || tags.includes(name)) return;
    onChange([...tags, name]);
  }

  function removeTag(tag: string) {
    onChange(tags.filter((t) => t !== tag));
  }

  // Só etiquetas ativas e ainda não aplicadas aparecem pra escolher — igual
  // JetSales, quem cria/gerencia a lista é a página Etiquetas, não digitando
  // aqui. Uma tag já aplicada que não bate com nenhuma cadastrada (texto
  // livre de antes desse cadastro existir) continua aparecendo normal, só
  // com a cor neutra de fallback.
  const options = (tagDefs ?? []).filter((t) => t.isActive && !tags.includes(t.name));

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {tags.map((tag) => {
        const color = tagColor(tagDefs, tag);
        return (
          <span
            key={tag}
            className="text-[11px] rounded-full pl-2 pr-1 py-0.5 flex items-center gap-1"
            style={{ backgroundColor: color, color: readableTextColor(color) }}
          >
            {tag}
            <button onClick={() => removeTag(tag)} className="hover:opacity-70" aria-label={`Remover ${tag}`}>
              ×
            </button>
          </span>
        );
      })}
      {options.length > 0 && (
        <select
          value=""
          onChange={(e) => addTag(e.target.value)}
          className="text-[11px] rounded-full border border-neutral-300 bg-surface px-2 py-0.5 text-neutral-500 focus:outline-none focus:ring-1 focus:ring-accent"
        >
          <option value="" disabled>
            + etiqueta
          </option>
          {options.map((t) => (
            <option key={t.id} value={t.name}>
              {t.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

/**
 * Duas mensagens caíram no mesmo dia do calendário?
 *
 * Compara ano/mês/dia no fuso de quem está olhando, e não a diferença em
 * horas: 23h50 e 00h10 estão a 20 minutos uma da outra e são dias
 * diferentes; 00h10 e 23h50 do MESMO dia estão a quase 24h e são o mesmo.
 */
function mesmoDia(isoA: string, isoB: string) {
  const a = new Date(isoA);
  const b = new Date(isoB);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Marca o ponto em que a conversa foi encaminhada pra outro setor, com o
 * motivo que quem encaminhou escreveu.
 *
 * Aparece pra todo mundo, isole a empresa o histórico ou não: saber que a
 * conversa mudou de mão é contexto de quem atende. Na empresa que isola (ver
 * historico-setor.ts), o trecho do setor anterior fica de fato fora da
 * resposta da API — não só escondido na tela —, e este motivo é tudo o que o
 * setor novo recebe sobre o que já foi conversado.
 */
function MarcaTransferenciaSetor({ marcador }: { marcador: MarcadorSetor }) {
  const hora = new Date(marcador.criadoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  // Passada a uma PESSOA é uma frase diferente de encaminhada a um SETOR: no
  // setor vira fila (qualquer um pega), na pessoa alguém ficou responsável.
  // Dizer "encaminhada para o Fiscal" quando foi pro Gabriel esconde quem está
  // com o cliente agora.
  const texto = marcador.paraPessoaNome
    ? `→ Passada para ${marcador.paraPessoaNome}`
    : marcador.deSetorNome
      ? `→ Encaminhada do ${marcador.deSetorNome} para ${marcador.paraSetorNome ?? "fila geral"}`
      : `→ Encaminhada para ${marcador.paraSetorNome ?? "fila geral"}`;

  return (
    <div className="self-center my-3 w-full max-w-md">
      <div className="flex items-center gap-2">
        <span className="h-px min-w-[16px] flex-1 bg-neutral-200 dark:bg-neutral-700" />
        <span className="rounded-md px-2.5 py-1 text-[11px] font-medium bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-300">
          {texto} · {hora}
        </span>
        <span className="h-px min-w-[16px] flex-1 bg-neutral-200 dark:bg-neutral-700" />
      </div>
      {/* O motivo é o que substitui o histórico pra quem recebeu: sem ele o
          cliente teria que contar tudo de novo. Por isso vem em destaque, e
          não escondido num title. */}
      <p className="mt-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-snug text-amber-900 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-200">
        <span className="font-medium">Motivo:</span> {marcador.motivo}
        {marcador.porNome && <span className="text-amber-700 dark:text-amber-300/70"> — {marcador.porNome}</span>}
      </p>
    </div>
  );
}

/**
 * Pergunta do que se trata antes de passar a conversa pra outro setor.
 *
 * Obrigatório porque o setor que recebe não enxerga o histórico do anterior
 * (ver Tenant.isolarHistoricoPorSetor): sem uma linha explicando o assunto, a
 * conversa chega muda e quem paga é o cliente, repetindo tudo.
 */
type ProdutoComMaterial = {
  id: string;
  name: string;
  categoria: string | null;
  descricao: string | null;
  priceCents: number;
  fotoKey: string | null;
  materiais: {
    id: string;
    titulo: string;
    mediaType: "IMAGE" | "DOCUMENT" | "VIDEO";
    fileName: string;
    duracaoSegundos: number | null;
  }[];
};

const ICONE_MIDIA: Record<ProdutoComMaterial["materiais"][number]["mediaType"], string> = {
  DOCUMENT: "📄",
  IMAGE: "🖼️",
  VIDEO: "🎬",
};

/**
 * "Enviar material": termo de consentimento, ficha de anamnese, protocolo ou
 * vídeo de um serviço, direto da biblioteca pro cliente — pedido da Hemoderi,
 * que hoje procura esses arquivos no celular a cada atendimento.
 *
 * Um clique manda o arquivo; a descrição vai pro campo de digitação, pra o
 * atendente revisar antes.
 */
function EscolherMaterial({
  conversationId,
  onFechar,
  onEnviado,
  onUsarDescricao,
}: {
  conversationId: string;
  onFechar: () => void;
  onEnviado: () => void;
  onUsarDescricao: (texto: string) => void;
}) {
  const { data: produtos } = useSWR<ProdutoComMaterial[]>("/api/materiais", fetcher);
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<string | null>(null);
  const [enviandoId, setEnviandoId] = useState<string | null>(null);
  const [enviados, setEnviados] = useState<Set<string>>(new Set());
  const [erro, setErro] = useState<string | null>(null);

  const termo = busca.trim().toLowerCase();
  const lista = (produtos ?? []).filter(
    (p) => !termo || p.name.toLowerCase().includes(termo) || (p.categoria ?? "").toLowerCase().includes(termo)
  );

  // A foto do produto usa o id "foto:<produto>" no controle de enviados.
  async function enviar(materialId: string) {
    setErro(null);
    setEnviandoId(materialId);
    const res = await fetch(`/api/conversations/${conversationId}/materiais`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        materialId.startsWith("foto:") ? { fotoDoProduto: materialId.slice(5) } : { materialId }
      ),
    });
    setEnviandoId(null);
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      setErro(typeof b.error === "string" ? b.error : "não deu pra enviar");
      return;
    }
    // Marca como enviado e deixa o modal aberto: é comum mandar termo e ficha
    // juntos, e fechar a cada envio obrigaria a procurar o produto de novo.
    setEnviados((s) => new Set(s).add(materialId));
    onEnviado();
  }

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4" onClick={onFechar}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface rounded-lg border border-neutral-200 w-full max-w-md max-h-[85vh] flex flex-col"
      >
        <header className="p-4 border-b border-neutral-200">
          <h2 className="font-semibold mb-2">Enviar material</h2>
          <input
            autoFocus
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar serviço ou produto"
            className="w-full rounded-md border border-neutral-300 bg-surface px-3 py-1.5 text-sm"
          />
        </header>

        {erro && <p className="px-4 pt-3 text-xs text-red-600">{erro}</p>}

        <ul className="overflow-y-auto divide-y divide-neutral-100">
          {produtos && produtos.length === 0 && (
            <li className="p-6 text-sm text-neutral-500 text-center">
              Nenhum material cadastrado ainda. Os responsáveis adicionam em Produtos → Materiais.
            </li>
          )}
          {lista.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => setAberto(aberto === p.id ? null : p.id)}
                className="w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-neutral-50"
              >
                <span className="flex items-center gap-2 min-w-0">
                  {p.fotoKey && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/products/${p.id}/foto?v=${encodeURIComponent(p.fotoKey)}`}
                      alt=""
                      className="h-8 w-8 shrink-0 rounded object-cover border border-neutral-200"
                    />
                  )}
                  <span className="text-sm font-medium truncate">{p.name}</span>
                </span>
                <span className="text-xs text-neutral-400 shrink-0">
                  {p.materiais.length > 0
                    ? `${p.materiais.length} arquivo(s)`
                    : p.fotoKey
                      ? "foto"
                      : "só descrição"}
                </span>
              </button>
              {aberto === p.id && (
                <div className="px-4 pb-3 flex flex-col gap-1.5">
                  {p.fotoKey && (
                    <div className="flex items-center justify-between gap-2 rounded-md border border-neutral-200 px-2.5 py-2">
                      <span className="text-xs truncate">🖼️ Foto do produto (vai com nome e preço)</span>
                      <button
                        onClick={() => enviar(`foto:${p.id}`)}
                        disabled={enviandoId === `foto:${p.id}`}
                        className={`shrink-0 text-xs ${
                          enviados.has(`foto:${p.id}`) ? "text-neutral-400" : "text-accent hover:underline"
                        } disabled:opacity-50`}
                      >
                        {enviandoId === `foto:${p.id}` ? "Enviando..." : enviados.has(`foto:${p.id}`) ? "Enviado ✓" : "Enviar"}
                      </button>
                    </div>
                  )}
                  {p.descricao && (
                    <button
                      onClick={() => onUsarDescricao(p.descricao!)}
                      className="text-left text-xs rounded-md border border-neutral-200 px-2.5 py-2 hover:border-accent"
                    >
                      <span className="font-medium text-accent">Usar descrição</span>
                      <span className="block text-neutral-500 line-clamp-2 mt-0.5">{p.descricao}</span>
                    </button>
                  )}
                  {p.materiais.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-neutral-200 px-2.5 py-2"
                    >
                      <span className="text-xs truncate">
                        {ICONE_MIDIA[m.mediaType]} {m.titulo}
                        {m.duracaoSegundos != null && <span className="text-neutral-400"> · {m.duracaoSegundos}s</span>}
                      </span>
                      <button
                        onClick={() => enviar(m.id)}
                        disabled={enviandoId === m.id}
                        className={`shrink-0 text-xs ${
                          enviados.has(m.id) ? "text-neutral-400" : "text-accent hover:underline"
                        } disabled:opacity-50`}
                      >
                        {enviandoId === m.id ? "Enviando..." : enviados.has(m.id) ? "Enviado ✓" : "Enviar"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>

        <footer className="p-3 border-t border-neutral-200 flex justify-end">
          <button onClick={onFechar} className="rounded-md border border-neutral-300 px-4 py-1.5 text-sm">
            Fechar
          </button>
        </footer>
      </div>
    </div>
  );
}

type Participante = { jid: string; telefone: string | null; admin: boolean; nome: string | null };

/**
 * Membros de um grupo, com telefone — pedido da Hemoderi pra chamar o
 * profissional no privado a partir do grupo.
 *
 * A lista é a foto da última atualização, guardada no banco; "Atualizar"
 * pede de novo ao WhatsApp. Não consulta sozinho ao abrir de propósito:
 * abrir vários grupos em sequência viraria uma varredura contra o WhatsApp.
 */
function ParticipantesDoGrupo({
  grupoId,
  onFechar,
  onAtualizado,
}: {
  grupoId: string;
  onFechar: () => void;
  onAtualizado: () => void;
}) {
  const { data, mutate } = useSWR<{ participantes: Participante[]; atualizadoEm: string | null }>(
    `/api/grupos/${grupoId}/participantes`,
    fetcher
  );
  const [atualizando, setAtualizando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  async function atualizar() {
    setAtualizando(true);
    setAviso(null);
    const res = await fetch(`/api/grupos/${grupoId}/participantes`, { method: "POST" });
    const b = await res.json().catch(() => ({}));
    setAtualizando(false);
    if (!res.ok) {
      setAviso(typeof b.error === "string" ? b.error : "não foi possível atualizar agora");
      return;
    }
    // Comunidade com número oculto devolve membros sem telefone — dizer isso
    // explica a lista vazia de números em vez de parecer defeito.
    setAviso(
      b.comTelefone < b.total
        ? `${b.total} membros; o WhatsApp informou o telefone de ${b.comTelefone}.`
        : `${b.total} membros atualizados.`
    );
    mutate();
    onAtualizado();
  }

  const lista = data?.participantes ?? [];

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4" onClick={onFechar}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface rounded-lg border border-neutral-200 w-full max-w-md max-h-[85vh] flex flex-col"
      >
        <header className="p-4 border-b border-neutral-200 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Participantes</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {data?.atualizadoEm
                ? `Atualizado em ${new Date(data.atualizadoEm).toLocaleString("pt-BR")}`
                : "Ainda não atualizado — toque em Atualizar pra buscar no WhatsApp."}
            </p>
          </div>
          <button
            onClick={atualizar}
            disabled={atualizando}
            className="shrink-0 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {atualizando ? "Atualizando..." : "Atualizar"}
          </button>
        </header>

        {aviso && <p className="px-4 pt-3 text-xs text-neutral-600">{aviso}</p>}

        <ul className="overflow-y-auto divide-y divide-neutral-100 px-4">
          {data && lista.length === 0 && (
            <li className="py-6 text-sm text-neutral-500 text-center">Nenhum membro guardado ainda.</li>
          )}
          {lista.map((p) => {
            const telefone = formatarTelefone(p.telefone);
            return (
              <li key={p.jid} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate">
                    {p.nome ?? <span className="text-neutral-400">Sem nome (ainda não falou no grupo)</span>}
                    {p.admin && (
                      <span className="ml-2 rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-500">
                        admin
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-neutral-500 tabular-nums">{telefone ?? "número oculto pelo WhatsApp"}</p>
                </div>
                {telefone && (
                  <button
                    onClick={() => navigator.clipboard.writeText(p.telefone!)}
                    className="shrink-0 text-xs text-accent hover:underline"
                  >
                    Copiar
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        <footer className="p-3 border-t border-neutral-200 flex justify-end">
          <button onClick={onFechar} className="rounded-md border border-neutral-300 px-4 py-1.5 text-sm">
            Fechar
          </button>
        </footer>
      </div>
    </div>
  );
}

function MotivoTransferencia({
  destino,
  tipo,
  onFechar,
  onConfirmar,
}: {
  destino: string;
  /** Setor vira fila; pessoa fica responsável. Só muda a frase. */
  tipo: "setor" | "pessoa";
  onFechar: () => void;
  onConfirmar: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState("");
  const texto = motivo.trim();

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4" onClick={onFechar}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface rounded-lg border border-neutral-200 p-5 w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <h2 className="text-base font-semibold mb-1">
          {tipo === "pessoa" ? `Passar para ${destino}` : `Encaminhar para ${destino}`}
        </h2>
        <p className="text-xs text-neutral-500 mb-4">
          {tipo === "pessoa"
            ? `${destino} pode não ver o que foi conversado até aqui. Escreva do que se trata.`
            : "Quem receber não vê o que foi conversado até aqui. Escreva do que se trata."}
        </p>
        <textarea
          autoFocus
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          maxLength={200}
          rows={3}
          placeholder="Ex.: cliente quer falar sobre FGTS do funcionário novo"
          className="w-full mb-4 rounded-md border border-neutral-300 bg-surface px-3 py-2 text-sm"
        />
        <div className="flex justify-end gap-2">
          <button onClick={onFechar} className="text-sm px-3 py-2 text-neutral-600 hover:underline">
            Cancelar
          </button>
          <button
            onClick={() => onConfirmar(texto)}
            disabled={texto.length < 3}
            className="text-sm rounded-md bg-accent px-4 py-2 font-medium text-white hover:opacity-90 disabled:opacity-40"
          >
            Encaminhar
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Marcador de início ou fim de um atendimento na linha do tempo.
 *
 * Visualmente irmão do separador de data, e não um balão: é informação sobre a
 * conversa, não algo que alguém disse. Um estilo de mensagem faria parecer que
 * o sistema falou com o cliente.
 *
 * O fim carrega o motivo quando existe. É a diferença entre "acabou" e "acabou
 * porque o cliente desistiu" — e é o motivo que responde, meses depois, por
 * que aquele atendimento parou onde parou.
 */
function MarcaAtendimento({ evento }: { evento: EventoAtendimento }) {
  const hora = new Date(evento.iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const inicio = evento.tipo === "inicio";
  const rotulo = inicio
    ? `Início do atendimento ${hora}`
    : `Fim do atendimento ${hora}`;

  return (
    <div className="self-center my-3 flex w-full max-w-md items-center gap-2">
      {/* min-w pra o risco não sumir quando o motivo é longo: sem isso o
          flex-1 encolhe até zero e o marcador perde a forma de faixa, virando
          uma pílula solta no meio da conversa. */}
      <span className="h-px min-w-[16px] flex-1 bg-neutral-200 dark:bg-neutral-700" />
      <span
        title={new Date(evento.iso).toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short" })}
        className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
          inicio
            ? "bg-accent/10 text-accent"
            : "bg-neutral-200/80 text-neutral-600 dark:bg-neutral-700/80 dark:text-neutral-300"
        }`}
      >
        {rotulo}
        {!inicio && evento.motivo && (
          <span className="font-normal"> · {evento.motivo}</span>
        )}
        {!inicio && evento.por && <span className="font-normal"> · {evento.por}</span>}
      </span>
      {/* min-w pra o risco não sumir quando o motivo é longo: sem isso o
          flex-1 encolhe até zero e o marcador perde a forma de faixa, virando
          uma pílula solta no meio da conversa. */}
      <span className="h-px min-w-[16px] flex-1 bg-neutral-200 dark:bg-neutral-700" />
    </div>
  );
}

/** Faixa de data entre os blocos de mensagens, igual à do WhatsApp. */
function SeparadorDeData({ iso }: { iso: string }) {
  return (
    <div className="self-center my-2">
      <span
        // title com a data completa: o rótulo curto é bom pra bater o olho,
        // mas quem precisa da data exata (conferir um pedido, por exemplo)
        // consegue sem sair da conversa.
        title={new Date(iso).toLocaleDateString("pt-BR", { dateStyle: "full" })}
        className="rounded-md bg-neutral-200/80 px-2.5 py-1 text-[11px] font-medium text-neutral-600 dark:bg-neutral-700/80 dark:text-neutral-300"
      >
        {rotuloDeData(iso)}
      </span>
    </div>
  );
}

type StatusDaSessao = "PENDING_QR" | "CONNECTED" | "DISCONNECTED" | "LOGGED_OUT";
type NumeroDaEmpresa = { status: StatusDaSessao };
type SessaoWhatsApp = { status: StatusDaSessao } | null;

/**
 * O que a atendente precisa saber quando o número não está conectado.
 *
 * Três situações diferentes, e tratá-las como uma só seria errado:
 *
 * DISCONNECTED é queda passageira — o worker reconecta sozinho em segundos e
 * a fila de saída entrega o que ficou parado. Aqui o envio CONTINUA liberado,
 * porque a mensagem digitada agora sai daqui a pouco; bloquear atrapalharia
 * sem motivo.
 *
 * LOGGED_OUT e PENDING_QR precisam de gente: alguém tem que ler o QR code no
 * celular. Não se resolve sozinho, e cada mensagem digitada só engrossa uma
 * fila que vai disparar toda de uma vez quando reconectar — foi assim que 13
 * mensagens idênticas saíram em rajada em 17/08, logo depois de o WhatsApp ter
 * removido o dispositivo. Nesses dois casos o envio fica bloqueado.
 */
function avisoDaSessao(sessao: SessaoWhatsApp) {
  if (!sessao || sessao.status === "CONNECTED") return null;

  if (sessao.status === "DISCONNECTED") {
    return {
      bloqueiaEnvio: false,
      titulo: "Conexão instável com o WhatsApp",
      detalhe:
        "O sistema está reconectando sozinho. Pode escrever normalmente — a mensagem entra na fila e sai assim que voltar.",
      tom: "aviso" as const,
    };
  }

  return {
    bloqueiaEnvio: true,
    titulo: "O número está desconectado do WhatsApp",
    detalhe:
      sessao.status === "LOGGED_OUT"
        ? "Nada entra nem sai até alguém ler o QR code de novo, em Conectar número. As mensagens de agora NÃO chegam ao cliente."
        : "Falta ler o QR code em Conectar número para o WhatsApp começar a funcionar.",
    tom: "erro" as const,
  };
}

/** Faixa no topo da conversa quando o número não está conectado. */
function AvisoDeConexao({ aviso }: { aviso: NonNullable<ReturnType<typeof avisoDaSessao>> }) {
  const cores =
    aviso.tom === "erro"
      ? "bg-red-50 border-red-300 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200"
      : "bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200";

  return (
    <div className={`border-b px-3 md:px-6 py-2 text-sm ${cores}`} role="status">
      <p className="font-semibold">{aviso.titulo}</p>
      <p className="opacity-90">{aviso.detalhe}</p>
    </div>
  );
}

/**
 * Cartão de contato dentro da conversa (recebido ou enviado), com atalho para
 * conversar com o número — como o "Conversar" do WhatsApp.
 */
function CartaoDeContato({ vcard, escuro }: { vcard: string; escuro: boolean }) {
  const router = useRouter();
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const cartoes = lerVcards(vcard);

  async function conversar(nome: string, telefone: string) {
    setAbrindo(telefone);
    try {
      const resContato = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: telefone, name: nome }),
      });
      if (!resContato.ok) return alert("não deu pra abrir esse contato");
      const contato = await resContato.json();
      const resConversa = await fetch(`/api/contacts/${contato.id}/start-conversation`, { method: "POST" });
      const conversa = await resConversa.json().catch(() => ({}));
      if (!resConversa.ok) return alert(typeof conversa.error === "string" ? conversa.error : "não deu pra abrir a conversa");
      router.push(`/inbox?open=${conversa.id}`);
    } finally {
      setAbrindo(null);
    }
  }

  return (
    <div className="flex flex-col gap-2 min-w-[12rem]">
      {cartoes.map((c, i) => (
        <div key={i} className={`rounded-md px-3 py-2 ${escuro ? "bg-white/15" : "bg-white border border-neutral-200"}`}>
          <p className="font-medium flex items-center gap-1.5">
            <span aria-hidden>👤</span> {c.nome}
          </p>
          {c.telefones.map((t) => (
            <div key={t} className="flex items-center justify-between gap-3 mt-1">
              <span className={`text-xs tabular-nums ${escuro ? "text-white/80" : "text-neutral-600"}`}>+{t}</span>
              <button
                onClick={() => conversar(c.nome, t)}
                disabled={abrindo === t}
                className={`text-xs font-medium hover:underline disabled:opacity-50 ${escuro ? "text-white" : "text-accent"}`}
              >
                {abrindo === t ? "Abrindo..." : "Conversar"}
              </button>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

type ContatoParaEnviar = { id: string; name: string | null; phoneNumber: string | null; waJid: string };

/** Escolher um contato da agenda (ou digitar nome e número) para enviar como cartão. */
function EnviarContato({ onFechar, onEscolher }: { onFechar: () => void; onEscolher: (nome: string, telefone: string) => Promise<void> }) {
  const { data: contatos } = useSWR<ContatoParaEnviar[]>("/api/contacts", fetcher);
  const [busca, setBusca] = useState("");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [enviando, setEnviando] = useState(false);

  const termo = busca.trim().toLowerCase();
  const digitosBusca = busca.replace(/\D/g, "");
  const telefoneDe = (c: ContatoParaEnviar) => c.phoneNumber ?? (c.waJid.endsWith("@s.whatsapp.net") ? c.waJid.split("@")[0] : null);
  const lista = (Array.isArray(contatos) ? contatos : [])
    .filter((c) => telefoneDe(c))
    .filter((c) => !termo || (c.name ?? "").toLowerCase().includes(termo) || (digitosBusca && (telefoneDe(c) ?? "").includes(digitosBusca)))
    .slice(0, 30);

  async function enviar(n: string, t: string) {
    setEnviando(true);
    await onEscolher(n, t);
    setEnviando(false);
  }

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4" onClick={onFechar}>
      <div onClick={(e) => e.stopPropagation()} className="bg-surface rounded-lg border border-neutral-200 w-full max-w-md max-h-[85vh] flex flex-col">
        <header className="p-4 border-b border-neutral-200">
          <h2 className="font-semibold mb-2">Enviar contato</h2>
          <input
            autoFocus
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar na agenda por nome ou número"
            className="w-full rounded-md border border-neutral-300 bg-surface px-3 py-1.5 text-sm"
          />
        </header>
        <ul className="overflow-y-auto divide-y divide-neutral-100">
          {!contatos && <li className="p-4 text-sm text-neutral-400">Carregando...</li>}
          {contatos && lista.length === 0 && <li className="p-4 text-sm text-neutral-400">Nenhum contato encontrado.</li>}
          {lista.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => enviar(c.name || telefoneDe(c)!, telefoneDe(c)!)}
                disabled={enviando}
                className="w-full text-left px-4 py-2.5 hover:bg-neutral-50 disabled:opacity-50"
              >
                <p className="text-sm font-medium truncate">{c.name || "Sem nome"}</p>
                <p className="text-xs text-neutral-500 tabular-nums">+{telefoneDe(c)}</p>
              </button>
            </li>
          ))}
        </ul>
        <footer className="p-4 border-t border-neutral-200 flex flex-col gap-2">
          <p className="text-xs text-neutral-500">Ou digite outro contato:</p>
          <div className="flex gap-2">
            <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome" className="flex-1 min-w-0 rounded-md border border-neutral-300 bg-surface px-3 py-1.5 text-sm" />
            <input value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(11) 99999-9999" inputMode="tel" className="w-40 rounded-md border border-neutral-300 bg-surface px-3 py-1.5 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={onFechar} className="px-3 py-1.5 text-sm text-neutral-600">Fechar</button>
            <button
              onClick={() => enviar(nome.trim(), telefone)}
              disabled={enviando || !nome.trim() || telefone.replace(/\D/g, "").length < 10}
              className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {enviando ? "Enviando..." : "Enviar"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

/**
 * "online", "digitando…" ou "visto por último hoje às 14:32", como no
 * WhatsApp. Consulta lenta (20s) e só com a conversa aberta; o worker assina a
 * presença do contato sob demanda. Contato que esconde o visto por último (ou
 * worker fora do ar) não mostra nada — melhor nada do que um palpite.
 */
function PresencaDoContato({ conversationId }: { conversationId: string }) {
  const { data } = useSWR<{ estado: "online" | "digitando" | "gravando" | "offline" | null; vistoEm: number | null }>(
    `/api/conversations/${conversationId}/presenca`,
    (url: string) => fetch(url).then((r) => (r.ok ? r.json() : { estado: null, vistoEm: null })),
    { refreshInterval: 20_000 }
  );
  if (!data?.estado) return null;
  if (data.estado === "digitando" || data.estado === "gravando") {
    return <span className="font-sans text-accent">{data.estado === "digitando" ? "digitando…" : "gravando áudio…"}</span>;
  }
  if (data.estado === "online") return <span className="font-sans text-accent">online</span>;
  if (!data.vistoEm) return null;
  return <span className="font-sans">visto por último {vistoPorUltimo(data.vistoEm)}</span>;
}

function vistoPorUltimo(ms: number): string {
  const d = new Date(ms);
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  const dia = (x: Date) => x.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const hoje = new Date();
  const ontem = new Date(Date.now() - 86_400_000);
  if (dia(d) === dia(hoje)) return `hoje às ${hora}`;
  if (dia(d) === dia(ontem)) return `ontem às ${hora}`;
  return `em ${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" })} às ${hora}`;
}
