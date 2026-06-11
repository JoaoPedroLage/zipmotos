ALTER TABLE public.motos      ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.locatarios ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.contratos  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_motos_deleted
  ON public.motos (deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_locatarios_deleted
  ON public.locatarios (deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_contratos_deleted
  ON public.contratos (deleted_at) WHERE deleted_at IS NOT NULL;

DROP POLICY IF EXISTS motos_read      ON public.motos;
DROP POLICY IF EXISTS locatarios_read ON public.locatarios;
DROP POLICY IF EXISTS contratos_read  ON public.contratos;

CREATE POLICY motos_read ON public.motos
  FOR SELECT TO authenticated
  USING (
    public.has_app_access(auth.uid())
    AND (deleted_at IS NULL OR public.has_role(auth.uid(), 'admin'))
  );

CREATE POLICY locatarios_read ON public.locatarios
  FOR SELECT TO authenticated
  USING (
    public.has_app_access(auth.uid())
    AND (deleted_at IS NULL OR public.has_role(auth.uid(), 'admin'))
  );

CREATE POLICY contratos_read ON public.contratos
  FOR SELECT TO authenticated
  USING (
    public.has_app_access(auth.uid())
    AND (deleted_at IS NULL OR public.has_role(auth.uid(), 'admin'))
  );

CREATE OR REPLACE FUNCTION public.soft_delete(_table regclass, _id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_table_name text := _table::text;
BEGIN
  IF v_table_name NOT IN ('motos','locatarios','contratos','public.motos','public.locatarios','public.contratos') THEN
    RAISE EXCEPTION 'soft_delete: tabela % nao suportada', v_table_name;
  END IF;
  EXECUTE format(
    'UPDATE %s SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL',
    _table
  ) USING _id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.soft_delete(regclass, uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.soft_delete(regclass, uuid) TO authenticated;