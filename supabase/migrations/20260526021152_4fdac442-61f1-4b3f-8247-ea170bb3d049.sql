-- Substituir políticas baseadas em has_role(admin) por auth.uid() IS NOT NULL
-- Modelo: multi-usuário compartilhado (todo autenticado vê/edita tudo)

-- motos
DROP POLICY IF EXISTS admin_all_motos ON public.motos;
CREATE POLICY auth_all_motos ON public.motos
  FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- locatarios
DROP POLICY IF EXISTS admin_all_locatarios ON public.locatarios;
CREATE POLICY auth_all_locatarios ON public.locatarios
  FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- contratos
DROP POLICY IF EXISTS admin_all_contratos ON public.contratos;
CREATE POLICY auth_all_contratos ON public.contratos
  FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- cobrancas
DROP POLICY IF EXISTS admin_all_cobrancas ON public.cobrancas;
CREATE POLICY auth_all_cobrancas ON public.cobrancas
  FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- vistorias
DROP POLICY IF EXISTS admin_all_vistorias ON public.vistorias;
CREATE POLICY auth_all_vistorias ON public.vistorias
  FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- vistoria_fotos
DROP POLICY IF EXISTS admin_all_vistoria_fotos ON public.vistoria_fotos;
CREATE POLICY auth_all_vistoria_fotos ON public.vistoria_fotos
  FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- ocorrencias
DROP POLICY IF EXISTS admin_all_ocorrencias ON public.ocorrencias;
CREATE POLICY auth_all_ocorrencias ON public.ocorrencias
  FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- config_locador
DROP POLICY IF EXISTS admin_all_config_locador ON public.config_locador;
CREATE POLICY auth_all_config_locador ON public.config_locador
  FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Storage: bucket vistorias
DROP POLICY IF EXISTS "Admins podem ler vistorias" ON storage.objects;
DROP POLICY IF EXISTS "Admins podem enviar vistorias" ON storage.objects;
DROP POLICY IF EXISTS "Admins podem atualizar vistorias" ON storage.objects;
DROP POLICY IF EXISTS "Admins podem apagar vistorias" ON storage.objects;

CREATE POLICY "Autenticados leem vistorias"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'vistorias' AND auth.uid() IS NOT NULL);

CREATE POLICY "Autenticados enviam vistorias"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vistorias' AND auth.uid() IS NOT NULL);

CREATE POLICY "Autenticados atualizam vistorias"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'vistorias' AND auth.uid() IS NOT NULL)
  WITH CHECK (bucket_id = 'vistorias' AND auth.uid() IS NOT NULL);

CREATE POLICY "Autenticados apagam vistorias"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'vistorias' AND auth.uid() IS NOT NULL);
