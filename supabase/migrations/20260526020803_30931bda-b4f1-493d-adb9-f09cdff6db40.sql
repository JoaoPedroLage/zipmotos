
-- handle_new_user_role só roda via trigger; ninguém deve chamá-la diretamente
REVOKE EXECUTE ON FUNCTION public.handle_new_user_role() FROM PUBLIC, anon, authenticated;

-- has_role é necessária para usuários autenticados (usada nas policies),
-- mas não há motivo para anon poder chamá-la
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
