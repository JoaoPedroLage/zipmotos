-- =========================================================================
-- Controle financeiro: tabela de lançamentos manuais + função que une todas
-- as fontes de movimentação em um fluxo de caixa consolidado.
--
-- Fontes de entrada:
--   1. cobrancas com status='pago'  -> receita (data = data_pagamento)
--   2. ocorrencias tipo='multa' com responsavel='locatario' e resolvida
--      -> receita (locatário paga locador). Conservador: só conta se
--      `resolvida = true` (paga).
--   3. lancamentos_financeiros tipo='receita'
--
-- Fontes de saída:
--   1. ocorrencias tipo='manutencao' com responsavel='locador' e resolvida
--      -> despesa
--   2. lancamentos_financeiros tipo='despesa'
--
-- Saldo atual = soma_receitas - soma_despesas (em todo o período).
-- =========================================================================

-- 1) Tabela de lançamentos manuais (despesas operacionais e receitas avulsas)
CREATE TABLE IF NOT EXISTS public.lancamentos_financeiros (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  data        date NOT NULL DEFAULT current_date,
  tipo        text NOT NULL CHECK (tipo IN ('receita','despesa')),
  categoria   text NOT NULL CHECK (categoria IN (
                 'aluguel_imovel','salarios','combustivel','peca','servico',
                 'tributos','seguros','marketing','outros_despesa',
                 'venda_moto','receita_avulsa','outros_receita'
              )),
  descricao   text NOT NULL,
  valor       numeric(12,2) NOT NULL CHECK (valor > 0),
  moto_id     uuid REFERENCES public.motos(id) ON DELETE SET NULL,
  contrato_id uuid REFERENCES public.contratos(id) ON DELETE SET NULL,
  created_by  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz
);

CREATE INDEX IF NOT EXISTS idx_lancamentos_data
  ON public.lancamentos_financeiros(data DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_lancamentos_tipo
  ON public.lancamentos_financeiros(tipo)
  WHERE deleted_at IS NULL;

ALTER TABLE public.lancamentos_financeiros ENABLE ROW LEVEL SECURITY;

-- RLS: leitura/escrita admin ou staff; delete só admin.
-- Usa o helper has_role já presente no schema.
CREATE POLICY lancamentos_read ON public.lancamentos_financeiros
  FOR SELECT TO authenticated
  USING (
    (public.has_role(auth.uid(), 'admin')
     OR public.has_role(auth.uid(), 'staff'))
    AND deleted_at IS NULL
  );

CREATE POLICY lancamentos_insert ON public.lancamentos_financeiros
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'staff')
  );

CREATE POLICY lancamentos_update ON public.lancamentos_financeiros
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'staff')
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'staff')
  );

CREATE POLICY lancamentos_delete ON public.lancamentos_financeiros
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 2) Trigger: created_by padrão = auth.uid() quando não fornecido
CREATE OR REPLACE FUNCTION public.set_lancamento_created_by()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.created_by IS NULL THEN
    NEW.created_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lancamentos_creator ON public.lancamentos_financeiros;
CREATE TRIGGER trg_lancamentos_creator
  BEFORE INSERT ON public.lancamentos_financeiros
  FOR EACH ROW EXECUTE FUNCTION public.set_lancamento_created_by();

-- 3) Função: fluxo de caixa consolidado entre [_inicio, _fim].
-- Retorna uma linha por movimentação com a origem identificada.
CREATE OR REPLACE FUNCTION public.get_fluxo_caixa(_inicio date, _fim date)
RETURNS TABLE (
  origem        text,        -- 'cobranca' | 'multa' | 'manutencao' | 'lancamento'
  origem_id     uuid,        -- id da linha de origem
  data          date,
  tipo          text,        -- 'receita' | 'despesa'
  categoria     text,
  descricao     text,
  valor         numeric,
  moto_id       uuid,
  contrato_id   uuid
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  -- Cobranças pagas: receita
  SELECT
    'cobranca'::text          AS origem,
    c.id                       AS origem_id,
    c.data_pagamento           AS data,
    'receita'::text            AS tipo,
    'aluguel'::text            AS categoria,
    'Cobrança semanal'::text   AS descricao,
    c.valor                    AS valor,
    ct.moto_id                 AS moto_id,
    c.contrato_id              AS contrato_id
  FROM public.cobrancas c
  JOIN public.contratos ct ON ct.id = c.contrato_id
  WHERE c.status = 'pago'
    AND c.data_pagamento IS NOT NULL
    AND c.data_pagamento BETWEEN _inicio AND _fim

  UNION ALL
  -- Multas resolvidas (pagas ao locador): receita
  SELECT
    'multa'::text,
    o.id,
    o.data,
    'receita'::text,
    'multa'::text,
    COALESCE(o.descricao, 'Multa')::text,
    o.valor,
    o.moto_id,
    o.contrato_id
  FROM public.ocorrencias o
  WHERE o.tipo = 'multa'
    AND o.responsavel = 'locatario'
    AND COALESCE(o.resolvida, false) = true
    AND o.valor IS NOT NULL
    AND o.data BETWEEN _inicio AND _fim

  UNION ALL
  -- Manutenções resolvidas pagas pelo locador: despesa
  SELECT
    'manutencao'::text,
    o.id,
    o.data,
    'despesa'::text,
    'manutencao'::text,
    COALESCE(o.descricao, 'Manutenção')::text,
    o.valor,
    o.moto_id,
    o.contrato_id
  FROM public.ocorrencias o
  WHERE o.tipo = 'manutencao'
    AND COALESCE(o.responsavel, 'locador') = 'locador'
    AND COALESCE(o.resolvida, false) = true
    AND o.valor IS NOT NULL
    AND o.data BETWEEN _inicio AND _fim

  UNION ALL
  -- Lançamentos manuais
  SELECT
    'lancamento'::text,
    l.id,
    l.data,
    l.tipo,
    l.categoria,
    l.descricao,
    l.valor,
    l.moto_id,
    l.contrato_id
  FROM public.lancamentos_financeiros l
  WHERE l.deleted_at IS NULL
    AND l.data BETWEEN _inicio AND _fim

  ORDER BY data DESC, origem;
$$;

REVOKE EXECUTE ON FUNCTION public.get_fluxo_caixa(date, date) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_fluxo_caixa(date, date) TO authenticated;

-- 4) Função: saldo acumulado até uma data (inclusive).
CREATE OR REPLACE FUNCTION public.get_saldo_caixa(_ate date DEFAULT current_date)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(
    CASE WHEN tipo = 'receita' THEN valor ELSE -valor END
  ), 0)::numeric
  FROM public.get_fluxo_caixa('1900-01-01'::date, _ate);
$$;

REVOKE EXECUTE ON FUNCTION public.get_saldo_caixa(date) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_saldo_caixa(date) TO authenticated;
