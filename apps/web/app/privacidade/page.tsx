import type { Metadata } from "next";
import { PaginaLegal, Secao } from "../_legal";

export const metadata: Metadata = {
  title: "Política de privacidade · Dilon Zap",
  description: "Como o Dilon Zap trata os dados das lojas e dos clientes, inclusive as mensagens do WhatsApp e do Instagram.",
};

export default function PrivacidadePage() {
  return (
    <PaginaLegal titulo="Política de privacidade do Dilon Zap">
      <Secao titulo="Quem somos">
        <p>
          O Dilon Zap é um sistema de atendimento e vendas da Dilon Tech. Cada loja (a empresa que contrata o Dilon Zap) é a responsável pelos dados dos
          próprios clientes; a Dilon Tech atua como operadora desses dados, tratando-os apenas para prestar o serviço contratado.
        </p>
      </Secao>
      <Secao titulo="Quais dados tratamos">
        <p>
          Dados da conta da loja e da equipe (nome, e-mail, perfil de acesso); dados de contato dos clientes da loja (nome, telefone, e-mail) e o histórico das
          conversas, negociações e pedidos; e os dados técnicos necessários ao funcionamento (registros de acesso e de erros).
        </p>
      </Secao>
      <Secao titulo="Instagram e Meta">
        <p>
          Quando a loja conecta a conta profissional do Instagram, o Dilon Zap recebe, por autorização da própria loja, as mensagens diretas enviadas à conta e
          permite que a equipe responda por elas. Guardamos o texto das mensagens, o identificador e o nome público de quem escreveu, e o token de acesso da
          conta, que é armazenado cifrado. Não usamos esses dados para publicidade e não os vendemos nem compartilhamos com terceiros, exceto com a própria
          Meta, para enviar e receber as mensagens.
        </p>
      </Secao>
      <Secao titulo="Para que usamos">
        <p>
          Exclusivamente para exibir as conversas à equipe da loja, organizar o atendimento e as negociações, e operar, proteger e melhorar o sistema.
        </p>
      </Secao>
      <Secao titulo="Compartilhamento e segurança">
        <p>
          Os dados ficam em servidores controlados pela Dilon Tech, com acesso restrito por login e por empresa: uma loja nunca vê os dados de outra. Senhas e
          tokens de acesso a serviços externos são armazenados cifrados. Compartilhamos dados apenas com os provedores indispensáveis à operação (hospedagem e
          armazenamento) ou quando a lei exigir.
        </p>
      </Secao>
      <Secao titulo="Por quanto tempo guardamos">
        <p>
          Enquanto a loja mantiver o contrato ou a conexão ativa. Ao desconectar o Instagram, as mensagens novas deixam de chegar; o histórico e os demais dados são removidos
          quando solicitado, conforme descrito em <a className="underline" href="/exclusao-de-dados">Exclusão de dados</a>.
        </p>
      </Secao>
      <Secao titulo="Seus direitos">
        <p>
          Titulares de dados podem pedir acesso, correção ou exclusão de seus dados, nos termos da Lei Geral de Proteção de Dados (LGPD). O pedido pode ser
          feito à loja com quem você conversou ou diretamente à Dilon Tech, pelo contato abaixo.
        </p>
      </Secao>
    </PaginaLegal>
  );
}
