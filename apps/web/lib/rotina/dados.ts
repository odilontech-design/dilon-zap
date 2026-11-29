/**
 * Conteúdo da "Rotina da equipe" (Dilon Tech): tarefas do dia, números que se registram e os textos das abas.
 * É texto fixo escrito pela gestão (nunca vem de cliente), por isso as abas de texto são HTML pronto.
 * Os ids das tarefas e dos campos são os que as rotas aceitam: id novo aqui vale na hora, id removido deixa de
 * ser aceito (as marcas antigas ficam guardadas).
 */

export type QuemFaz = "F" | "P" | "A";
export type Tarefa = { id: string; q: QuemFaz; t: string; dica?: string; d: number[] };
export type BlocoDoDia = { id: string; hora: string; tarefas: Tarefa[] };
export type CampoNumero = [id: string, rotulo: string, referenciaPorSemana: number | null];

export const BLOCOS_DO_DIA: BlocoDoDia[] = [
  {
    "id": "ab",
    "hora": "8h30 · Abertura",
    "tarefas": [
      {
        "id": "ab1",
        "q": "A",
        "t": "Abrir esta página e o Zap (Inbox, SDR, CRM). Ler o que ficou da noite e do dia anterior.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "ab2",
        "q": "F",
        "t": "Ver quem está em teste hoje (dias 1, 3, 6 e 7) e quem respondeu a abordagem à noite.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "ab3",
        "q": "P",
        "t": "Conferir mensagens diretas e comentários do Instagram. Responder em até 1 hora.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "se1",
        "q": "A",
        "t": "Segunda: reunião de 15 minutos. Resultado da semana passada, metas desta semana e quem faz o quê.",
        "d": [
          1
        ]
      }
    ]
  },
  {
    "id": "pr",
    "hora": "8h45 · Prospecção",
    "tarefas": [
      {
        "id": "pr1",
        "q": "P",
        "t": "Abordar 25 empresas do lote do SDR: até 10 por WhatsApp (um por clique, 90 segundos entre eles) e o resto por ligação ou e-mail.",
        "dica": "A primeira mensagem é sempre de uma pessoa. Nada de disparo em massa. Quem pedir para parar vai para a lista de bloqueio.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "pr2",
        "q": "P",
        "t": "Marcar no SDR o resultado de cada contato: respondeu, não atendeu, sem interesse ou não contatar.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "pr3",
        "q": "F",
        "t": "Responder quem demonstrou interesse e oferecer dois horários para a demonstração.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "se2",
        "q": "F",
        "t": "Segunda: aprovar o lote do SDR da semana.",
        "d": [
          1
        ]
      }
    ]
  },
  {
    "id": "mk",
    "hora": "10h · Marketing",
    "tarefas": [
      {
        "id": "mk1",
        "q": "P",
        "t": "Publicar o conteúdo do dia (grade na aba Marketing) e 3 stories com enquete ou bastidor.",
        "d": [
          2,
          3,
          4,
          5,
          6
        ]
      },
      {
        "id": "mk2",
        "q": "P",
        "t": "30 minutos de presença: comentar em 10 posts de revendas e lojistas do Rio, sem pitch no comentário.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "mk3",
        "q": "P",
        "t": "Segunda: gravar em lote os vídeos da semana (2h30) e deixar as legendas prontas.",
        "d": [
          1
        ]
      },
      {
        "id": "mk4",
        "q": "P",
        "t": "Anotar quais publicações geraram conversa no Direct (conversas valem mais que curtidas).",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      }
    ]
  },
  {
    "id": "co",
    "hora": "11h · Demonstrações e follow-up",
    "tarefas": [
      {
        "id": "co1",
        "q": "F",
        "t": "Demonstrações do dia (20 minutos, com o estoque da loja carregado antes).",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "co2",
        "q": "P",
        "t": "Follow-up da cadência: quem está no dia 1, 3, 5, 8, 11 ou 14 recebe a mensagem da vez (aba Comercial).",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "co3",
        "q": "F",
        "t": "Ligar para quem viu a demonstração e não respondeu em 2 dias.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "co4",
        "q": "A",
        "t": "Atualizar a etapa de cada empresa no CRM do Zap: contatada, respondeu, demo agendada, em teste, proposta, pago ou perdido.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "se4",
        "q": "A",
        "t": "Quarta: revisar o funil. O que está parado há mais de 5 dias e o que fazer com cada um.",
        "d": [
          3
        ]
      }
    ]
  },
  {
    "id": "pv",
    "hora": "14h · Testes e clientes",
    "tarefas": [
      {
        "id": "pv1",
        "q": "F",
        "t": "Testes em andamento: check-in do dia (o roteiro de cada dia está na aba Pós-venda).",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "pv2",
        "q": "F",
        "t": "Teste novo hoje: importar o estoque, conectar o WhatsApp, criar os logins dos vendedores, IA em modo sugerir.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "pv3",
        "q": "P",
        "t": "Registrar dúvidas e pedidos dos clientes em teste e avisar o Felipe no mesmo dia.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "pv4",
        "q": "F",
        "t": "Clientes que já pagam: revisão do dia 14 e balanço do dia 30, quando for a data.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "te1",
        "q": "P",
        "t": "Terça e quinta, 20h15: teste de atendimento em 5 lojas (pergunta real sobre um carro que a loja anuncia). Anotar a hora da resposta.",
        "dica": "Só pergunta verdadeira, sem fingir compra nem inventar história. O resultado serve para a conversa com o dono, nunca para publicar o nome da loja.",
        "d": [
          2,
          4
        ]
      }
    ]
  },
  {
    "id": "pd",
    "hora": "15h30 · Produto",
    "tarefas": [
      {
        "id": "pd1",
        "q": "F",
        "t": "No máximo 2 horas de código, só o que destrava venda ou implantação. Recurso novo só com 3 clientes pedindo.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      }
    ]
  },
  {
    "id": "fc",
    "hora": "17h · Fechamento do dia",
    "tarefas": [
      {
        "id": "fc1",
        "q": "A",
        "t": "Registrar os números do dia no quadro desta página.",
        "d": [
          1,
          2,
          3,
          4,
          5,
          6
        ]
      },
      {
        "id": "fc2",
        "q": "A",
        "t": "Escrever as 3 prioridades de amanhã no grupo de vocês.",
        "d": [
          1,
          2,
          3,
          4,
          5
        ]
      },
      {
        "id": "se5",
        "q": "A",
        "t": "Sexta, 17h: ritual de 30 minutos com a aba Semana. O que funcionou, o que mudar na próxima.",
        "d": [
          5
        ]
      }
    ]
  },
  {
    "id": "sa",
    "hora": "Sábado de manhã",
    "tarefas": [
      {
        "id": "sa1",
        "q": "F",
        "t": "9h às 12h: plantão de suporte. Só vale se o Felipe confirmar esse compromisso com os clientes.",
        "d": [
          6
        ]
      }
    ]
  }
];

export const CAMPOS_DO_DIA: CampoNumero[] = [
  [
    "abordagens",
    "Abordagens feitas",
    125
  ],
  [
    "respostas",
    "Respostas recebidas",
    8
  ],
  [
    "demos_agendadas",
    "Demonstrações agendadas",
    3
  ],
  [
    "demos_feitas",
    "Demonstrações feitas",
    3
  ],
  [
    "testes",
    "Testes iniciados",
    2
  ],
  [
    "pagantes",
    "Novos pagantes",
    1
  ],
  [
    "posts",
    "Publicações no Instagram",
    4
  ],
  [
    "conversas_ig",
    "Conversas iniciadas pelo Instagram",
    null
  ]
];

export const QUEM_ROTULO: Record<QuemFaz, string> = {
  "F": "Felipe",
  "P": "Luiz",
  "A": "Os dois"
};

export const HTML_NAO_PROMETER = "<ul class=\"simples\"><li><b>Conexão oficial da Meta (API oficial):</b> não existe hoje no produto. A conexão é pelo número da loja, lido por QR Code. Não há garantia contra bloqueio em nenhuma ferramenta desse tipo.</li><li><b>Publicação na Webmotors:</b> ainda sem homologação. Só falar de portais para quem vai migrar, e só do que está liberado (NaPista e OLX), depois do Felipe confirmar.</li><li><b>Nota fiscal e Renave:</b> o Zap não emite. Quem precisa disso mantém o sistema atual.</li><li><b>Desconto, preço fora da tabela, prazo de implantação diferente de 1 a 2 dias, contrato:</b> só o Felipe decide.</li><li><b>Resultado garantido</b> (\"vai vender X carros a mais\"): nunca. Falar do que o painel mostra.</li><li><b>Itens marcados <span class=\"tag-decidir\">a decidir</span>:</b> não prometer até o Felipe confirmar.</li></ul>";

export const HTML_COMERCIAL = "<section class=\"painel\"><h2>Oferta oficial</h2><p class=\"sub\">Preços da página dilontech.com.br/veiculos. Usuários ilimitados em todos os planos.</p><div class=\"rolavel\"><table><thead><tr><th>Plano</th><th class=\"n\">Por mês</th><th>Para quem</th></tr></thead><tbody><tr><td>Garagem</td><td class=\"n\">R$ 397</td><td>Até 30 veículos no estoque</td></tr><tr><td>Revenda</td><td class=\"n\">R$ 597</td><td>Até 70 veículos, catálogo para Facebook e Instagram</td></tr><tr><td>Revenda+</td><td class=\"n\">R$ 897</td><td>Até 150 veículos, mais de um número de WhatsApp</td></tr><tr><td>Vendedor IA (adicional)</td><td class=\"n\">R$ 497</td><td>Atende o WhatsApp 24h, consulta o estoque, passa para o vendedor. Até 300 leads</td></tr><tr><td>Vendedor IA (adicional)</td><td class=\"n\">R$ 997</td><td>Até 1.000 leads</td></tr></tbody></table></div><p style=\"margin-top:10px\"><b>Teste grátis de 7 dias</b>, com implantação em 1 a 2 dias (o prazo depende da disponibilidade dos portais). Sem fidelidade.</p><p class=\"sub\">Exemplos de conta para a conversa: Garagem + IA = R$ 894 por mês. Revenda + IA = R$ 1.094. Revenda+ com IA de até 1.000 leads = R$ 1.894.</p></section><section class=\"painel pendente\"><h2>Decisões do Felipe ainda abertas <span class=\"tag-decidir\">a decidir</span></h2><ul class=\"simples\"><li>Limites do teste: 1 número de WhatsApp e até 100 leads de IA no período. IA em modo \"sugerir\" nos 2 primeiros dias.</li><li>Pacote trimestral antecipado (sugestão: Revenda + IA a R$ 997 por mês pagando os 3 meses de uma vez).</li><li>Plantão de suporte aos sábados, de manhã.</li><li>Benefício de quem indica um cliente.</li></ul><p class=\"sub\" style=\"margin-top:8px\">Até o Felipe confirmar, esses itens não entram em mensagem nem em conversa.</p></section><section class=\"painel\"><h2>Etapas do funil (no CRM do Zap)</h2><p class=\"sub\">A própria Dilon usa o Zap para controlar as vendas. Cada empresa tem uma etapa e uma próxima ação com data.</p><ol class=\"simples\"><li>Contatada</li><li>Respondeu</li><li>Demonstração agendada</li><li>Em teste (dias 1 a 7)</li><li>Proposta enviada</li><li>Pago</li><li>Perdido, sempre com o motivo</li></ol></section><section class=\"painel\"><h2>Cadência de 14 dias por empresa</h2><div class=\"passos\"><div class=\"passo\"><span class=\"d\">Dia 1</span><p>Primeira mensagem (WhatsApp, por uma pessoa) ou ligação. Opcional na véspera: teste de atendimento à noite.</p></div><div class=\"passo\"><span class=\"d\">Dia 3</span><p>Ligação entre 9h e 10h30 ou entre 16h30 e 17h45. Um único objetivo: marcar 15 minutos. Nunca vender o sistema por telefone.</p></div><div class=\"passo\"><span class=\"d\">Dia 5</span><p>WhatsApp com vídeo de 40 segundos do atendimento de um carro da própria loja.</p></div><div class=\"passo\"><span class=\"d\">Dia 8</span><p>E-mail curto com o convite para o teste de 7 dias e a conta simples do plano.</p></div><div class=\"passo\"><span class=\"d\">Dia 11</span><p>Ligação e áudio de 20 segundos oferecendo dois horários.</p></div><div class=\"passo\"><span class=\"d\">Dia 14</span><p>Encerramento educado, deixando a porta aberta. Registrar o motivo no CRM.</p></div></div></section><section class=\"painel\"><h2>Demonstração de 20 minutos</h2><div class=\"passos\"><div class=\"passo\"><span class=\"d\">5 min</span><p>Perguntar: quantos contatos chegam por semana, quanto gastam em portais, onde as conversas ficam hoje.</p></div><div class=\"passo\"><span class=\"d\">7 min</span><p>Pedir ao dono para mandar uma mensagem pelo próprio celular perguntando de um carro real do pátio dele (estoque carregado antes). Ele vê a resposta chegar.</p></div><div class=\"passo\"><span class=\"d\">4 min</span><p>Mostrar só três telas: conversas da equipe no mesmo número, rodízio com prazo, relatório de tempo de resposta.</p></div><div class=\"passo\"><span class=\"d\">4 min</span><p>Propor o teste de 7 dias com data de início e o que precisamos dele (link do site ou planilha do estoque, número do WhatsApp, nome dos vendedores).</p></div></div></section><section class=\"painel\"><h2>Teste de 7 dias</h2><div class=\"passos\"><div class=\"passo\"><span class=\"d\">Dia 0</span><p>Demonstração aceita. Mandar a mensagem de boas-vindas e pedir os dados da loja.</p></div><div class=\"passo\"><span class=\"d\">Dia 1</span><p>Implantação (Felipe): estoque importado e conferido, site da loja, WhatsApp conectado, logins dos vendedores, IA em modo sugerir.</p></div><div class=\"passo\"><span class=\"d\">Dia 2</span><p>Validar com o dono 3 conversas reais. Se estiver bom, IA no automático só fora do expediente.</p></div><div class=\"passo\"><span class=\"d\">Dia 3</span><p>Check-in de 10 minutos: conversas atendidas, tempo de resposta, o que ele mudaria.</p></div><div class=\"passo\"><span class=\"d\">Dia 5</span><p>Relatório parcial com números do painel.</p></div><div class=\"passo\"><span class=\"d\">Dia 6</span><p>Proposta: plano, IA e condição de pagamento (só o que o Felipe liberou).</p></div><div class=\"passo\"><span class=\"d\">Dia 7</span><p>Decisão. Fechou: link de pagamento (Pix ou boleto). Não fechou: perguntar o motivo e registrar.</p></div></div></section><section><h2>Mensagens prontas</h2><p class=\"sub\">Troque o que está entre colchetes. Números só do painel do Zap, nunca inventados.</p><details><summary>1. Primeira mensagem no WhatsApp</summary><div class=\"corpo\"><p class=\"sub\">Enviar uma por vez, a partir do Zap. Máximo de 10 por dia.</p><pre class=\"msg\" id=\"m1\">Oi, [nome], tudo bem? Aqui é [seu nome], da Dilon Tech. Vi que a [loja] anuncia carros no [portal ou Instagram]. A gente ajuda revendas a responder todo contato de comprador na hora, inclusive à noite e no fim de semana, com a equipe inteira no mesmo WhatsApp da loja. Posso te mostrar em 15 minutos, com o estoque da [loja]? Se não for um bom momento ou você preferir não receber mensagens, é só me avisar.</pre><button type=\"button\" data-copiar=\"m1\">Copiar mensagem</button></div></details><details><summary>2. Convite com dois horários</summary><div class=\"corpo\"><pre class=\"msg\" id=\"m2\">Combinado, [nome]. Consigo [dia] às [hora] ou [dia] às [hora]. Qual fica melhor? Só peço que você deixe à mão o link do site ou do estoque da loja, que eu já deixo carregado antes da conversa.</pre><button type=\"button\" data-copiar=\"m2\">Copiar mensagem</button></div></details><details><summary>3. Vídeo do dia 5</summary><div class=\"corpo\"><pre class=\"msg\" id=\"m3\">[nome], gravei 40 segundos de como ficaria o atendimento de um dos carros da [loja]. Se quiser ver, é só dizer que eu mando.</pre><button type=\"button\" data-copiar=\"m3\">Copiar mensagem</button></div></details><details><summary>4. Encerramento do dia 14</summary><div class=\"corpo\"><pre class=\"msg\" id=\"m4\">Vou parar de te chamar por aqui, [nome]. Se um dia quiser testar o atendimento por 7 dias sem custo, é só me escrever. Sucesso com as vendas!</pre><button type=\"button\" data-copiar=\"m4\">Copiar mensagem</button></div></details><details><summary>5. Boas-vindas ao teste (dia 0)</summary><div class=\"corpo\"><pre class=\"msg\" id=\"m5\">Bem-vindo, [nome]! Seu teste de 7 dias começou. Em até 2 dias deixo o estoque, o site e o WhatsApp da [loja] funcionando. Preciso de: o link do site ou a planilha do estoque, o número de WhatsApp da loja, e o nome e telefone de cada vendedor. Qualquer dúvida, é só chamar por aqui.</pre><button type=\"button\" data-copiar=\"m5\">Copiar mensagem</button></div></details><details><summary>6. Check-in do dia 3</summary><div class=\"corpo\"><p class=\"sub\">[X] e [Y] vêm do painel do Zap. Sem número real, não mande esta mensagem.</p><pre class=\"msg\" id=\"m6\">[nome], passando para ver como está indo. Nesses 3 dias o atendimento respondeu [X] conversas, [Y] delas fora do horário da loja. Tem alguma coisa que você mudaria na forma de responder?</pre><button type=\"button\" data-copiar=\"m6\">Copiar mensagem</button></div></details><details><summary>7. Proposta no dia 6</summary><div class=\"corpo\"><p class=\"sub\">Condição de pagamento antecipado só se o Felipe tiver liberado.</p><pre class=\"msg\" id=\"m7\">[nome], amanhã termina seu teste. Pelo que vimos: [números reais do painel]. Para continuar, o plano [Garagem/Revenda/Revenda+] fica R$ [valor] por mês, [com/sem] Vendedor IA de R$ [valor]. Posso mandar o link de pagamento?</pre><button type=\"button\" data-copiar=\"m7\">Copiar mensagem</button></div></details><details><summary>8. Teste que não fechou (dia 7)</summary><div class=\"corpo\"><pre class=\"msg\" id=\"m8\">Sem problema, [nome]. Posso te perguntar o que faltou para continuar? Isso me ajuda a melhorar. Se mudar de ideia, é só me chamar.</pre><button type=\"button\" data-copiar=\"m8\">Copiar mensagem</button></div></details></section><section><h2>Objeções frequentes</h2><details><summary>\"Já uso AutoCerto ou Boom\"</summary><div class=\"corpo\"><p>Ótimo, não precisa trocar. A Dilon entra no atendimento do WhatsApp, no CRM e na IA, e quem quiser migrar o estoque também, a gente faz junto. Quem emite nota fiscal e Renave no sistema atual continua com ele.</p><p class=\"sub\">Se citarem a promoção da AutoCerto (pacote completo com IA a R$ 1.054,50 a partir de 2027): reconhecer que é uma boa oferta para quem quer tudo num lugar só, e voltar para o que é nosso: teste grátis de 7 dias, sem fidelidade, implantação feita por nós, suporte direto. Não falar mal do concorrente nem entrar em disputa de preço.</p></div></details><details><summary>\"Tenho medo de bloquearem meu WhatsApp\"</summary><div class=\"corpo\"><p>É um medo justo. A conexão é pelo número da loja, lido por QR Code, e nenhuma ferramenta assim garante zero risco. Por isso a IA só responde quem escreve para a loja, o primeiro contato é sempre de uma pessoa e não fazemos disparo em massa.</p><p class=\"sub\">Texto sujeito à aprovação do Felipe antes do primeiro uso.</p></div></details><details><summary>\"Cliente de carro não gosta de robô\"</summary><div class=\"corpo\"><p>Ninguém gosta de menu \"digite 1\". A IA conversa com os dados reais do carro e passa para o vendedor quando o cliente quer negociar ou marcar visita. Nos 2 primeiros dias uma pessoa aprova cada resposta, para o dono ver como ela fala.</p></div></details><details><summary>\"Está caro\"</summary><div class=\"corpo\"><p>Comparar com um comprador que mandou mensagem à noite e comprou na loja que respondeu primeiro. Se o orçamento está apertado, o Garagem é R$ 397 e a IA entra depois, quando fizer sentido.</p></div></details><details><summary>\"Vou pensar\" ou \"preciso falar com meu sócio\"</summary><div class=\"corpo\"><p>Perguntar o que falta para decidir e oferecer o teste de 7 dias, que não custa nada. Marcar uma conversa curta com o sócio presente. Registrar o motivo no CRM.</p></div></details></section>";

export const HTML_MARKETING = "<section class=\"painel\"><h2>Posicionamento em uma frase</h2><p style=\"font-family:var(--font-display);font-size:1.05rem;font-weight:600;margin:8px 0\">Dilon Motors é o WhatsApp da loja com CRM e vendedor de IA para revendas de carros: nenhum comprador fica sem resposta, e o dono enxerga tudo.</p><p class=\"sub\">Para quem: revendas independentes de 15 a 70 carros, com 2 a 6 vendedores e anúncios em portais ou Instagram. Começar por Duque de Caxias, Intendente Magalhães, Nova Iguaçu e Niterói.</p><p class=\"sub\">Nunca usar: \"preço 40% a 72% menor\", \"API oficial\", \"garantimos vendas\", nome de loja de terceiros, número sem fonte.</p></section><section class=\"painel\"><h2>Grade da semana (4 publicações)</h2><div class=\"rolavel\"><table><thead><tr><th>Dia</th><th>O que sai</th><th>Pronto quando</th></tr></thead><tbody><tr><td>Segunda</td><td>Não publica. Gravar em lote (2h30) e escrever as legendas da semana.</td><td>4 vídeos ou carrosséis prontos</td></tr><tr><td>Terça</td><td>Reel: resultado do teste de atendimento (loja sem nome): quanto tempo levou para responder uma pergunta feita às 20h.</td><td>Só com dado real anotado na semana</td></tr><tr><td>Quarta</td><td>Carrossel: \"3 erros ao atender lead no WhatsApp pessoal do vendedor\".</td><td>Capa com até 6 palavras</td></tr><tr><td>Quinta</td><td>Reel de tela: a IA respondendo um comprador à noite, com estoque de demonstração. Escrever na tela \"demonstração\".</td><td>Sem corte, até 45 segundos</td></tr><tr><td>Sexta</td><td>Reel de prova: cliente contando o resultado (só com autorização por escrito) ou balanço de uma semana de teste com números do painel.</td><td>Autorização guardada</td></tr><tr><td>Sábado</td><td>3 stories: enquete ou pergunta para lojistas.</td><td>-</td></tr></tbody></table></div></section><section class=\"painel\"><h2>Banco de pautas</h2><ul class=\"simples\"><li>Quanto vale um lead respondido em 1 minuto e um respondido no dia seguinte (usar só dado público ou do painel).</li><li>Rodízio de vendedores: como acabar com lead parado sem brigar com a equipe.</li><li>Por que o histórico de conversas tem que ficar na loja, não no celular do vendedor.</li><li>As 4 métricas que o dono confere às 18h: tempo de resposta, leads parados, visitas agendadas, origem da venda.</li><li>Como a IA filtra curioso de comprador com entrada e carro de troca antes de chamar o vendedor.</li><li>Como importar o estoque do site atual em minutos, sem recadastrar carro.</li><li>Perguntas que todo comprador faz (km, entrada, troca, financiamento) e como responder em 30 segundos.</li><li>Rotina de um dono de revenda que fecha mais, em 5 passos.</li><li>Bastidor do teste de 7 dias: o que acontece do dia 1 ao dia 7.</li><li>Mito ou verdade sobre IA no atendimento de carros.</li></ul></section><section class=\"painel\"><h2>Do comentário ao teste</h2><div class=\"passos\"><div class=\"passo\"><span class=\"d\">1</span><p>Todo vídeo termina com: \"Comente TESTE que eu te mando o link para conversar com a IA como se fosse comprar um carro.\"</p></div><div class=\"passo\"><span class=\"d\">2</span><p>No Direct: entregar o link do teste na hora.</p></div><div class=\"passo\"><span class=\"d\">3</span><p>Uma pergunta só: \"Hoje quantos carros você tem no estoque e quantos vendedores atendem no WhatsApp?\"</p></div><div class=\"passo\"><span class=\"d\">4</span><p>Convite: demonstração ao vivo de 20 minutos, com dois horários.</p></div></div><p class=\"sub\" style=\"margin-top:8px\">O link do teste só pode ser enviado depois do Felipe liberar o número de demonstração.</p></section><section class=\"painel\"><h2>Perfis</h2><div class=\"grade2\"><div><h3>@dilonmotors (revendas)</h3><p class=\"sub\">4 publicações por semana. Bio sugerida:</p><pre class=\"msg\" id=\"b1\">Dilon Motors | WhatsApp, CRM e IA para revendas\nResponda todo lead, até à noite\nTeste a nossa IA: comente TESTE\ndilontech.com.br/veiculos</pre><button type=\"button\" data-copiar=\"b1\">Copiar bio</button><p class=\"sub\" style=\"margin-top:8px\">Destaques: Testar IA, Por dentro, Casos reais, Planos, Sobre.</p></div><div><h3>@dilontech (PMEs)</h3><p class=\"sub\">2 publicações por semana, com Dilon Zap e IA para empresas que vendem pelo WhatsApp. Bio sugerida:</p><pre class=\"msg\" id=\"b2\">Dilon Tech | WhatsApp e IA comercial\nEquipe inteira no mesmo número, com funil\nCalcule quanto sua empresa perde no WhatsApp\ndilontech.com.br</pre><button type=\"button\" data-copiar=\"b2\">Copiar bio</button></div></div></section><section class=\"painel\"><h2>Regras de conteúdo</h2><ul class=\"simples\"><li>Número só com fonte: painel do Zap ou dado público citado.</li><li>Demonstração sempre marcada como demonstração.</li><li>Depoimento e imagem de cliente só com autorização escrita, guardada fora do Instagram.</li><li>Não citar concorrente pelo nome nem comparar preço em público.</li><li>Capa com até 6 palavras, alto contraste. Legenda curta, uma chamada só.</li><li>Vídeo gravado com luz natural e microfone de lapela, roupa lisa.</li><li>Medir conversas iniciadas, não curtidas.</li></ul></section>";

export const HTML_POSVENDA = "<section class=\"painel\"><h2>Implantação (dia 1 do teste)</h2><p class=\"sub\">Quem faz: Felipe. Marcar tudo antes de dizer ao dono que está no ar.</p><ul class=\"simples\"><li>Estoque importado e conferido (placa, km, preço, fotos). Carro sem km real não entra para venda.</li><li>Site da loja no ar e abrindo as páginas dos carros.</li><li>WhatsApp da loja conectado e a conversa chegando no Inbox.</li><li>Logins de todos os vendedores criados e testados.</li><li>Roteiro da IA com horário da loja, regras de troca e de financiamento. Modo sugerir ligado.</li><li>Rodízio de vendedores configurado e combinado com a equipe.</li><li>Portais: só se a loja vai migrar, depois da lista de conferência do Felipe. Hoje NaPista e OLX. Webmotors não prometer.</li></ul></section><section class=\"painel\"><h2>Régua depois do pagamento</h2><div class=\"passos\"><div class=\"passo\"><span class=\"d\">Dia 1</span><p>Mensagem de boas-vindas e confirmação de que tudo está no ar.</p></div><div class=\"passo\"><span class=\"d\">Dia 7</span><p>Primeira cobrança conferida. Perguntar como foi a primeira semana.</p></div><div class=\"passo\"><span class=\"d\">Dia 14</span><p>Revisão de 15 minutos com o dono: conversas atendidas fora do horário, ajustes nos textos da IA. É a principal defesa contra cancelamento cedo.</p></div><div class=\"passo\"><span class=\"d\">Dia 21 a 30</span><p>Quando houver resultado concreto, pedir depoimento (mensagem abaixo). Só publicar com autorização escrita.</p></div><div class=\"passo\"><span class=\"d\">Dia 30</span><p>Balanço com números do painel. Quem está sem IA recebe a oferta com o relatório das mensagens que chegaram depois das 18h.</p></div><div class=\"passo\"><span class=\"d\">Dia 60</span><p>Pedir indicação (benefício a decidir pelo Felipe).</p></div><div class=\"passo\"><span class=\"d\">Dia 90</span><p>Conversa de renovação. Oferecer o plano trimestral, se o Felipe liberou.</p></div></div></section><section class=\"painel\"><h2>Sinais de alerta (ligar no mesmo dia)</h2><ul class=\"simples\"><li>7 dias sem ninguém entrar no Zap.</li><li>Nenhum contato processado nos últimos 7 dias.</li><li>Vendedores voltaram a atender pelo celular pessoal.</li><li>Pagamento atrasado.</li><li>Reclamação sobre resposta da IA.</li><li>O dono pergunta como cancelar.</li></ul></section><section class=\"painel\"><h2>O Luiz passa para o Felipe</h2><ul class=\"simples\"><li>Pedido de desconto, mudança de plano ou de contrato.</li><li>Qualquer problema técnico (WhatsApp desconectou, IA respondeu errado, anúncio fora do ar).</li><li>Reclamação ou cliente irritado.</li><li>Pergunta sobre algo que não está nesta página. Melhor dizer \"vou confirmar e te respondo hoje\".</li></ul></section><section><h2>Mensagens prontas</h2><details><summary>Pedido de depoimento (dia 21 a 30)</summary><div class=\"corpo\"><p class=\"sub\">Mandar só depois de existir um resultado real para a loja.</p><pre class=\"msg\" id=\"p1\">[nome], você topa gravar um vídeo de 30 segundos no celular contando como era o atendimento antes e o que mudou? Só publicamos com a sua autorização por escrito, e você pode pedir para retirar quando quiser.</pre><button type=\"button\" data-copiar=\"p1\">Copiar mensagem</button></div></details><details><summary>Autorização por escrito (guardar)</summary><div class=\"corpo\"><pre class=\"msg\" id=\"p2\">Autorizo a Dilon Tech a usar meu nome, o nome da loja, minha imagem e a frase abaixo no site e nas redes sociais. Posso pedir a retirada a qualquer momento.\n\nFrase: [texto]\nNome: [nome]   Loja: [loja]   Data: [data]</pre><button type=\"button\" data-copiar=\"p2\">Copiar mensagem</button></div></details><details><summary>Balanço do dia 30</summary><div class=\"corpo\"><p class=\"sub\">Todos os números vêm do painel do Zap.</p><pre class=\"msg\" id=\"p3\">[nome], fechamos o primeiro mês. O atendimento respondeu [X] conversas, [Y] fora do horário da loja, e o tempo médio de resposta foi de [Z]. Posso te mostrar em 15 minutos o que dá para melhorar no mês que vem?</pre><button type=\"button\" data-copiar=\"p3\">Copiar mensagem</button></div></details><details><summary>Pedido de indicação (dia 60)</summary><div class=\"corpo\"><p class=\"sub\">Só usar a parte do benefício depois que o Felipe definir.</p><pre class=\"msg\" id=\"p4\">[nome], você conhece outro dono de loja que sofre com mensagem sem resposta? Se ele quiser testar, eu cuido da implantação como fiz com a sua. [Benefício: a decidir pelo Felipe]</pre><button type=\"button\" data-copiar=\"p4\">Copiar mensagem</button></div></details></section>";

export const IDS_DE_TAREFA = new Set(BLOCOS_DO_DIA.flatMap((b) => b.tarefas.map((t) => t.id)));
export const IDS_DE_CAMPO = new Set(CAMPOS_DO_DIA.map((c) => c[0]));
