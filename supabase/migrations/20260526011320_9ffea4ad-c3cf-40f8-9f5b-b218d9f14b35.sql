
create table public.config_locador (
  id uuid primary key default gen_random_uuid(),
  razao_social text not null default 'ZIPMOTOS',
  cnpj text,
  endereco text,
  cidade text,
  uf text,
  responsavel_legal text,
  updated_at timestamptz not null default now()
);

alter table public.config_locador enable row level security;

create policy "auth_all_config_locador" on public.config_locador
  for all to authenticated using (true) with check (true);

-- Linha inicial em branco para edição pela equipe
insert into public.config_locador (razao_social) values ('ZIPMOTOS');
