# Rotina da equipe e acesso do atendente ao SDR (v1.124.0)

Tela **Rotina da equipe** (`/rotina`): o dia a dia de marketing, comercial e pós-venda da Dilon Tech. Cinco abas: Hoje
(checklist por horário, filtro Felipe/Luiz, números do fim do dia), Semana (placar e taxas entre etapas), Comercial,
Marketing e Pós-venda (textos e mensagens prontas com botão de copiar). A marcação é compartilhada: o que um marca, o outro
vê em até 20 segundos (a tela recarrega sozinha, só com a aba aberta).

## Justificativa da mudança de acesso (CLAUDE.md: regra de acesso exige texto e aprovação)

**Pedido do fundador (aprovado por escrito na conversa):** o Luiz Felipe, parceiro de marketing e prospecção, usa o SDR com
o perfil de **atendente**, sem ser dono nem super admin.

**O que mudou em `apps/web/lib/sdr/regras.ts`:** o SDR passou a ter três níveis.

| Nível | O que cobre | Quem |
|---|---|---|
| `ler` | ver fila, empresas, painel | dono, super admin, financeiro, **atendente** |
| `operar` | o trabalho do dia: registrar contato, resposta e nota, abrir o WhatsApp de uma abordagem **já aprovada**, enviar e-mail aprovado, corrigir dados da empresa, marcar como oportunidade, resultado em lote | dono, super admin, **atendente** |
| `escrever` | decidir: perfis, campanhas, importações, lista de bloqueio, IA, gerar/preparar/aprovar/rejeitar mensagens e o lote | dono e super admin |

O atendente **não** importa lista, não mexe na lista de bloqueio (risco de LGPD), não configura a IA (gasta orçamento), não
prepara nem aprova mensagem ou lote. Quem aprova o lote continua sendo o responsável.

**Alcance:** o SDR só existe nas empresas com o recurso `SDR` ligado (hoje só a Dilon Tech); a barreira
(`verificarAcessoSdr`) exige o recurso na empresa da sessão e lê o papel do banco, não do token. Nas outras empresas
nada muda. O item "SDR" do menu deixou de ser só para a gestão e aparece para qualquer papel nas empresas com o recurso.
Super admin continua sem acesso cross-tenant por aqui.

**O que o atendente ainda enxerga na Dilon Tech:** Inbox e contatos da empresa (inclusive conversas de clientes) e o
CRM. Isso não mudou nesta versão; é o que o perfil de atendente já via.

## Rotas e dados

- `GET /api/equipe/rotina?de=&ate=` (máx. 120 dias), `PUT /api/equipe/rotina/marca`, `PUT /api/equipe/rotina/numero`.
  Mesmo portão do SDR (`operar`), tudo filtrado pelo `tenantId` da sessão, corpo sem `tenantId` (400), tarefa e campo só
  de uma lista fixa (`lib/rotina/dados.ts`).
- Tabelas novas, **só aditivas** (sem enum, sem alteração de tabela existente): `RotinaMarca` e `RotinaNumero`.
  **Precisa de `prisma db push`** (cria 2 tabelas e 2 chaves estrangeiras para `Tenant`).
- Polling: uma consulta leve a cada 20 s por aba aberta (menos de 500 linhas), só com a aba visível.

## Funil do SDR no CRM (o que o código exige)

- O funil precisa se chamar exatamente **"Prospecção ativa"** (sem diferenciar maiúsculas) e não estar arquivado.
- A negociação nova entra na **primeira etapa** (menor posição), com origem "SDR" e a pessoa logada como responsável.
- O SDR só cria a negociação e escreve notas e tarefas; **as etapas seguintes são movidas à mão**.
- Ganha e perdida são status, não etapas. A negociação ganha com recorrência mensal alimenta o MRR.

## Testes

- `packages/ambiente-teste/test/sdr.test.ts`: a tabela de permissões agora cobre os três níveis.
- `apps/web/lib/rotina/regras.test-manual.ts`: datas, esquemas e período.
- Verificado com o app no ar e usuários reais de teste: o atendente lê e opera; recebe 403 em importar, criar campanha, bloqueio,
  IA, aprovar lote e preparar; empresa sem SDR recebe 403 na Rotina; uma empresa não vê marca nem número de outra.
