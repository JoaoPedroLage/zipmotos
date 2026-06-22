-- Endereço estruturado para locatarios (CEP + campos), mantendo `endereco`
-- como string composta para compatibilidade (PDF de contrato, busca, etc.)
ALTER TABLE public.locatarios
  ADD COLUMN IF NOT EXISTS cep         text,
  ADD COLUMN IF NOT EXISTS logradouro  text,
  ADD COLUMN IF NOT EXISTS numero      text,
  ADD COLUMN IF NOT EXISTS complemento text,
  ADD COLUMN IF NOT EXISTS bairro      text,
  ADD COLUMN IF NOT EXISTS cidade      text,
  ADD COLUMN IF NOT EXISTS uf          text;
