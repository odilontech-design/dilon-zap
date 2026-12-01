/**
 * Prévia de uma linha da lista do Inbox.
 *
 * A lista mostrava só o texto (`body`). Áudio, foto, vídeo, documento e figurinha sem legenda têm o texto vazio e a
 * linha ficava em branco: em 01/12 a Hemoderi não via que o último recado do cliente era um áudio, embora a conversa
 * aberta mostrasse e tocasse o áudio normalmente.
 */

export type TipoDeMidia = "AUDIO" | "IMAGE" | "DOCUMENT" | "VIDEO";

export function previaDaMensagem(
  body: string,
  mediaType: TipoDeMidia | null | undefined,
  mediaFileName?: string | null
): string {
  if (!mediaType) return body;
  const rotulo =
    mediaType === "AUDIO"
      ? "🎤 Áudio"
      : mediaType === "VIDEO"
        ? "🎥 Vídeo"
        : mediaType === "DOCUMENT"
          ? "📄 Documento"
          : mediaFileName === "figurinha.webp"
            ? "🏷️ Figurinha"
            : "📷 Imagem";
  const legenda = body.trim();
  // Legenda no lugar do rótulo genérico, mas com o ícone na frente (como no WhatsApp).
  return legenda ? `${rotulo.split(" ")[0]} ${legenda}` : rotulo;
}
