-- Permite que admin leia lançamentos soft-deletados (deleted_at != null).
-- Necessário porque o PostgREST usa RETURNING em todo UPDATE: ao marcar
-- deleted_at, a linha precisa continuar visível pela política de SELECT,
-- senão o soft delete falha com "new row violates row-level security policy".
-- Alinha com as políticas de motos/locatarios/contratos (que já tinham a
-- exceção `deleted_at IS NULL OR has_role(admin)`).
DROP POLICY IF EXISTS lancamentos_read ON public.lancamentos_financeiros;
CREATE POLICY lancamentos_read ON public.lancamentos_financeiros
  FOR SELECT TO authenticated
  USING (
    (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
    AND (deleted_at IS NULL OR public.has_role(auth.uid(), 'admin'))
  );
