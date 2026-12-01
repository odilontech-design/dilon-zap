/**
 * Mídia do histórico: quais mensagens importadas ao reconectar merecem ter o arquivo baixado depois.
 *
 * Existe porque, em 01/12, a Hemoderi religou o QR e o histórico trouxe ~19 áudios/PDFs/imagens do dia só como texto
 * ("[áudio]", "[arquivo: x.pdf]"): a importação só guardava o marcador e o arquivo, que o WhatsApp só entrega ali,
 * nunca mais podia ser buscado.
 *
 * Baixar centenas de arquivos antigos de uma vez já pesou antes (R2 e WhatsApp), então aqui há limites duros:
 * só mensagens recentes, no máximo N por importação, um arquivo por vez e com pausa, e nada acima de um tamanho.
 * Funções puras, sem Baileys e sem banco, para testar sem subir nada.
 */

export const JANELA_MIDIA_HISTORICO_MS = 48 * 60 * 60 * 1000;
export const MAX_MIDIAS_POR_IMPORTACAO = 60;
export const PAUSA_ENTRE_DOWNLOADS_MS = 1_200;
export const TAMANHO_MAXIMO_BYTES = 20 * 1024 * 1024;

export type CandidataMidia = {
  /** id da mensagem no WhatsApp */
  id: string;
  /** messageTimestamp, em segundos */
  timestampSeg: number;
  /** a mensagem traz arquivo (áudio, imagem, vídeo, documento ou figurinha)? */
  temMidia: boolean;
  /** tamanho declarado do arquivo, em bytes (null se o WhatsApp não disse) */
  tamanhoBytes: number | null;
};

/** As mais recentes primeiro, dentro da janela, sem passar do teto de quantidade nem de tamanho. */
export function escolherMidiasParaBaixar<T extends CandidataMidia>(
  candidatas: T[],
  agora = Date.now(),
  janelaMs = JANELA_MIDIA_HISTORICO_MS,
  maximo = MAX_MIDIAS_POR_IMPORTACAO
): T[] {
  const limite = agora - janelaMs;
  return candidatas
    .filter((c) => c.temMidia)
    .filter((c) => c.timestampSeg * 1000 >= limite)
    .filter((c) => c.tamanhoBytes === null || c.tamanhoBytes <= TAMANHO_MAXIMO_BYTES)
    .sort((a, b) => b.timestampSeg - a.timestampSeg)
    .slice(0, maximo);
}

/** "[áudio]", "[imagem]", "[vídeo]", "[figurinha]" ou "[arquivo: nome.pdf]": o texto que a importação põe no lugar do arquivo. */
export function ehMarcadorDeMidia(corpo: string): boolean {
  return /^\[(áudio|imagem|vídeo|figurinha|arquivo(: .*)?)\]$/.test(corpo.trim());
}
