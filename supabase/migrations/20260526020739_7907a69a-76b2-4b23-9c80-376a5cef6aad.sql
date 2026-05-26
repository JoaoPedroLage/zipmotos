
-- 1. Enum de papéis
CREATE TYPE public.app_role AS ENUM ('admin', 'staff');

-- 2. Tabela user_roles
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 3. Security definer pra checar papel (evita recursão de RLS)
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- 4. RLS de user_roles: usuário vê o próprio papel; admin gerencia todos
CREATE POLICY "user_roles_self_read"
  ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "user_roles_admin_write"
  ON public.user_roles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 5. Trigger: todo novo usuário no auth.users vira admin (single-tenant)
CREATE OR REPLACE FUNCTION public.handle_new_user_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created_grant_admin
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_role();

-- 6. Backfill: usuários já existentes viram admin
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users
ON CONFLICT (user_id, role) DO NOTHING;

-- 7. Substituir todas as policies "auth_all_*" pelas restritas a admin
DROP POLICY IF EXISTS auth_all_motos              ON public.motos;
DROP POLICY IF EXISTS auth_all_locatarios         ON public.locatarios;
DROP POLICY IF EXISTS auth_all_contratos          ON public.contratos;
DROP POLICY IF EXISTS auth_all_cobrancas          ON public.cobrancas;
DROP POLICY IF EXISTS auth_all_vistorias          ON public.vistorias;
DROP POLICY IF EXISTS auth_all_vistoria_fotos     ON public.vistoria_fotos;
DROP POLICY IF EXISTS auth_all_ocorrencias        ON public.ocorrencias;
DROP POLICY IF EXISTS auth_all_config_locador     ON public.config_locador;

CREATE POLICY admin_all_motos          ON public.motos          FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY admin_all_locatarios     ON public.locatarios     FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY admin_all_contratos      ON public.contratos      FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY admin_all_cobrancas      ON public.cobrancas      FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY admin_all_vistorias      ON public.vistorias      FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY admin_all_vistoria_fotos ON public.vistoria_fotos FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY admin_all_ocorrencias    ON public.ocorrencias    FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY admin_all_config_locador ON public.config_locador FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 8. Storage: apertar as policies do bucket vistorias
DROP POLICY IF EXISTS auth_upload_vistorias ON storage.objects;
DROP POLICY IF EXISTS auth_read_vistorias   ON storage.objects;
DROP POLICY IF EXISTS auth_delete_vistorias ON storage.objects;

CREATE POLICY admin_read_vistorias ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'vistorias' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY admin_upload_vistorias ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vistorias' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY admin_delete_vistorias ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'vistorias' AND public.has_role(auth.uid(), 'admin'));
