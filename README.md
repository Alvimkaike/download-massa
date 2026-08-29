# ContentBatch

SaaS para descobrir, organizar e processar em lote conteúdos de perfis/canais
usando **somente** APIs e métodos oficialmente permitidos pelas plataformas,
para conteúdos que o usuário tenha autorização para processar.

## Status: FASE 6 concluída (Fases 1 a 5 preservadas)

- ✅ Estrutura de pastas modular (`src/app`, `src/providers`, `src/queue`,
  `src/workers`, `src/storage`, `src/auth`, `src/billing`, `src/types`).
- ✅ Autenticação (registro, login, logout, sessão via NextAuth + JWT,
  proteção de rotas via middleware, senha com bcrypt).
- ✅ Banco: schema Prisma completo (`User`, `Plan`, `Subscription`, `Usage`,
  `CreditTransaction`, `Profile`, `Platform`, `Content`, `Batch`, `Job`,
  `Download`, `Setting`, `Notification`).
- ✅ Layout com sidebar, dark/light mode preparado, dashboard com métricas
  reais (vazias até haver dados) e placeholders para as demais páginas.
- ✅ Contrato `Provider` + `MockProvider` para validar a arquitetura sem
  depender de nenhuma integração externa ainda.

## Como rodar localmente

```bash
cp .env.example .env      # configure DATABASE_URL, NEXTAUTH_SECRET etc.
npm install
npx prisma migrate dev --name init
npx prisma db seed
npm run dev      # servidor web
npm run worker   # em outro terminal: processo de worker (requer Redis rodando)
```

Crie uma conta em `/register` — o novo usuário já entra automaticamente no
plano Free.

- ✅ **Fase 2** — `/profiles`: colar URL, resolver via `Provider`, listar
  conteúdos descobertos, seleção com quantidade/critério/filtros/preview.
- ✅ **Fase 3** — Batch + Queue (Redis/BullMQ) + Worker isolado + progresso
  em tempo real via SSE:
  - `src/queue/` — conexão Redis, fila `content-processing` com retry
    limitado (`attempts`) e backoff exponencial, `QueueEvents` para o SSE.
  - `src/workers/content-worker.ts` — processo separado (`npm run worker`)
    que valida, processa (com timeout) e conclui cada Job, respeitando
    pausa/cancelamento cooperativo entre etapas; nunca tenta infinitamente.
  - `src/services/batch-service.ts` — criar lote a partir da seleção,
    pausar, retomar, cancelar e repetir apenas os erros.
  - `/batches` (lista com ações) e `/batches/[id]` (progresso em tempo
    real via `EventSource`/SSE) e `/queue` (visão global dos Jobs ativos).
  - O botão "Criar lote" em `/profiles/[id]` agora cria o Batch de verdade
    e redireciona para o acompanhamento em tempo real.

- ✅ **Fase 4** — histórico, storage e deduplicação:
  - `src/storage/` — contrato `StorageProvider`, `LocalStorageProvider`
    (grava em `STORAGE_LOCAL_PATH`), `registry.ts` (troca de driver via
    `STORAGE_DRIVER`, pronto para S3/R2 futuramente) e `naming.ts`
    (sanitização de nomes/segmentos, template configurável do usuário,
    proteção contra path traversal validada duas vezes).
  - `GET /api/downloads/[...key]` — serve o arquivo local validando que a
    chave pertence ao usuário autenticado.
  - `src/services/dedup-service.ts` — checagem de hash como proteção
    adicional (além de ID oficial/URL normalizada, já vindos da Fase 2) e
    `markContentForReprocessing` para o botão "Processar novamente".
  - `src/services/notification-service.ts` — cria `Notification` ao
    concluir/falhar um Job ou concluir um Batch, respeitando
    `Setting.notifyOnComplete`/`notifyOnError`.
  - `/history` — lista real de `Download`s com filtros por perfil/data,
    tamanho total, formato/qualidade e botão "Processar novamente".
  - Sino de notificações (`NotificationBell`) inserido no layout
    autenticado sem alterar o `Sidebar` existente.

- ✅ **Fase 5** — monitoramento de perfis:
  - `src/lib/rate-limiter.ts` — janela fixa por minuto via Redis, chave por
    plataforma, usando `Platform.rateLimitPerMinute` — nunca excede o
    limite configurado.
  - `src/queue/monitor-queue.ts` — fila `profile-monitoring` com **job
    repetível por perfil** (`jobId` estável), sem polling agressivo:
    intervalo mínimo de 15 min, controlado por `monitorIntervalMin`.
  - `src/workers/monitor-worker.ts` — novo worker (adicionado a
    `src/workers/index.ts` junto do worker de conteúdo).
  - `src/services/monitor-service.ts` — `checkProfileForNewContent`:
    respeita o rate limit (se atingido, apenas pula a execução atual em
    vez de insistir), descobre conteúdo via `Provider`, filtra o que é
    realmente novo em relação a `lastKnownContentAt`, limita a
    `monitorMaxNewItems`, notifica o usuário e, se
    `monitorAutoProcess` estiver ligado, cria um lote automaticamente.
  - `PATCH /api/profiles/[id]` (editado, não reescrito) agenda/cancela o
    monitoramento automaticamente ao ligar/desligar `isMonitored`.
  - `POST /api/profiles/[id]/check-now` — checagem manual avulsa, sem
    afetar o agendamento periódico.
  - `/profiles` (editado) — mostra status "monitoramento ativo", data do
    último conteúdo conhecido e botão "Verificar agora".

- ✅ **Fase 6** — planos, créditos e billing:
  - `src/services/billing-service.ts` — saldo de créditos por período de
    assinatura (`getCreditBalance`), uso mensal de conteúdo
    (`getMonthlyContentUsage`), checagens `assertCanProcess` (créditos +
    limite mensal) e `assertCanMonitorMoreProfiles` (limite de perfis
    monitorados), débito seguro `tryConsumeCredits` que **recalcula o
    saldo antes de debitar e nunca deixa ficar negativo**, e
    `changeUserPlan` (troca imediata — gateway de pagamento
    permanece abstraído, `paymentProviderRef` fica pronto para uso
    futuro).
  - `createBatch` (editado) agora chama `assertCanProcess` antes de criar
    o lote; a API de Batches traduz `InsufficientCreditsError` → 402 e
    `PlanLimitExceededError` → 403.
  - `PATCH /api/profiles/[id]` (editado) chama `assertCanMonitorMoreProfiles`
    antes de ligar o monitoramento.
  - **Worker** (editado): aguarda cooperativamente se a concorrência do
    plano (`maxConcurrency`) já está no limite antes de processar; ao
    concluir, debita crédito com `tryConsumeCredits` — se não houver
    saldo, o Job vai para `FAILED` com mensagem clara em vez de concluir
    sem cobrar.
  - `GET /api/plans`, `GET /api/billing`, `POST /api/billing/change-plan`,
    `GET /api/billing/credits`.
  - `/billing` — plano atual, barra de uso mensal, saldo de créditos,
    cards dos planos (com preços editáveis pelo admin no banco) para
    upgrade/downgrade, e histórico de consumo.
  - `/dashboard` (editado) ganhou o card "Créditos" reaproveitando o
    mesmo serviço.

## Próximas fases (não implementadas ainda, por decisão de escopo)

- **Fase 7** — painel `/admin` completo.

Cada fase será entregue isoladamente, com verificação de build/TypeScript
antes de avançar para a próxima, conforme a estratégia de desenvolvimento
definida no briefing.

## Compliance

No cadastro, o usuário é informado: uso permitido apenas para conteúdos
próprios ou autorizados, sob sua responsabilidade quanto a direitos
autorais, privacidade e termos das plataformas. O sistema **não** implementa
bypass de login/CAPTCHA/DRM/paywall, evasão anti-bot ou uso de APIs privadas
obtidas por engenharia reversa — plataformas sem método oficial permitido
retornam `UNAVAILABLE`.
