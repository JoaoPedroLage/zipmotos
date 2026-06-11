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

export const locatarioSchema = z.object({
  nome: z.string().trim().min(3, "Nome obrigatório"),
  cpf,
  rg: z.string().trim().optional().nullable(),
  cnh_numero: cnhNumero,
  cnh_categoria: z.enum(["A", "B", "AB", "AC", "AD", "AE"], {
    errorMap: () => ({ message: "Categoria de CNH inválida" }),
  }),
  cnh_validade: isoDate,
  telefone: z.string().trim().min(8, "Telefone inválido"),
  email: z.string().trim().email("E-mail inválido").optional().nullable(),
  endereco: z.string().trim().optional().nullable(),
});

export const motoSchema = z.object({
  placa,
  marca_modelo: z.string().trim().min(2, "Modelo obrigatório"),
  ano: z.coerce
    .number()
    .int()
    .min(1980)
    .max(new Date().getFullYear() + 1),
  chassi: z.string().trim().min(5).optional().nullable(),
  renavam: z.string().trim().optional().nullable(),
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
    observacoes: z.string().trim().optional().nullable(),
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
