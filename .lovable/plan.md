## Objetivo

Preparar o backend do ZIPMOTOS e o portão de autenticação, **sem construir as telas de gestão** (motos, contratos, vistorias etc.) — isso fica para um próximo pedido.

## O que vou fazer

### 1. Habilitar Lovable Cloud
Cria o backend gerenciado (PostgreSQL + Auth + Storage) que o schema precisa.

### 2. Aplicar o schema via migration
Rodo o conteúdo do `01_schema_supabase.sql` como migration:
- Tabelas: `motos`, `locatarios`, `contratos`, `cobrancas`, `vistorias`, `vistoria_fotos`, `ocorrencias`
- Índices, checks e FKs do arquivo
- RLS habilitado em todas as tabelas, com política única "authenticated pode tudo" (modelo eu+equipe do seu SQL)
- Bucket privado `vistorias` no Storage + políticas de upload/leitura/delete para `authenticated`

Observação: como Lovable Cloud já gere `auth.users`, mantenho o modelo do SQL como está (sem `owner_id` por linha) — qualquer membro logado enxerga tudo, conforme você definiu.

### 3. Login e proteção de rotas
- Página `/login` com **e-mail + senha** (cadastro + entrada na mesma tela)
- Layout `_authenticated` que bloqueia rotas internas e redireciona para `/login`
- Listener de auth no root para invalidar cache em login/logout
- Página `/` provisória pós-login só com "Bem-vindo ao ZIPMOTOS" + botão Sair (placeholder até construirmos o dashboard)
- Confirmação de e-mail desativada para facilitar o uso interno da equipe (pode reativar depois)

### 4. Visual base
Aplico a paleta **Operacional escuro** (preto/grafite + laranja ember `#e85d3a` como destaque) nos tokens de `src/styles.css` para que as próximas telas já nasçam no tom certo.

## Fora de escopo (próximos pedidos)
- CRUDs de motos, locatários, contratos
- Geração automática de cobranças semanais
- Vistorias com upload de fotos
- Ocorrências (manutenção/multas)
- Dashboard com indicadores

## Detalhes técnicos
- Stack: TanStack Start + Lovable Cloud (Supabase por baixo)
- Cliente browser do Supabase para login; rotas protegidas via `_authenticated` layout com `beforeLoad`
- Schema aplicado por migration (estrutura), não por insert tool
