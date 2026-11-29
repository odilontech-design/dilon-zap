import { redirect } from "next/navigation";
import { verificarAcessoSdr } from "@/lib/sdr/acesso";
import { RotinaPainel } from "./rotina-painel";

/** Rotina da equipe (Dilon Tech): o dia a dia de marketing, comercial e pós-venda. Mesmo acesso do SDR. */
export default async function RotinaPage() {
  const acesso = await verificarAcessoSdr("operar");
  if (!acesso.ok) redirect("/painel");
  return (
    <div className="p-4 md:p-8">
      <RotinaPainel />
    </div>
  );
}
