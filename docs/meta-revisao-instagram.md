# Revisão do app Dilon Zap na Meta — pacote para Instagram

App: **Dilon Zap** (ID 991836220232854) · Login do Facebook para Empresas (login unificado) · Webhook `https://zap.dilontech.com.br/api/instagram/webhook`

Os textos que vão para a Meta estão em inglês (os revisores trabalham em inglês). As notas para você estão em português.

---

## 0. Antes de enviar (checklist — nesta ordem)

1. **Verificação da empresa** (Configurações do app > Básico ou Central de Segurança da Meta Business). Dilon Tech precisa estar verificada com CNPJ e documento. Sem isso o acesso avançado costuma ser recusado.
2. **Dados do app completos** em Configurações do app > Básico:
   - Política de privacidade `https://zap.dilontech.com.br/privacidade`
   - Termos `https://zap.dilontech.com.br/termos`
   - Exclusão de dados: troque para `https://zap.dilontech.com.br/exclusao-de-dados` (hoje está com `http://`)
   - Ícone do app 1024×1024 (hoje está vazio) e categoria
   - Domínio do app: `zap.dilontech.com.br`
3. **Conta de teste para o revisor** no Zap (veja a seção 4). Crie o usuário você mesmo; eu não crio contas nem coloco senha neste arquivo.
4. **Vídeo de demonstração** gravado conforme o roteiro da seção 3. É o item que mais reprova pedido.
5. **Peça só as permissões que o Zap usa hoje** (seção 1). A Meta recusa permissão pedida sem uso demonstrável no vídeo.

---

## 1. Permissões a solicitar (acesso avançado)

| Permissão | Pedir agora? | Motivo |
|---|---|---|
| `instagram_basic` | Sim | Ler id, @username e nome da conta profissional conectada e o perfil de quem escreve (nome/@). |
| `instagram_manage_messages` | Sim | Receber DMs no painel e responder dentro da janela de 24 h. É o objetivo da integração. |
| `pages_show_list` | Sim | Necessária no login unificado para a Meta listar a Página ligada ao Instagram e o Zap descobrir a conta escolhida pelo usuário. |
| `instagram_manage_comments` | **Não, ainda** | O Zap ainda **não** recebe nem responde comentários. Peça quando essa função existir e puder ser mostrada em vídeo. |
| `instagram_content_publish`, `ads_management`, `ads_read`, `business_management` | **Não** | Não são usadas. Remova da configuração se não precisar (a Meta olha o uso). |

Notas:
- Hoje a configuração `1684570056412107` tem `instagram_basic`, `instagram_manage_messages` e `pages_show_list`. Mantenha só essas.
- Recursos (features) a pedir junto: acesso a **Instagram messaging webhooks** (`messages`).

---

## 2. Textos de justificativa (colar em cada campo da Meta)

### Descrição geral do app (App description / "How will your app use Meta APIs")

> Dilon Zap is a customer-service and sales inbox used by small businesses in Brazil (for example, car dealerships). A business connects its own Instagram professional account through Facebook Login for Business. Direct messages that customers send to the business Instagram account appear in a shared inbox inside Dilon Zap, where the business's authorized employees read and reply to them. Dilon Zap only accesses the Instagram account that the business owner explicitly selects in the Meta login dialog, and only uses the data to show and answer the business's own customer conversations.

### instagram_basic

> Dilon Zap uses instagram_basic to read the id, username and name of the Instagram professional account that the business owner connects, so the connected account (for example, "@salesautomoveis") is shown on the connection screen, and to read the name and username of the person who sent a direct message, so employees can identify who they are talking to in the inbox. We do not use this data for advertising, profiling or sharing with third parties.

### instagram_manage_messages

> Dilon Zap uses instagram_manage_messages to (1) receive, through the Instagram webhook (messages field), the direct messages that customers send to the connected business account and display them in the business's inbox, and (2) send replies that the business's employees type in the inbox, only to customers who messaged the business and only within the 24-hour standard messaging window. Messages are stored in the business's own workspace and are visible only to its authorized users. We do not send unsolicited or promotional messages.

### pages_show_list

> With Facebook Login for Business, the Instagram professional account is linked to a Facebook Page. Dilon Zap requests pages_show_list only so Meta can show the business owner the list of Pages/Instagram accounts they manage, and so Dilon Zap can identify the Instagram account the owner selected. We do not read Page content, post to Pages or manage Page settings.

### Como os dados são tratados (Data handling questions)

- Dados coletados: conta do Instagram conectada (id, @, nome), mensagens diretas recebidas e enviadas, nome/@ de quem escreve.
- Finalidade: atendimento ao cliente do próprio negócio. Sem publicidade, sem venda de dados, sem compartilhamento com terceiros (exceto provedores de infraestrutura que hospedam o serviço).
- Retenção: enquanto a conta estiver conectada; o usuário pode desconectar a qualquer momento no Zap (botão **Desconectar**) e pedir a exclusão pelos canais da página de exclusão de dados.
- Credenciais: o token de acesso é guardado cifrado no servidor.
- Exclusão de dados: `https://zap.dilontech.com.br/exclusao-de-dados`.

---

## 3. Roteiro do vídeo de demonstração (screencast)

Regras da Meta: gravar a tela inteira, em inglês (legendas ou texto na tela em inglês, voz opcional), 2 a 5 minutos, mostrando o **login real** pela Meta e o **uso de cada permissão**. Resolução legível. Use um navegador limpo (aba anônima).

1. **Abertura (10 s).** Texto na tela: "Dilon Zap — Instagram inbox for businesses". Mostre `zap.dilontech.com.br` e faça login com a conta de teste.
2. **Conexão (40 s).** Vá em Veículos > Instagram. Clique em **Conectar Instagram**. Mostre o diálogo da Meta inteiro, com as três etapas: escolha da conta do Instagram, a lista de permissões ("Acessar o perfil e os posts…", "Gerenciar e acessar mensagens…", "Mostrar uma lista das Páginas…") e o botão Salvar. Selecione a conta de teste.
3. **Conta conectada (10 s).** Mostre a tela do Zap com a mensagem "Instagram conectado" e o @ da conta. Aponte que isso usa `instagram_basic` e `pages_show_list`.
4. **Recebendo (40 s).** Em um celular (grave a tela do celular ao lado, ou um segundo vídeo), envie uma DM de uma conta de cliente para a conta conectada. Mostre a mensagem chegando no Zap com o nome e @ de quem escreveu. Legenda: "instagram_manage_messages — receive DM via webhook" e "instagram_basic — sender name and username".
5. **Respondendo (40 s).** No Zap, digite a resposta e envie. Mostre a resposta chegando no Instagram do cliente. Legenda: "instagram_manage_messages — send reply within 24h window".
6. **Desconectar (15 s).** Clique em **Desconectar** e mostre que a conta sai do Zap. Mostre rapidamente a página `zap.dilontech.com.br/exclusao-de-dados` e a política de privacidade.
7. **Fechamento (5 s).** Texto: "Data is used only to serve the business's own customers."

Importante: a conta que envia a DM precisa ter função no app (administrador, desenvolvedor ou testador do Instagram) **durante a gravação**, porque o app ainda está em acesso padrão.

---

## 4. Instruções de teste para o revisor (colar em "Notes for reviewer")

> **How to test Dilon Zap's Instagram integration**
>
> 1. Open https://zap.dilontech.com.br and sign in with the test account: **email:** `<<preencher: usuário de teste>>` · **password:** `<<preencher>>`.
> 2. In the left menu open **Veículos** (Vehicles), then the **Instagram** tab.
> 3. Click **Conectar Instagram** (Connect Instagram). Meta's login dialog opens. Choose the test Instagram professional account `<<preencher: @conta_de_teste>>` and continue until the confirmation screen. You return to Dilon Zap, which shows "Instagram conectado" and the account name.
> 4. From another Instagram account, send a direct message to `<<@conta_de_teste>>`. The message appears in the Instagram tab within seconds, with the sender's name and username.
> 5. Select the conversation, type a reply and send it. The reply is delivered to the sender's Instagram inbox (it is only allowed within 24 hours after the customer's last message).
> 6. Click **Desconectar** (Disconnect) to remove the connection.
>
> Instagram professional test account: `<<preencher se for compartilhar a conta de teste>>` (it is added as an Instagram Tester on the app).
> Webhook callback: https://zap.dilontech.com.br/api/instagram/webhook (field: messages).

Para o revisor conseguir testar, adicione a conta de teste do Instagram como **Testador do Instagram** e deixe o usuário de teste do Zap criado, com acesso só à loja de teste.

---

## 5. Ordem de envio e prazos (expectativa)

1. Verificação da empresa: pode levar de 2 a 10 dias úteis.
2. Enviar a Revisão do app com as 3 permissões da seção 1 e o vídeo: a Meta costuma responder em alguns dias; rejeições pedem ajuste e novo envio.
3. Depois da aprovação do acesso avançado, o webhook passa a entregar DMs de qualquer cliente, não só de contas com função no app.
4. Comentários (`instagram_manage_comments`) e o vendedor IA no Instagram: só depois que existirem no produto; pedir em uma segunda revisão.

## 6. Motivos comuns de reprovação a evitar

- Vídeo que não mostra a tela de login da Meta ou que corta a seleção da conta.
- Permissão pedida sem aparecer em uso no vídeo.
- Política de privacidade que não cita Instagram/Meta ou não tem formas de contato e exclusão de dados (as páginas atuais já cobrem isso).
- Revisor sem acesso para testar (usuário/senha errados ou conta sem função no app).
- URL de exclusão de dados com `http://` ou que não abre.
