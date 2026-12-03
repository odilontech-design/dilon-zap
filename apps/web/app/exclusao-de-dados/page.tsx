import type { Metadata } from "next";
import { PaginaLegal, Secao } from "../_legal";

export const metadata: Metadata = {
  title: "Exclusão de dados · Dilon Zap",
  description: "Como remover do Dilon Zap os dados ligados ao Instagram e ao seu contato.",
};

export default function ExclusaoDeDadosPage() {
  return (
    <PaginaLegal titulo="Exclusão de dados do Dilon Zap">
      <Secao titulo="Sou uma loja e conectei o Instagram">
        <p>
          Em <strong>Veículos &gt; Instagram</strong>, use o botão <strong>Desconectar</strong>. O Dilon Zap deixa de receber e de responder as mensagens da conta. O histórico das conversas
          fica guardado; para apagá-lo, peça a exclusão pelo contato abaixo.
        </p>
        <p>
          Você também pode remover o acesso pelo Instagram: <strong>Configurações &gt; Apps e sites</strong> (ou, no Facebook,{" "}
          <strong>Configurações &gt; Integrações comerciais</strong>) e remover o &quot;Dilon Zap&quot;. Ao fazer isso, o Dilon Zap perde a permissão de acessar a conta. Depois,
          avise a Dilon Tech se quiser também apagar o histórico.
        </p>
      </Secao>
      <Secao titulo="Escrevi para uma loja pelo Instagram ou WhatsApp">
        <p>
          Seus dados (nome público, identificador e mensagens) ficam sob responsabilidade da loja com quem você conversou. Peça a ela a exclusão, ou fale
          diretamente com a Dilon Tech pelo contato abaixo, informando o seu usuário do Instagram e o nome da loja.
        </p>
      </Secao>
      <Secao titulo="Como pedir à Dilon Tech">
        <p>
          Envie o pedido pelo WhatsApp (link no fim da página) com o nome da loja e o usuário do Instagram ou telefone a remover. Confirmamos o pedido e
          apagamos os dados em até 30 dias, avisando quando concluir. Dados que a lei obrigue a manter (por exemplo, registros fiscais de pedidos) são
          preservados apenas pelo prazo legal.
        </p>
      </Secao>
    </PaginaLegal>
  );
}
