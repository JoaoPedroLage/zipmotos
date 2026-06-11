import { z } from "zod";

/* ---------- helpers ---------- */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (use AAAA-MM-DD)");

const todayISO = () => new Date().toISOString().slice(0, 10);

/** true se a data ISO já passou (estritamente menor que hoje) */
export const isPastISO = (iso: string | null | undefined) => {
  if (!iso) return false;
  return iso < todayISO();
};

const onlyDigits = (s: string) => s.replace(/\D/g, "");

/**
 * Helper para campos opcionais vindos de formulário (RHF):
 * trata "" e null como `null`, e exige um mínimo de caracteres
 * quando preenchido. Útil em chassi, RG, e-mail etc.
 */
const optionalText = (min = 1, message?: string) =>
  z.preprocess(
    (v) =>
      v === undefined || v === null ? null : typeof v === "string" && v.trim() === "" ? null : v,
    z.string().trim().min(min, message).nullable(),
  );

const optionalEmail = z.preprocess(
  (v) =>
    v === undefined || v === null ? null : typeof v === "string" && v.trim() === "" ? null : v,
  z.string().trim().email("E-mail inválido").nullable(),
);

const cpf = z
  .string()
  .transform(onlyDigits)
  .refine((v) => v.length === 11, "CPF deve ter 11 dígitos");

const cnhNumero = z
  .string()
  .transform(onlyDigits)
  .refine((v) => v.length >= 9 && v.length <= 11, "CNH inválida");

const placa = z
  .string()
  .transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .refine(
    (v) => /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(v),
    "Placa inválida (formato Mercosul ou antigo)",
  );

const moneyPositive = z
  .union([z.string(), z.number()])
  .transform((v) => Number(v))
  .refine((n) => Number.isFinite(n) && n > 0, "Valor deve ser maior que zero");

const moneyNonNeg = z
  .union([z.string(), z.number()])
  .transform((v) => Number(v))
  .refine((n) => Number.isFinite(n) && n >= 0, "Valor inválido");

/* ---------- domain schemas ---------- */

const CNH_CATEGORIAS = ["A", "B", "AB", "AC", "AD", "AE"] as const;
export const CNH_CATEGORIA_OPTIONS = CNH_CATEGORIAS;

export const locatarioSchema = z.object({
  nome: z.string().trim().min(3, "Nome obrigatório"),
  cpf,
  rg: optionalText(),
  // CNH é opcional no cadastro; o contrato é quem exige
  // validade > data_inicio via assertCnhValidaPara().
  cnh_numero: z.preprocess(
    (v) =>
      v === undefined || v === null ? null : typeof v === "string" && v.trim() === "" ? null : v,
    z
      .string()
      .transform(onlyDigits)
      .refine((v) => v.length >= 9 && v.length <= 11, "CNH deve ter entre 9 e 11 dígitos")
      .nullable(),
  ),
  cnh_categoria: z.preprocess(
    (v) =>
      v === undefined || v === null || v === ""
        ? null
        : typeof v === "string"
          ? v.toUpperCase()
          : v,
    z.enum(CNH_CATEGORIAS).nullable(),
  ),
  cnh_validade: z.preprocess(
    (v) => (v === undefined || v === null || v === "" ? null : v),
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (use AAAA-MM-DD)")
      .nullable(),
  ),
  telefone: z.string().trim().min(8, "Telefone inválido"),
  email: optionalEmail,
  endereco: optionalText(),
});

export const motoSchema = z.object({
  placa,
  marca_modelo: z.string().trim().min(2, "Modelo obrigatório"),
  ano: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z
      .number()
      .int()
      .min(1980, "Ano inválido")
      .max(new Date().getFullYear() + 1, "Ano inválido")
      .nullable(),
  ),
  chassi: optionalText(5, "Chassi deve ter ao menos 5 caracteres"),
  renavam: optionalText(),
  km_atual: z.coerce.number().int().min(0).default(0),
  status: z
    .enum(["disponivel", "alugada", "reservada", "manutencao", "inativa"])
    .default("disponivel"),
});

export const contratoSchema = z
  .object({
    moto_id: z.string().uuid("Selecione uma moto"),
    locatario_id: z.string().uuid("Selecione um locatário"),
    data_inicio: isoDate,
    data_fim: isoDate,
    valor_semanal: moneyPositive,
    caucao: moneyNonNeg.default(0),
    observacoes: optionalText(),
  })
  .refine((v) => v.data_fim > v.data_inicio, {
    path: ["data_fim"],
    message: "Data fim deve ser depois da data início",
  });

/**
 * Categorias mínimas obrigatórias para vistoria de entrega.
 * Devolução também exige fotos, mas pode ser menos restrito (4+).
 */
export const VISTORIA_FOTOS_OBRIGATORIAS_ENTREGA = [
  "frente",
  "traseira",
  "lado_direito",
  "lado_esquerdo",
  "painel_km",
  "chassi",
  "cnh",
] as const;

export const vistoriaSchema = z
  .object({
    contrato_id: z.string().uuid(),
    tipo: z.enum(["entrega", "devolucao"]),
    km: z.coerce.number().int().min(0),
    combustivel: z.enum(["vazio", "1/4", "1/2", "3/4", "cheio"]),
    observacoes: z.string().trim().optional().nullable(),
    ciencia_locatario: z.boolean(),
  })
  .refine((v) => v.ciencia_locatario === true, {
    path: ["ciencia_locatario"],
    message: "É obrigatório registrar a ciência do locatário",
  });

/* ---------- regras de negócio compostas ---------- */

/**
 * Garante que a CNH do locatário não está vencida na data de início do contrato.
 * Lança Error com mensagem amigável se inválida.
 */
export function assertCnhValidaPara(cnhValidade: string | null | undefined, dataInicio: string) {
  if (!cnhValidade) {
    throw new Error("Locatário sem CNH cadastrada — atualize o cadastro");
  }
  if (cnhValidade < dataInicio) {
    throw new Error(
      `CNH do locatário vencida em ${cnhValidade
        .split("-")
        .reverse()
        .join("/")} — renove antes de contratar`,
    );
  }
}

/* ---------- upload ---------- */

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

export function assertArquivoImagemValido(file: File) {
  if (!ALLOWED_IMAGE_MIME.includes(file.type)) {
    throw new Error(
      `Tipo de arquivo não permitido: ${file.type || "desconhecido"}. Use JPG, PNG, WEBP ou HEIC.`,
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    throw new Error(`Arquivo muito grande (${mb} MB). Máximo: 5 MB.`);
  }
}
