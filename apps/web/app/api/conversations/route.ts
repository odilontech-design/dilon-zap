import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@dilon-zap/db";
import { requireUser } from "@/lib/session";
import { filtroDoInbox, trechosDaBusca } from "@/lib/filtro-inbox";
import { previaDaMensagem } from "@/lib/previa-da-mensagem";

const VALID_STATUS = ["OPEN", "PENDING", "RESOLVED"] as const;

export async function GET(req: Request) {
  const user = await requireUser();
  const params = new URL(req.url).searchParams;

  const statusParam = params.get("status");
  const status = VALID_STATUS.includes(statusParam as (typeof VALID_STATUS)[number])
    ? (statusParam as (typeof VALID_STATUS)[number])
    : undefined;

  const where: Prisma.ConversationWhereInput = {
    ...(await filtroDoInbox(user, params)),
    ...(status ? { status } : {}),
  };

  // select explícito (não `include: { contact: true }`) porque essa rota é
  // consultada em loop pelo Inbox de cada atendente — trazer a linha inteira
  // de Conversation/Contact/Message a cada poucos segundos gerava dezenas de
  // KB por consulta só de campo que a tela nem usa (era ~71KB por chamada,
  // ~4GB/dia com 4 atendentes). Aqui só entra o que ConversationSummary lê.
  const conversations = await prisma.conversation.findMany({
    where,
    orderBy: { lastMessageAt: "desc" },
    select: {
      id: true,
      ticketNumber: true,
      status: true,
      tags: true,
      contact: {
        select: { id: true, name: true, waJid: true, phoneNumber: true, avatarUrl: true, lastStatusAt: true },
      },
      assignedTo: { select: { id: true, name: true } },
      // Etiqueta do setor na lista. So nome e cor: e o que a linha desenha,
      // e esta rota e consultada em laco por atendente.
      setor: { select: { id: true, nome: true, cor: true } },
      // Campos da transferência entram só pra virar o booleano abaixo — não
      // vão crus pro cliente, porque essa rota é consultada em loop e cada
      // campo extra vira tráfego multiplicado por atendente por minuto.
      assignedToId: true,
      assignedAt: true,
      assignmentSeenAt: true,
      assignedBy: { select: { name: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, direction: true, createdAt: true, mediaType: true, mediaFileName: true },
      },
      _count: { select: { messages: { where: { direction: "INBOUND", readAt: null } } } },
    },
  });

  // A prévia da lista é uma linha só com `truncate` no CSS — mandar a mensagem
  // inteira (algumas passam de 400 caracteres) é byte jogado fora numa rota
  // consultada em loop. 120 caracteres cobrem qualquer largura de tela.
  const PREVIEW_MAX = 120;
  // Com busca, a conversa achada pelo texto mostra o pedaço da mensagem onde a
  // palavra aparece (o endereço, por exemplo) em vez de só a última mensagem.
  const trechos = await trechosDaBusca(user, params);
  const withUnread = conversations.map(
    ({ _count, messages, assignedToId, assignedAt, assignmentSeenAt, assignedBy, ...c }) => ({
      ...c,
      ...(trechos.has(c.id) ? { trechoDaBusca: trechos.get(c.id) } : {}),
      // Mídia sem legenda vira "🎤 Áudio", "📷 Imagem"...: sem isso a linha ficava em branco. O tipo não vai pro cliente,
      // só o texto da prévia já pronto.
      messages: messages.map(({ mediaType, mediaFileName, ...m }) => ({
        ...m,
        body: previaDaMensagem(m.body, mediaType, mediaFileName).slice(0, PREVIEW_MAX),
      })),
      unreadCount: _count.messages,
      // "Passaram esta conversa pra mim e eu ainda não abri". Calculado aqui
      // porque a regra (é minha + tem transferência + ainda não vi) só faz
      // sentido em relação a QUEM está pedindo — o mesmo registro é aviso
      // pra uma pessoa e nada pras outras.
      transferidaParaMim:
        assignedToId === user.id &&
        assignedAt != null &&
        (assignmentSeenAt == null || assignmentSeenAt < assignedAt),
      transferidaPor: assignedBy?.name ?? null,
    })
  );

  return NextResponse.json(withUnread);
}
