"use client";

import { signOut } from "next-auth/react";
import type { Recurso } from "@/lib/plano-regras";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { UNREAD_COUNT_INTERVAL } from "@/lib/polling";
import { SignOutButton } from "@/components/sign-out-button";
import { AppVersion } from "@/components/app-version";
import { DilonMark } from "@/components/dilon-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { Notificacoes } from "@/components/notificacoes";
import { termosDoPedido } from "@/components/recursos-context";

// Ícones inline (sem lib externa: são poucos e assim não entra mais um
// pacote no bundle). Todos no mesmo padrão — traço, 24x24, herdando a cor
// do texto — pra ficarem coerentes entre si e com o resto do sistema.
const icon = (d: React.ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-[18px] h-[18px] shrink-0"
    aria-hidden
  >
    {d}
  </svg>
);

const NAV_ITEMS = [
  {
    href: "/painel",
    label: "Painel",
    icon: icon(<><rect x="3" y="3" width="7" height="9" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="16" width="7" height="5" rx="1" /></>),
  },
  {
    href: "/inbox",
    label: "Inbox",
    icon: icon(<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />),
  },
  {
    // Logo abaixo do Inbox: para uma ótica, a OS é o trabalho do dia inteiro.
    // Quem não tem o recurso nem vê o item.
    href: "/otica",
    recurso: "OTICA" as Recurso,
    label: "Ótica",
    icon: icon(<><circle cx="6.5" cy="14" r="3.5" /><circle cx="17.5" cy="14" r="3.5" /><path d="M10 14h4M3 14l1.5-6h2M21 14l-1.5-6h-2" /></>),
  },
  {
    // Para a revenda, o estoque é o trabalho do dia, como a OS para a ótica.
    href: "/veiculos",
    recurso: "VEICULOS" as Recurso,
    label: "Veículos",
    icon: icon(<><path d="M5 17h14M3 17v-4l2-5a2 2 0 0 1 1.9-1.4h10.2A2 2 0 0 1 19 8l2 5v4" /><circle cx="7.5" cy="17" r="2" /><circle cx="16.5" cy="17" r="2" /><path d="M4 12h16" /></>),
  },
  {
    // Os números da loja online (vindos do site da empresa). Só quem tem o recurso e é gestão.
    href: "/site",
    recurso: "PAINEL_ECOMMERCE" as Recurso,
    label: "Site",
    icon: icon(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>),
    somenteGestao: true,
  },
  {
    href: "/grupos",
    recurso: "GRUPOS" as Recurso,
    label: "Grupos",
    icon: icon(<><path d="M3 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7l-4 4V5Z" /><path d="M18 8h1a2 2 0 0 1 2 2v10l-3-3h-6a2 2 0 0 1-2-2v-1" /></>),
  },
  {
    href: "/contatos",
    label: "Contatos",
    icon: icon(<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /></>),
  },
  {
    href: "/funil",
    label: "CRM",
    icon: icon(<><rect x="3" y="4" width="5" height="16" rx="1" /><rect x="10" y="4" width="5" height="11" rx="1" /><rect x="17" y="4" width="4" height="7" rx="1" /></>),
  },
  {
    href: "/tarefas",
    label: "Tarefas",
    icon: icon(<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="m8.5 9.5 1.5 1.5 3-3.5" /><path d="M8.5 16h7" /></>),
  },
  {
    href: "/sdr",
    recurso: "SDR" as Recurso,
    label: "SDR",
    icon: icon(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>),
    // Todo perfil lê o SDR (lib/sdr/regras); o item some sozinho nas empresas sem o recurso. A barreira real é a rota.
  },
  {
    href: "/rotina",
    recurso: "SDR" as Recurso,
    label: "Rotina da equipe",
    icon: icon(<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="m8.5 8.5 1.5 1.5 2.5-3" /><path d="m8.5 14.5 1.5 1.5 2.5-3" /><path d="M14.5 9h2.5M14.5 15h2.5" /></>),
  },
  {
    href: "/saas",
    recurso: "FUNIL_SAAS" as Recurso,
    label: "Indicadores SaaS",
    icon: icon(<><path d="M3 3v18h18" /><path d="M7 14l3-3 3 2 5-6" /><path d="M15 7h3v3" /></>),
    // MRR e CAC são números do negócio, não do atendimento.
    somenteResponsavel: true,
  },
  {
    href: "/relatorios",
    label: "Relatórios",
    icon: icon(<><path d="M3 3v18h18" /><path d="M7 15l4-5 3 3 5-7" /></>),
  },
  {
    href: "/chat-equipe",
    label: "Chat da equipe",
    // Bolha redonda com pontinhos (conversa em andamento) — distinta da
    // bolha retangular do Inbox e das duas bolhas sobrepostas de Grupos.
    icon: icon(
      <>
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z" />
        <circle cx="8" cy="12" r="1" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
        <circle cx="16" cy="12" r="1" fill="currentColor" stroke="none" />
      </>
    ),
  },
  {
    href: "/connect",
    label: "Conectar número",
    icon: icon(<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3M20 20h1M17 20v1" /></>),
  },
  {
    href: "/automacoes",
    label: "Automações",
    icon: icon(<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />),
  },
  {
    href: "/pedidos",
    recurso: "PEDIDOS" as Recurso,
    label: "Pedidos",
    icon: icon(<><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4H6Z" /><path d="M3 6h18M16 10a4 4 0 0 1-8 0" /></>),
  },
  {
    // Um item só: A receber, A pagar e Caixa trocam pelas abas do topo da
    // própria página (pedido do Felipe, 11/10 — o menu estava comprido).
    href: "/receber",
    tambemAtivoEm: ["/pagar", "/caixa", "/categorias", "/estoque"],
    recurso: "CONTAS_RECEBER" as Recurso,
    label: "Financeiro",
    icon: icon(<><path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3" /><path d="M3 7h16a2 2 0 0 1 2 2v3h-5a2 2 0 0 0 0 4h5" /><path d="M16.5 14h.01" /></>),
    // Responsável e financeiro: é quem opera o dinheiro (a página e as rotas já eram assim).
    somenteGestao: true,
  },
  {
    href: "/produtos",
    recurso: "PEDIDOS" as Recurso,
    // O catálogo também serve à biblioteca de materiais — quem desligou
    // Pedidos (Hemoderi) continua precisando dele pra mandar documento e vídeo.
    recursoAlternativo: "MATERIAIS" as Recurso,
    label: "Produtos",
    icon: icon(<><path d="M20.5 7.5 12 3 3.5 7.5v9L12 21l8.5-4.5v-9Z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></>),
  },
  {
    href: "/textos",
    label: "Textos prontos",
    icon: icon(<><path d="M4 6h16M4 12h10M4 18h7" /><path d="M17 15l2.5 2.5L23 13" /></>),
  },
  {
    href: "/etiquetas",
    label: "Etiquetas",
    icon: icon(<><path d="M20.6 13.4 12 4.8A2 2 0 0 0 10.6 4.2H5a1 1 0 0 0-1 1v5.6a2 2 0 0 0 .6 1.4l8.6 8.6a2 2 0 0 0 2.8 0l4.6-4.6a2 2 0 0 0 0-2.8Z" /><circle cx="7.8" cy="8" r="1.2" fill="currentColor" stroke="none" /></>),
  },
  {
    href: "/setores",
    recurso: "SETORES" as Recurso,
    label: "Setores",
    icon: icon(<><circle cx="9" cy="7" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20v-1.5A4.5 4.5 0 0 1 7.5 14h3A4.5 4.5 0 0 1 15 18.5V20" /><path d="M17 14a3.5 3.5 0 0 1 3.5 3.5V19" /></>),
    somenteResponsavel: true,
  },
  {
    href: "/etapas",
    label: "Etapas do funil",
    icon: icon(<><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="3.5" cy="6" r="1.5" /><circle cx="3.5" cy="12" r="1.5" /><circle cx="3.5" cy="18" r="1.5" /></>),
  },
  {
    href: "/bloqueios",
    label: "Bloqueios",
    icon: icon(<><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></>),
  },
  {
    href: "/usuarios",
    label: "Usuários",
    icon: icon(<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6M22 11h-6" /></>),
    somenteResponsavel: true,
    // A página e as rotas de usuários barram o superadmin DE PROPÓSITO (ver
    // requireOwner em lib/session): gestão de usuários é da própria empresa.
    // Mostrar o item pra ele levava a um redirecionamento sem explicação.
    somenteDonoDaConta: true,
  },
];

const COLLAPSE_KEY = "dilonzap:sidebar-collapsed";

export function Sidebar({
  name,
  role,
  recursos,
  termoPedido,
}: {
  name: string;
  role: "OWNER" | "AGENT" | "FINANCEIRO" | "SUPERADMIN";
  // Recursos do plano da empresa. Opcional pra não quebrar quem renderiza o
  // menu fora do layout do painel; ausente = mostra tudo, e o servidor
  // continua barrando o que está fora do plano.
  recursos?: Recurso[];
  /** "Orçamento" troca o nome do menu Pedidos. Ver Tenant.termoPedido. */
  termoPedido?: string | null;
}) {
  const ativos = recursos ? new Set(recursos) : null;
  // `open` é só pro mobile (gaveta). No desktop a barra está sempre visível
  // e quem manda é `collapsed`, que alterna entre rótulo + ícone e só ícone.
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  // Não lidas do Inbox e dos Grupos, no próprio menu: dá pra ver que chegou
  // mensagem estando em qualquer tela (pedido da Dilon Tech, 13/10).
  const { data: contadores } = useSWR<{ inbox: number; grupos: number; chatEquipe?: number; instagram?: number }>(
    "/api/menu-contadores",
    (url: string) => fetch(url).then((r) => (r.ok ? r.json() : { inbox: 0, grupos: 0 })),
    { refreshInterval: UNREAD_COUNT_INTERVAL }
  );

  // Lido depois da montagem, não no estado inicial: localStorage não existe
  // no servidor, e usar lá quebraria a hidratação do React.
  useEffect(() => {
    setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      return next;
    });
  }

  return (
    <>
      <div className="md:hidden flex items-center justify-between border-b border-neutral-200 bg-surface px-4 h-12 sticky top-0 z-30">
        <button
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          className="p-1 -ml-1 text-neutral-700 hover:text-accent"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
          </svg>
        </button>
        <span className="flex items-center gap-2">
          <DilonMark className="w-6 h-6" />
          <span className="text-xs font-mono uppercase tracking-wide text-accent">Dilon Zap</span>
        </span>
        <span className="w-6" aria-hidden />
      </div>

      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      )}

      {/* md:sticky + md:h-screen prende a barra à altura da tela. Antes ela
          era `static` e crescia com o conteúdo: como o menu ganhou itens, a
          barra passou a ficar mais alta que a janela, esticava o container
          flex e empurrava a área da direita junto — o Inbox, que conta com a
          altura da tela pra rolar a conversa, é quem mais sentia. */}
      <aside
        className={`fixed md:sticky md:top-0 md:h-screen inset-y-0 left-0 z-50 w-64 shrink-0 border-r border-neutral-200 bg-surface flex flex-col transition-[transform,width] duration-200 ease-out ${
          open ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0 ${collapsed ? "md:w-16 md:px-2 px-4" : "md:w-56 px-4"} py-4`}
      >
        {/* Recolhido, a barra tem 64px: marca e botão não cabem lado a lado,
            então viram uma coluna centralizada. */}
        <div className={`mb-6 ${collapsed ? "md:flex md:flex-col md:items-center md:gap-2" : ""}`}>
          <div className={`flex items-center gap-2 ${collapsed ? "justify-between md:justify-center" : "justify-between"}`}>
            <div className="flex items-center gap-2 min-w-0">
              <DilonMark className="w-7 h-7" />
              <p
                className={`text-xs font-mono uppercase tracking-wide text-accent whitespace-nowrap ${
                  collapsed ? "md:hidden" : ""
                }`}
              >
                Dilon Zap
              </p>
            </div>

            {/* Recolher só existe no desktop — no celular a barra já é uma
                gaveta que abre e fecha por cima do conteúdo. */}
            <button
              onClick={toggleCollapsed}
              aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
              title={collapsed ? "Expandir menu" : "Recolher menu"}
              className={`hidden md:grid place-items-center w-7 h-7 rounded-md text-neutral-400 hover:text-accent hover:bg-neutral-100 ${
                collapsed ? "md:hidden" : ""
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4"
                aria-hidden
              >
                <path d="M15 18 9 12l6-6" />
              </svg>
            </button>

            <button
              onClick={() => setOpen(false)}
              aria-label="Fechar menu"
              className="md:hidden text-neutral-400 hover:text-neutral-700 text-lg leading-none"
            >
              ×
            </button>
          </div>

          {/* Versão recolhida do mesmo botão, embaixo da marca. */}
          {collapsed && (
            <button
              onClick={toggleCollapsed}
              aria-label="Expandir menu"
              title="Expandir menu"
              className="hidden md:grid place-items-center w-7 h-7 rounded-md text-neutral-400 hover:text-accent hover:bg-neutral-100"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4"
                aria-hidden
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          )}
        </div>

        {/* min-h-0 é o que faz o overflow-y-auto valer. Sem ele, um filho de
            flex não encolhe abaixo do próprio conteúdo: a barra de rolagem
            simplesmente nunca aparecia, e o nav empurrava o rodapé pra fora
            da tela em vez de rolar. flex-1 dá a ele o espaço que sobra entre
            a marca e o rodapé. */}
        <nav
          className={`flex-1 min-h-0 flex flex-col gap-1 text-sm overflow-y-auto ${
            collapsed ? "md:[scrollbar-width:none] md:[&::-webkit-scrollbar]:hidden" : ""
          }`}
        >
          {NAV_ITEMS.filter(
            (item) =>
              // Superadmin conta como responsável da PRÓPRIA empresa (a Dilon
              // Tech interna): sem isto ele entrava no dashboard e não via
              // Conectar número, Usuários nem Setores.
              (!item.somenteResponsavel ||
                role === "OWNER" ||
                (role === "SUPERADMIN" && !item.somenteDonoDaConta)) &&
              (!item.somenteGestao || role === "OWNER" || role === "FINANCEIRO" || role === "SUPERADMIN") &&
              // Item de recurso fora do plano some do menu. Não é a barreira —
              // essa é a rota — mas evita a pessoa clicar e dar de cara com
              // uma recusa.
              //
              // Item que serve a mais de um recurso (Produtos: Pedidos ou
              // Materiais) aparece com qualquer um deles.
              (!("recurso" in item) ||
                !item.recurso ||
                !ativos ||
                ativos.has(item.recurso) ||
                ("recursoAlternativo" in item && !!item.recursoAlternativo && ativos.has(item.recursoAlternativo)))
          ).map((item) => {
            const prefixos = [item.href, ...("tambemAtivoEm" in item && item.tambemAtivoEm ? item.tambemAtivoEm : [])];
            const active = prefixos.some((h) => pathname === h || pathname?.startsWith(h + "/"));
            const rotulo = item.href === "/pedidos" ? termosDoPedido(termoPedido).plural : item.label;
            const naoLidas =
              item.href === "/inbox"
                ? contadores?.inbox
                : item.href === "/grupos"
                  ? contadores?.grupos
                  : item.href === "/chat-equipe"
                    ? contadores?.chatEquipe
                    : item.href === "/veiculos"
                      ? contadores?.instagram
                      : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                // O title vira a dica de qual item é quando só o ícone aparece.
                title={collapsed ? rotulo : undefined}
                className={`flex items-center gap-3 rounded-md py-2 ${
                  collapsed ? "md:justify-center md:px-0 px-3" : "px-3"
                } ${active ? "bg-accent/10 text-accent font-medium" : "text-neutral-700 hover:bg-neutral-100"}`}
              >
                <span className="relative shrink-0 flex">
                  {item.icon}
                  {/* Recolhido, só o ícone aparece: o número vira uma bolinha nele. */}
                  {!!naoLidas && collapsed && (
                    <span className="hidden md:block absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-surface" />
                  )}
                </span>
                <span className={`flex-1 min-w-0 ${collapsed ? "md:hidden" : ""}`}>{rotulo}</span>
                {!!naoLidas && (
                  <span
                    title={item.href === "/veiculos" ? `${naoLidas} mensagem(ns) nova(s) no Instagram` : `${naoLidas} mensagem(ns) não lida(s)`}
                    className={`text-[10px] font-semibold rounded-full px-1.5 py-0.5 bg-accent text-white ${collapsed ? "md:hidden" : ""}`}
                  >
                    {naoLidas > 99 ? "99+" : naoLidas}
                  </span>
                )}
              </Link>
            );
          })}

          {/* Volta pro painel da Dilon Tech. Só o superadmin vê: pra qualquer
              outra pessoa /admin nem abre. Separado por uma linha pra não
              parecer mais uma tela do atendimento. */}
          {role === "SUPERADMIN" && (
            <Link
              href="/admin"
              onClick={() => setOpen(false)}
              title={collapsed ? "Painel Dilon Tech" : undefined}
              className={`mt-2 flex items-center gap-3 rounded-md border-t border-neutral-200 py-2 pt-3 text-neutral-700 hover:bg-neutral-100 ${
                collapsed ? "md:justify-center md:px-0 px-3" : "px-3"
              }`}
            >
              {icon(<><path d="M3 21h18M5 21V7l7-4 7 4v14" /><path d="M9 21v-5h6v5" /></>)}
              <span className={collapsed ? "md:hidden" : ""}>Painel Dilon Tech</span>
            </Link>
          )}
        </nav>

        <div
          className={`mt-auto pt-4 border-t border-neutral-200 text-xs text-neutral-500 ${
            collapsed ? "md:flex md:flex-col md:items-center" : ""
          }`}
        >
          {/* Rodapé em duas linhas, não quatro. Nome + tema em cima, sair +
              versão embaixo: numa tela baixa, quatro linhas empilhadas
              empurravam a lista de menu e criavam rolagem dentro da barra.
              O alternador aqui é só o ícone — o rótulo "Modo noite" era o
              que mais ocupava largura, e sol/lua já diz o que faz. */}
          <div className={`flex items-center gap-2 mb-1.5 ${collapsed ? "md:flex-col md:gap-1" : ""}`}>
            <p className={`font-medium text-neutral-700 truncate flex-1 min-w-0 ${collapsed ? "md:hidden" : ""}`}>
              {name}
            </p>
            <Link
              href="/trocar-senha"
              onClick={() => setOpen(false)}
              aria-label="Trocar senha"
              title="Trocar senha"
              className="grid place-items-center w-7 h-7 rounded-md text-neutral-400 hover:text-accent hover:bg-neutral-100"
            >
              {icon(<><circle cx="8" cy="15" r="4" /><path d="m10.8 12.2 9.2-9.2M17 6l3 3M14 9l2 2" /></>)}
            </Link>
            <Notificacoes compacto />
            <ThemeToggle compact />
          </div>

          <div className={`flex items-center gap-2 ${collapsed ? "md:hidden" : ""}`}>
            <div className="flex-1 min-w-0">
              <SignOutButton />
            </div>
            <AppVersion />
          </div>

          {/* Recolhida a barra tem 64px: o nome some, Sair vira ícone e a
              versão fica embaixo, centralizada. */}
          {collapsed && (
            <div className="hidden md:flex md:flex-col md:items-center gap-1 mt-1">
              <button
                onClick={() => signOut({ callbackUrl: "/login" })}
                aria-label="Sair"
                title="Sair"
                className="grid place-items-center w-7 h-7 rounded-md text-neutral-400 hover:text-red-600 hover:bg-neutral-100"
              >
                {icon(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>)}
              </button>
              <AppVersion compact />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
