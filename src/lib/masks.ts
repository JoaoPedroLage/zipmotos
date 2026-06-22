/* Máscaras de documentos/endereço e consulta de CEP. */

export const onlyDigits = (s: string) => (s ?? "").replace(/\D/g, "");

/* ---------- CPF / CNPJ ---------- */

function formatCpf(d: string): string {
  if (d.length > 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
  if (d.length > 6) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  if (d.length > 3) return `${d.slice(0, 3)}.${d.slice(3)}`;
  return d;
}

function formatCnpj(d: string): string {
  if (d.length > 12)
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`;
  if (d.length > 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  if (d.length > 5) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length > 2) return `${d.slice(0, 2)}.${d.slice(2)}`;
  return d;
}

/**
 * Aplica máscara de CPF ou CNPJ. Sem `tipo`, detecta pela quantidade de
 * dígitos (≤11 = CPF, 12+ = CNPJ). Com `tipo`, força o formato e limita o
 * tamanho ao do documento escolhido (CPF = 11, CNPJ = 14 dígitos).
 */
export function maskCpfCnpj(value: string, tipo?: "CPF" | "CNPJ"): string {
  const max = tipo === "CPF" ? 11 : 14;
  const d = onlyDigits(value).slice(0, max);
  const usarCnpj = tipo ? tipo === "CNPJ" : d.length > 11;
  return usarCnpj ? formatCnpj(d) : formatCpf(d);
}

/** Identifica o tipo do documento pela quantidade de dígitos. */
export function tipoDocumento(value: string): "CPF" | "CNPJ" | null {
  const len = onlyDigits(value).length;
  if (len === 0) return null;
  return len <= 11 ? "CPF" : "CNPJ";
}

/** true se o documento está com a quantidade de dígitos completa (11 ou 14). */
export function documentoCompleto(value: string): boolean {
  const len = onlyDigits(value).length;
  return len === 11 || len === 14;
}

/* ---------- CNH ---------- */

/** CNH: somente dígitos, no máximo 11. */
export function maskCnh(value: string): string {
  return onlyDigits(value).slice(0, 11);
}

/* ---------- RG ---------- */

/**
 * Máscara de RG. O RG não tem formato nacional único: alguns estados usam
 * prefixo/sufixo de letras (ex.: MG). Por isso:
 *  - Se houver letras (além do dígito verificador X), apenas normaliza o
 *    conteúdo (maiúsculas, mantendo separadores comuns) sem forçar grupos.
 *  - Se for puramente numérico, aplica o agrupamento 00.000.000-0.
 */
export function maskRg(value: string): string {
  const up = (value ?? "").toUpperCase();
  if (/[A-WYZ]/.test(up)) {
    return up.replace(/[^0-9A-Z./\- ]/g, "").slice(0, 14);
  }
  const d = up.replace(/[^0-9X]/g, "").slice(0, 9);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}-${d.slice(8)}`;
}

/* ---------- Telefone ---------- */

/** Telefone BR: (00) 0000-0000 (fixo) ou (00) 00000-0000 (celular). */
export function maskTelefone(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/* ---------- CEP ---------- */

/** CEP: 00000-000. */
export function maskCep(value: string): string {
  const d = onlyDigits(value).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export type EnderecoCep = {
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
};

/**
 * Consulta o CEP no ViaCEP (base pública dos Correios, sem autenticação e
 * com CORS liberado para uso no navegador). Lança Error com mensagem amigável.
 */
export async function buscarCep(cep: string): Promise<EnderecoCep> {
  const d = onlyDigits(cep);
  if (d.length !== 8) throw new Error("CEP deve ter 8 dígitos");
  const res = await fetch(`https://viacep.com.br/ws/${d}/json/`);
  if (!res.ok) throw new Error("Falha ao consultar o CEP");
  const json = (await res.json()) as {
    erro?: boolean;
    logradouro?: string;
    bairro?: string;
    localidade?: string;
    uf?: string;
  };
  if (json.erro) throw new Error("CEP não encontrado");
  return {
    logradouro: json.logradouro ?? "",
    bairro: json.bairro ?? "",
    cidade: json.localidade ?? "",
    uf: json.uf ?? "",
  };
}

/* ---------- Endereço composto ---------- */

/** Monta a string única de endereço a partir dos campos estruturados. */
export function composeEndereco(p: {
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  cep?: string | null;
}): string {
  const t = (s?: string | null) => (s ?? "").trim();
  const linhaRua = [t(p.logradouro), t(p.numero)].filter(Boolean).join(", ");
  const cidadeUf = [t(p.cidade), t(p.uf)].filter(Boolean).join(" - ");
  return [linhaRua, t(p.complemento), t(p.bairro), cidadeUf, t(p.cep) ? `CEP ${maskCep(t(p.cep))}` : ""]
    .filter((s) => s && s.trim())
    .join(", ");
}
