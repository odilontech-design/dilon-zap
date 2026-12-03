import type { ReactNode } from "react";
import { linkComMensagem, numeroDoComercial } from "@/lib/suporte";

/**
 * Casca das páginas públicas de política de privacidade, termos e exclusão de dados do Dilon Zap.
 * Existem porque a Meta exige as três URLs para publicar o app do Instagram (Login do Facebook para Empresas).
 * Não confundir com /loja/[slug]/privacidade, que é a política da vitrine de cada loja.
 */
export const ATUALIZADO_EM = "3 de dezembro de 2026";

export function PaginaLegal({ titulo, children }: { titulo: string; children: ReactNode }) {
  const numero = numeroDoComercial();
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 text-sm leading-relaxed text-neutral-700">
      <h1 className="mb-1 text-2xl font-semibold text-neutral-900">{titulo}</h1>
      <p className="mb-8 text-xs text-neutral-500">Dilon Tech · Dilon Zap · atualizado em {ATUALIZADO_EM}</p>
      <div className="flex flex-col gap-6">{children}</div>
      {numero && (
        <p className="mt-10 border-t border-neutral-200 pt-4 text-xs text-neutral-500">
          Dúvidas? Fale com a Dilon Tech pelo{" "}
          <a className="underline" href={linkComMensagem(numero, `Olá! Tenho uma dúvida sobre: ${titulo} do Dilon Zap.`)}>
            WhatsApp
          </a>
          .
        </p>
      )}
    </main>
  );
}

export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-1 text-base font-semibold text-neutral-900">{titulo}</h2>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}
