# ZIPMOTOS — Sistema de gestão de aluguel de motos

App full-stack em **TanStack Start (React 19 + Vite)** com SSR, e backend em **Supabase**
(Postgres + Auth + Storage + RLS). Hoje o backend é provido pelo **Lovable Cloud**, que é
um Supabase gerenciado por baixo dos panos.

Este documento explica **como subir o backend de forma independente** (fora do Lovable),
com todas as variáveis de ambiente, migrations e o passo a passo de provisionamento — seja
no **Supabase gerenciado** ou em uma alternativa **autohospedada mais econômica**.

> Para apenas rodar o app localmente, pule para [Rodar localmente](#5-rodar-localmente).

---

## Índice

1. [Arquitetura](#1-arquitetura)
2. [Variáveis de ambiente (referência completa)](#2-variáveis-de-ambiente-referência-completa)
3. [Qual backend escolher (custo)](#3-qual-backend-escolher-custo)
4. [Subir o backend no Supabase (passo a passo)](#4-subir-o-backend-no-supabase-passo-a-passo)
5. [Rodar localmente](#5-rodar-localmente)
6. [Deploy do frontend](#6-deploy-do-frontend)
7. [Alternativa econômica: Supabase autohospedado](#7-alternativa-econômica-supabase-autohospedado)
8. [Checklist de migração para fora do Lovable](#8-checklist-de-migração-para-fora-do-lovable)

---

## 1. Arquitetura

```
Browser ──► TanStack Start (SSR, Cloudflare Workers)
              │
              ├─ client.ts ............ supabase-js c/ chave pública (RLS do usuário)
              ├─ auth-middleware.ts ... valida Bearer token em server functions
              └─ client.server.ts ..... supabase-js c/ service_role (admin, bypassa RLS)
                                          │
                                          ▼
                                   Supabase (Postgres + Auth + Storage)
```

**O backend é 100% Supabase.** O código usa: `supabase-js`, RLS, Storage e a Admin API
(`auth.admin.inviteUserByEmail`, `listUsers`, etc.). Por isso, trocar o Supabase por outra
ferramenta **não é um drop-in** — veja a [seção 3](#3-qual-backend-escolher-custo).

### O que existe no banco (tudo versionado em `supabase/migrations/`)

| Recurso | Detalhe |
|---|---|
| Tabelas | `motos`, `locatarios`, `contratos`, `cobrancas`, `vistorias`, `vistoria_fotos`, `ocorrencias`, `config_locador`, `lancamentos_financeiros`, `user_roles`, `audit_log` |
| Enum | `app_role` = `admin` \| `staff` |
| Funções (SECURITY DEFINER) | `has_role(uuid, app_role)`, `has_app_access(uuid)` — usadas nas policies de RLS |
| Trigger | `on_auth_user_created_grant_admin` → **o primeiro usuário vira `admin`** (enquanto não existir nenhum admin); os demais entram sem papel e recebem `admin`/`staff` por convite |
| Storage | bucket **privado** `vistorias` (fotos de vistoria), com policies por papel |
| Segurança | RLS habilitado em todas as tabelas; auditoria via `audit_log`; soft-delete |

As migrations têm nome `<timestamp>_*.sql` e são aplicadas **em ordem cronológica**. Aplicar
todas, da primeira à última, reconstrói o backend inteiro do zero em qualquer Postgres do
Supabase (gerenciado ou autohospedado).

---

## 2. Variáveis de ambiente (referência completa)

São **dois grupos**: as públicas (`VITE_*`, embutidas no bundle do navegador) e as de
servidor (lidas via `process.env` em SSR / server functions — **nunca** vão para o cliente).

| Variável | Escopo | Obrigatória | Usada em | Descrição |
|---|---|:---:|---|---|
| `VITE_SUPABASE_URL` | público (client) | ✅ | `client.ts` | URL do projeto, ex. `https://xxxx.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | público (client) | ✅ | `client.ts` | Chave **anon/publishable** (respeita RLS) |
| `VITE_SUPABASE_PROJECT_ID` | público (client) | ✅ | metadados | Ref do projeto, ex. `xxxx` |
| `SUPABASE_URL` | **servidor** | ✅ | `client.server.ts`, `auth-middleware.ts` | Mesma URL acima (lado servidor) |
| `SUPABASE_PUBLISHABLE_KEY` | **servidor** | ✅ | `auth-middleware.ts` | Chave anon usada para validar o token do usuário |
| `SUPABASE_SERVICE_ROLE_KEY` | **servidor (secreto!)** | ✅¹ | `client.server.ts` | Chave **service_role**, bypassa RLS. Usada nas server functions de equipe/LGPD (convidar/remover usuário, papéis). |
| `SUPABASE_DB_URL` | só ferramentas | ⛔ opcional | migrations via `psql` | String de conexão Postgres. **Não** é lida pelo app. |

¹ Sem `SUPABASE_SERVICE_ROLE_KEY` o app sobe e o uso normal funciona, mas as telas de
**gestão de equipe** (convidar/remover usuário, trocar papel) e funções admin falham.

> ⚠️ **Nunca** exponha `SUPABASE_SERVICE_ROLE_KEY` no frontend nem em variáveis `VITE_*`.
> Ela ignora o RLS — vazá-la é dar acesso total ao banco.

### Onde definir cada uma

| Ambiente | Como |
|---|---|
| **Dev local** | arquivo `.env` na raiz (veja [`.env.example`](.env.example)) |
| **Cloudflare Workers (prod)** | `wrangler secret put NOME` para cada uma (ver [seção 6](#6-deploy-do-frontend)) |
| **Lovable Cloud (atual)** | editor Lovable → Cloud → Secrets (injetadas no runtime automaticamente) |

Exemplo de `.env` completo (dev local):

```dotenv
# Públicas (frontend)
VITE_SUPABASE_PROJECT_ID="xxxx"
VITE_SUPABASE_URL="https://xxxx.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="eyJ... (anon key)"

# Servidor (SSR / server functions)
SUPABASE_URL="https://xxxx.supabase.co"
SUPABASE_PUBLISHABLE_KEY="eyJ... (anon key)"
SUPABASE_SERVICE_ROLE_KEY="eyJ... (service_role key — SECRETA)"
```

Onde achar as chaves no Supabase: **Project Settings → API** → `Project URL`, `anon public`
e `service_role`. (No Lovable: Cloud → Secrets.)

---

## 3. Qual backend escolher (custo)

Como o app é construído inteiramente sobre a API do Supabase (Auth + RLS + Storage),
**a opção mais barata E sem reescrever código é continuar no Supabase**. Comparativo:

| Opção | Custo aprox. | Esforço | Observações |
|---|---|---|---|
| **Supabase Cloud — Free** | **US$ 0** | mínimo | 500 MB DB, 1 GB storage, ~50k usuários ativos/mês. Projeto **pausa após ~1 semana** sem uso. Ótimo para validar/MVP. |
| **Supabase Cloud — Pro** | **US$ 25/mês** | mínimo | Sem pausa, backups diários, mais limites. Recomendado em produção real. |
| **Supabase autohospedado (Docker em VPS)** | **~US$ 4–8/mês** (VPS) | médio/alto | Mesmo código e mesmas migrations. Mais barato em escala, mas **você opera backups, updates e SMTP**. Veja [seção 7](#7-alternativa-econômica-supabase-autohospedado). |
| Neon / PocketBase / Appwrite / outros | variável | **alto (reescrita)** | Exigiria reescrever auth, RLS, storage e as server functions. **Não recomendado** aqui — o ganho de custo não compensa o retrabalho. |

**Recomendação:**
- **Começar / orçamento apertado:** Supabase Cloud **Free**.
- **Produção:** Supabase Cloud **Pro** (US$ 25/mês) — melhor relação custo/manutenção.
- **Custo mínimo absoluto e quer administrar você mesmo:** **autohospedar** o Supabase num VPS barato (Hetzner, Contabo, etc.).

> Preços e limites mudam — confira [supabase.com/pricing](https://supabase.com/pricing).

---

## 4. Subir o backend no Supabase (passo a passo)

### Pré-requisitos
- Conta no [supabase.com](https://supabase.com)
- [Supabase CLI](https://supabase.com/docs/guides/local-development) instalado
  (`npm i -g supabase` ou via Scoop/Homebrew)

### 4.1 Criar o projeto
1. No dashboard do Supabase: **New project** → defina nome, **senha do banco** (guarde!) e região (use a mais próxima dos usuários, ex. `South America (São Paulo)`).
2. Anote em **Project Settings → API**: `Project URL`, `anon public` e `service_role`.

### 4.2 Aplicar as migrations (recria todo o schema, RLS, funções e bucket)

**Opção A — via CLI (recomendado):**
```bash
supabase login
supabase link --project-ref <SEU_PROJECT_REF>   # o ref está na URL do projeto
supabase db push                                 # aplica supabase/migrations em ordem
```

**Opção B — sem CLI (SQL Editor do dashboard):** abra **SQL Editor** e cole/execute o
conteúdo de cada arquivo de `supabase/migrations/`, **na ordem do nome** (eles começam com
timestamp, então é só seguir a ordem alfabética):

```
20260526010318_*.sql   ← tabelas base + bucket vistorias + RLS inicial
20260526011320_*.sql
20260526020739_*.sql   ← user_roles, has_role, trigger "novo usuário = admin"
20260526020803_*.sql
20260526021152_*.sql
20260526164602_*.sql
20260526164632_*.sql
20260526164654_*.sql
20260526165252_*.sql
20260608120000_rls_hardening_and_audit.sql   ← has_app_access + auditoria
20260608130000_soft_delete.sql
20260609100000_financeiro_fluxo_caixa.sql
20260611202325_*.sql
20260611202357_*.sql
20260611202435_*.sql
```

> ⚠️ **As 3 últimas migrations (`20260611202325/202357/202435`) são "re-sincronizações"
> do Lovable**: elas recriam políticas que já existem **sem `DROP ... IF EXISTS` antes**, e
> por isso **falham num banco totalmente limpo** (erro `policy ... already exists`). O estado
> final que elas pretendem já é atingido pelas migrations anteriores; o único conteúdo
> realmente novo delas são alguns `GRANT`s de tabela (`audit_log`, `lancamentos_financeiros`)
> e o `search_path` em `set_lancamento_created_by`. Se for aplicar do zero via CLI, ou aplique
> só essas partes novas, ou adicione `DROP POLICY IF EXISTS` nessas três antes do `db push`.

### 4.3 Conferir o Storage
As migrations já criam o bucket **`vistorias`** (privado) e suas policies. Confira em
**Storage** que ele existe e está como *Private*. Se precisar recriar manualmente:
```sql
insert into storage.buckets (id, name, public)
values ('vistorias', 'vistorias', false) on conflict (id) do nothing;
```

### 4.4 Criar o primeiro usuário admin
O trigger `on_auth_user_created_grant_admin` torna **o primeiro usuário** (criado enquanto
ainda não existe nenhum admin) automaticamente `admin`. Então basta criar o primeiro usuário:

- Dashboard → **Authentication → Users → Add user** → informe e-mail e senha e marque
  **Auto Confirm User**. Ao logar em `/login`, ele já terá papel `admin`.
- Os demais membros são adicionados pela tela de **Equipe** dentro do app (convite por
  e-mail), que usa a `service_role` e atribui o papel (`admin`/`staff`) explicitamente.

### 4.5 Configurar Auth (URLs e e-mail)
- **Authentication → URL Configuration:** defina **Site URL** (ex. `http://localhost:8080`
  em dev, ou a URL de produção) e adicione as URLs de redirect ao **allow-list** (o convite
  de equipe usa `redirectTo`). Sem isso, os links de convite/confirmação não funcionam.
- **Authentication → Emails/SMTP:** para enviar convites em produção, configure um SMTP
  próprio (ex. Resend, SendGrid). O SMTP padrão do Supabase tem limites baixos.

### 4.6 Preencher as variáveis e rodar
Coloque as chaves no `.env` (dev) ou nos secrets de produção (ver [seção 2](#2-variáveis-de-ambiente-referência-completa)) e siga a [seção 5](#5-rodar-localmente).

### (Opcional) Regenerar os tipos TypeScript
Se você alterar o schema, regenere `src/integrations/supabase/types.ts`:
```bash
supabase gen types typescript --project-id <SEU_PROJECT_REF> > src/integrations/supabase/types.ts
```

---

## 5. Rodar localmente

Pré-requisito: **[Bun](https://bun.sh)** instalado.

```bash
bun install          # instala dependências
# crie o .env (veja seção 2) com as chaves do seu projeto Supabase
bun run dev          # sobe o dev server em http://localhost:8080
```

Outros scripts: `bun run build` (build de produção), `bun run preview`, `bun run lint`.

---

## 6. Deploy do frontend

O projeto já vem configurado para **Cloudflare Workers** (veja [`wrangler.jsonc`](wrangler.jsonc)
e o plugin Cloudflare no Vite). Passos:

```bash
bun run build

# Defina os secrets no Worker (uma vez cada):
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_PUBLISHABLE_KEY
wrangler secret put SUPABASE_SERVICE_ROLE_KEY
# As VITE_* são embutidas no build — garanta que estavam no .env durante o `bun run build`.

wrangler deploy
```

> Alternativas de hospedagem do frontend (Node/Vercel/Netlify) também funcionam, pois é uma
> app TanStack Start padrão; ajuste o build/preset conforme a plataforma. As mesmas variáveis
> de ambiente da [seção 2](#2-variáveis-de-ambiente-referência-completa) se aplicam.

---

## 7. Alternativa econômica: Supabase autohospedado

Mesmo código, mesmas migrations, custo só do servidor. Resumo:

1. Suba um VPS barato (ex. Hetzner CX22, ~€4–5/mês) com Docker.
2. Use o stack oficial: <https://supabase.com/docs/guides/self-hosting/docker>
   ```bash
   git clone --depth 1 https://github.com/supabase/supabase
   cd supabase/docker
   cp .env.example .env      # gere ANON_KEY, SERVICE_ROLE_KEY, JWT_SECRET, senhas
   docker compose up -d
   ```
3. Aplique as migrations deste repo apontando para o Postgres do seu container
   (`supabase db push` com `SUPABASE_DB_URL`, ou via SQL).
4. No `.env` do app, use a URL pública do seu Supabase autohospedado e as chaves geradas no
   passo 2. As variáveis são exatamente as mesmas da [seção 2](#2-variáveis-de-ambiente-referência-completa).
5. Configure HTTPS (proxy reverso, ex. Caddy/Traefik) e SMTP para e-mails.

Trade-off: **mais barato**, porém **você assume backups, atualizações de segurança e
disponibilidade**. Para a maioria dos casos, Supabase Cloud Pro compensa o tempo economizado.

---

## 8. Checklist de migração para fora do Lovable

- [ ] Criar projeto Supabase (Cloud ou autohospedado)
- [ ] `supabase db push` (ou rodar as migrations em ordem no SQL Editor)
- [ ] Conferir bucket privado `vistorias`
- [ ] Criar 1º usuário (vira admin pelo trigger) via dashboard
- [ ] Authentication → Site URL + Redirect URLs
- [ ] Configurar SMTP (convites por e-mail)
- [ ] Preencher as 6 variáveis de ambiente (3 `VITE_*` + 3 de servidor)
- [ ] `bun install && bun run dev` para validar local
- [ ] Build + secrets + deploy (Cloudflare Workers ou outra plataforma)
- [ ] (Se mudou de projeto Supabase) atualizar `supabase/config.toml` → `project_id`
- [ ] Migrar dados existentes (export/import) se estava saindo do Lovable Cloud com dados
