import { z } from "zod";
import { IDS_DE_CAMPO, IDS_DE_TAREFA } from "./dados";

/** "2026-12-01": formato E data que existe (30 de fevereiro não passa). */
export function diaValido(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [a, m, d] = s.split("-").map(Number);
  const x = new Date(Date.UTC(a, m - 1, d));
  return x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === d;
}

const dia = z.string().refine(diaValido, "data inválida");

export const marcaSchema = z
  .object({ dia, tarefa: z.string().refine((t) => IDS_DE_TAREFA.has(t), "tarefa desconhecida"), feita: z.boolean() })
  .strict();

export const numeroSchema = z
  .object({ dia, campo: z.string().refine((c) => IDS_DE_CAMPO.has(c), "campo desconhecido"), valor: z.number().int().min(0).max(100_000).nullable() })
  .strict();

/** O período que a tela pede: no máximo 120 dias, para a consulta continuar pequena. */
export function periodoValido(de: string, ate: string): boolean {
  if (!diaValido(de) || !diaValido(ate) || de > ate) return false;
  const dias = (Date.parse(ate + "T00:00:00Z") - Date.parse(de + "T00:00:00Z")) / 86_400_000;
  return dias <= 120;
}
