
-- MOTOS
create table public.motos (
  id uuid primary key default gen_random_uuid(),
  placa text unique not null,
  marca_modelo text not null,
  ano int,
  chassi text,
  renavam text,
  km_atual int default 0,
  status text not null default 'disponivel'
    check (status in ('disponivel','reservada','alugada','manutencao','baixada')),
  created_at timestamptz default now()
);

-- LOCATARIOS
create table public.locatarios (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cpf text unique not null,
  rg text,
  cnh_numero text,
  cnh_categoria text,
  cnh_validade date,
  telefone text,
  email text,
  endereco text,
  created_at timestamptz default now()
);

-- CONTRATOS
create table public.contratos (
  id uuid primary key default gen_random_uuid(),
  moto_id uuid not null references public.motos(id),
  locatario_id uuid not null references public.locatarios(id),
  data_inicio date not null,
  data_fim date not null,
  valor_semanal numeric(10,2) not null,
  caucao numeric(10,2) default 0,
  status text not null default 'pendente_vistoria'
    check (status in ('pendente_vistoria','ativo','encerrado','rescindido')),
  observacoes text,
  created_at timestamptz default now()
);

-- COBRANCAS
create table public.cobrancas (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos(id) on delete cascade,
  data_vencimento date not null,
  valor numeric(10,2) not null,
  status text not null default 'aguardando'
    check (status in ('aguardando','pendente','pago')),
  data_pagamento date,
  created_at timestamptz default now()
);

-- VISTORIAS
create table public.vistorias (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos(id) on delete cascade,
  tipo text not null check (tipo in ('entrega','devolucao')),
  km int,
  nivel_combustivel text check (nivel_combustivel in ('vazio','1/4','1/2','3/4','cheio')),
  pneus_ok boolean,
  freios_ok boolean,
  carenagem_ok boolean,
  retrovisores_ok boolean,
  farol_ok boolean,
  painel_ok boolean,
  banco_ok boolean,
  checklist_notas text,
  observacoes text,
  ciencia_locatario boolean default false,
  data date not null default current_date,
  created_at timestamptz default now()
);

-- VISTORIA FOTOS
create table public.vistoria_fotos (
  id uuid primary key default gen_random_uuid(),
  vistoria_id uuid not null references public.vistorias(id) on delete cascade,
  storage_path text not null,
  legenda text,
  created_at timestamptz default now()
);

-- OCORRENCIAS
create table public.ocorrencias (
  id uuid primary key default gen_random_uuid(),
  moto_id uuid not null references public.motos(id),
  contrato_id uuid references public.contratos(id),
  tipo text not null check (tipo in ('manutencao','multa')),
  descricao text,
  valor numeric(10,2),
  responsavel text check (responsavel in ('locador','locatario')),
  data date not null default current_date,
  resolvida boolean default false,
  created_at timestamptz default now()
);

-- INDICES
create index idx_cobrancas_venc on public.cobrancas(data_vencimento, status);
create index idx_contratos_status on public.contratos(status);
create index idx_motos_status on public.motos(status);
create index idx_vistorias_contrato on public.vistorias(contrato_id);

-- RLS
alter table public.motos          enable row level security;
alter table public.locatarios     enable row level security;
alter table public.contratos      enable row level security;
alter table public.cobrancas      enable row level security;
alter table public.vistorias      enable row level security;
alter table public.vistoria_fotos enable row level security;
alter table public.ocorrencias    enable row level security;

create policy "auth_all_motos"          on public.motos          for all to authenticated using (true) with check (true);
create policy "auth_all_locatarios"     on public.locatarios     for all to authenticated using (true) with check (true);
create policy "auth_all_contratos"      on public.contratos      for all to authenticated using (true) with check (true);
create policy "auth_all_cobrancas"      on public.cobrancas      for all to authenticated using (true) with check (true);
create policy "auth_all_vistorias"      on public.vistorias      for all to authenticated using (true) with check (true);
create policy "auth_all_vistoria_fotos" on public.vistoria_fotos for all to authenticated using (true) with check (true);
create policy "auth_all_ocorrencias"    on public.ocorrencias    for all to authenticated using (true) with check (true);

-- STORAGE bucket
insert into storage.buckets (id, name, public)
values ('vistorias', 'vistorias', false)
on conflict (id) do nothing;

create policy "auth_upload_vistorias" on storage.objects
  for insert to authenticated with check (bucket_id = 'vistorias');
create policy "auth_read_vistorias" on storage.objects
  for select to authenticated using (bucket_id = 'vistorias');
create policy "auth_delete_vistorias" on storage.objects
  for delete to authenticated using (bucket_id = 'vistorias');
