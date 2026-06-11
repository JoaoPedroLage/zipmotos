-- =========================================================================
-- RLS hardening + audit log
--
-- Estado anterior: todas as políticas eram "auth.uid() IS NOT NULL", o que
-- permitia que qualquer usuário autenticado (mesmo sem papel atribuído)
-- enxergasse e alterasse todos os dados.
--
-- Agora:
--   - SELECT, INSERT, UPDATE  -> exigem role admin OU staff
--   - DELETE                  -> exige role admin
-- Storage (bucket 'vistorias'): mesma regra.
--
-- Também adicionamos um audit_log genérico para INSERT/UPDATE/DELETE em
-- motos, locatarios, contratos, cobrancas, vistorias e ocorrencias.
-- =========================================================================

-- 1) Helper: tem acesso ao app (admin OU staff)?
CREATE OR REPLACE FUNCTION public.has_app_access(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin', 'staff')
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_app_access(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.has_app_access(uuid) TO authenticated, service_role;

-- 2) Substituir as políticas "auth_all_*" por políticas separadas
--    (read/write para admin|staff; delete apenas admin).

-- helper local: macro para um bloco de policies por tabela
-- (PostgreSQL não tem macros; expandimos manualmente por tabela)

-- ---- motos
DROP POLICY IF EXISTS auth_all_motos     ON public.motos;
DROP POLICY IF EXISTS admin_all_motos    ON public.motos;
CREATE POLICY motos_read   ON public.motos FOR SELECT TO authenticated
  USING (public.has_app_access(auth.uid()));
CREATE POLICY motos_insert ON public.motos FOR INSERT TO authenticated
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY motos_update ON public.motos FOR UPDATE TO authenticated
  USING (public.has_app_access(auth.uid()))
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY motos_delete ON public.motos FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---- locatarios
DROP POLICY IF EXISTS auth_all_locatarios     ON public.locatarios;
DROP POLICY IF EXISTS admin_all_locatarios    ON public.locatarios;
CREATE POLICY locatarios_read   ON public.locatarios FOR SELECT TO authenticated
  USING (public.has_app_access(auth.uid()));
CREATE POLICY locatarios_insert ON public.locatarios FOR INSERT TO authenticated
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY locatarios_update ON public.locatarios FOR UPDATE TO authenticated
  USING (public.has_app_access(auth.uid()))
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY locatarios_delete ON public.locatarios FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---- contratos
DROP POLICY IF EXISTS auth_all_contratos     ON public.contratos;
DROP POLICY IF EXISTS admin_all_contratos    ON public.contratos;
CREATE POLICY contratos_read   ON public.contratos FOR SELECT TO authenticated
  USING (public.has_app_access(auth.uid()));
CREATE POLICY contratos_insert ON public.contratos FOR INSERT TO authenticated
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY contratos_update ON public.contratos FOR UPDATE TO authenticated
  USING (public.has_app_access(auth.uid()))
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY contratos_delete ON public.contratos FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---- cobrancas
DROP POLICY IF EXISTS auth_all_cobrancas     ON public.cobrancas;
DROP POLICY IF EXISTS admin_all_cobrancas    ON public.cobrancas;
CREATE POLICY cobrancas_read   ON public.cobrancas FOR SELECT TO authenticated
  USING (public.has_app_access(auth.uid()));
CREATE POLICY cobrancas_insert ON public.cobrancas FOR INSERT TO authenticated
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY cobrancas_update ON public.cobrancas FOR UPDATE TO authenticated
  USING (public.has_app_access(auth.uid()))
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY cobrancas_delete ON public.cobrancas FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---- vistorias
DROP POLICY IF EXISTS auth_all_vistorias     ON public.vistorias;
DROP POLICY IF EXISTS admin_all_vistorias    ON public.vistorias;
CREATE POLICY vistorias_read   ON public.vistorias FOR SELECT TO authenticated
  USING (public.has_app_access(auth.uid()));
CREATE POLICY vistorias_insert ON public.vistorias FOR INSERT TO authenticated
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY vistorias_update ON public.vistorias FOR UPDATE TO authenticated
  USING (public.has_app_access(auth.uid()))
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY vistorias_delete ON public.vistorias FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---- vistoria_fotos
DROP POLICY IF EXISTS auth_all_vistoria_fotos  ON public.vistoria_fotos;
DROP POLICY IF EXISTS admin_all_vistoria_fotos ON public.vistoria_fotos;
CREATE POLICY vistoria_fotos_read   ON public.vistoria_fotos FOR SELECT TO authenticated
  USING (public.has_app_access(auth.uid()));
CREATE POLICY vistoria_fotos_insert ON public.vistoria_fotos FOR INSERT TO authenticated
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY vistoria_fotos_update ON public.vistoria_fotos FOR UPDATE TO authenticated
  USING (public.has_app_access(auth.uid()))
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY vistoria_fotos_delete ON public.vistoria_fotos FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---- ocorrencias
DROP POLICY IF EXISTS auth_all_ocorrencias    ON public.ocorrencias;
DROP POLICY IF EXISTS admin_all_ocorrencias   ON public.ocorrencias;
CREATE POLICY ocorrencias_read   ON public.ocorrencias FOR SELECT TO authenticated
  USING (public.has_app_access(auth.uid()));
CREATE POLICY ocorrencias_insert ON public.ocorrencias FOR INSERT TO authenticated
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY ocorrencias_update ON public.ocorrencias FOR UPDATE TO authenticated
  USING (public.has_app_access(auth.uid()))
  WITH CHECK (public.has_app_access(auth.uid()));
CREATE POLICY ocorrencias_delete ON public.ocorrencias FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---- config_locador (dados sensíveis do locador; só admin)
DROP POLICY IF EXISTS auth_all_config_locador  ON public.config_locador;
DROP POLICY IF EXISTS admin_all_config_locador ON public.config_locador;
CREATE POLICY config_locador_read  ON public.config_locador FOR SELECT TO authenticated
  USING (public.has_app_access(auth.uid()));
CREATE POLICY config_locador_write ON public.config_locador FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 3) Storage: bucket 'vistorias'
DROP POLICY IF EXISTS "Autenticados leem vistorias"        ON storage.objects;
DROP POLICY IF EXISTS "Autenticados enviam vistorias"      ON storage.objects;
DROP POLICY IF EXISTS "Autenticados atualizam vistorias"   ON storage.objects;
DROP POLICY IF EXISTS "Autenticados apagam vistorias"      ON storage.objects;

CREATE POLICY "vistorias_storage_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'vistorias' AND public.has_app_access(auth.uid()));

CREATE POLICY "vistorias_storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vistorias' AND public.has_app_access(auth.uid()));

CREATE POLICY "vistorias_storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'vistorias' AND public.has_app_access(auth.uid()))
  WITH CHECK (bucket_id = 'vistorias' AND public.has_app_access(auth.uid()));

CREATE POLICY "vistorias_storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'vistorias' AND public.has_role(auth.uid(), 'admin'));

-- =========================================================================
-- 4) AUDIT LOG genérico
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.audit_log (
  id          bigserial PRIMARY KEY,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_id    uuid,        -- auth.uid() do usuário responsável (null = sistema)
  table_name  text NOT NULL,
  row_id      uuid,
  operation   text NOT NULL CHECK (operation IN ('INSERT','UPDATE','DELETE')),
  before_data jsonb,
  after_data  jsonb,
  diff_keys   text[]       -- chaves alteradas (apenas UPDATE)
);

CREATE INDEX IF NOT EXISTS idx_audit_log_table_row
  ON public.audit_log(table_name, row_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_actor
  ON public.audit_log(actor_id, occurred_at DESC);

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- Somente admins leem o log; nunca expomos write/delete na API.
CREATE POLICY audit_log_admin_read ON public.audit_log
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Trigger function: roda como SECURITY DEFINER para conseguir inserir
-- no audit_log mesmo quando o usuário só tem role 'staff'.
CREATE OR REPLACE FUNCTION public.log_audit_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_before jsonb;
  v_after  jsonb;
  v_diff   text[];
  v_row_id uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_before := NULL;
    v_after  := to_jsonb(NEW);
    v_row_id := (NEW).id;
  ELSIF TG_OP = 'UPDATE' THEN
    v_before := to_jsonb(OLD);
    v_after  := to_jsonb(NEW);
    SELECT array_agg(key)
      INTO v_diff
      FROM jsonb_each(v_after) a
      WHERE a.value IS DISTINCT FROM v_before->a.key;
    v_row_id := (NEW).id;
    -- Se nada mudou de fato (ex.: UPDATE sem alteração), não loga.
    IF v_diff IS NULL OR array_length(v_diff, 1) = 0 THEN
      RETURN NEW;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    v_before := to_jsonb(OLD);
    v_after  := NULL;
    v_row_id := (OLD).id;
  END IF;

  INSERT INTO public.audit_log (
    actor_id, table_name, row_id, operation,
    before_data, after_data, diff_keys
  ) VALUES (
    auth.uid(), TG_TABLE_NAME, v_row_id, TG_OP,
    v_before, v_after, v_diff
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.log_audit_event() FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.log_audit_event() TO service_role;

-- Triggers nas tabelas críticas
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'motos','locatarios','contratos','cobrancas','vistorias','ocorrencias'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_audit_%1$s ON public.%1$s;', t
    );
    EXECUTE format(
      'CREATE TRIGGER trg_audit_%1$s
         AFTER INSERT OR UPDATE OR DELETE ON public.%1$s
         FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();', t
    );
  END LOOP;
END $$;
