import type { Metadata } from "next";
import { PaginaLegal, Secao } from "../_legal";

export const metadata: Metadata = {
  title: "Termos de serviço · Dilon Zap",
  description: "Condições de uso do Dilon Zap.",
};

export default function TermosPage() {
  return (
    <PaginaLegal titulo="Termos de serviço do Dilon Zap">
      <Secao titulo="O serviço">
        <p>
          O Dilon Zap é um sistema da Dilon Tech que reúne o atendimento por WhatsApp e Instagram, o funil de vendas, pedidos e relatórios de uma loja. Ao
          usar o sistema, a loja e sua equipe aceitam estes termos.
        </p>
      </Secao>
      <Secao titulo="Responsabilidades da loja">
        <p>
          A loja responde pelo uso das contas que conecta (WhatsApp, Instagram e outras), pelo conteúdo que envia e pela base legal do contato com seus
          clientes. Deve manter o sigilo dos logins da equipe e respeitar as regras de cada plataforma, inclusive as da Meta, e a legislação, em especial a
          LGPD. É proibido usar o sistema para spam, fraude ou conteúdo ilícito.
        </p>
      </Secao>
      <Secao titulo="Serviços de terceiros">
        <p>
          Algumas funções dependem de serviços externos (Meta, portais de anúncio, provedores de hospedagem). Eles têm regras e disponibilidade próprias, e a
          Dilon Tech não garante o funcionamento contínuo de plataformas que não controla.
        </p>
      </Secao>
      <Secao titulo="Disponibilidade e suporte">
        <p>
          Trabalhamos para manter o sistema disponível e fazemos cópias de segurança periódicas, mas manutenções e falhas podem ocorrer. O suporte é prestado
          pelos canais informados na contratação.
        </p>
      </Secao>
      <Secao titulo="Encerramento">
        <p>
          A loja pode encerrar o uso a qualquer momento e pedir a exclusão dos seus dados (veja <a className="underline" href="/exclusao-de-dados">Exclusão de dados</a>).
          A Dilon Tech pode suspender o acesso em caso de uso indevido ou falta de pagamento, com aviso prévio sempre que possível.
        </p>
      </Secao>
      <Secao titulo="Alterações">
        <p>Estes termos podem ser atualizados; a data da última revisão aparece no topo da página.</p>
      </Secao>
    </PaginaLegal>
  );
}
