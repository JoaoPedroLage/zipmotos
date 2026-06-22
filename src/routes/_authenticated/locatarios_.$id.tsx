import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Plus,
  FileText,
  ClipboardCheck,
  User,
  Trash2,
  Eye,
  Download,
  Loader2,
  Search,
  Check,
  IdCard,
  Car,
  Phone,
  MapPin,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert, Tables } from "@/integrations/supabase/types";
import { generateContratoPDF } from "@/lib/contrato-pdf";
import { exportLocatarioData } from "@/lib/lgpd.functions";
import { CNH_CATEGORIA_OPTIONS } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { useSort, sortRows, SortHeader } from "@/components/sortable-table";
import {
  maskCpfCnpj,
  maskCnh,
  maskCep,
  maskRg,
  maskTelefone,
  tipoDocumento,
  buscarCep,
  composeEndereco,
  onlyDigits,
} from "@/lib/masks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { NovoContratoDialog } from "./contratos";
import { NovaVistoriaDialog, VistoriaDetailDialog } from "./vistorias";

export const Route = createFileRoute("/_authenticated/locatarios_/$id")({
  component: LocatarioDetailPage,
});

type Locatario = Tables<"locatarios">;
type Vistoria = Tables<"vistorias">;
type ContratoComRel = Tables<"contratos"> & {
  moto: Pick<Tables<"motos">, "id" | "placa" | "marca_modelo"> | null;
  vistorias:
    | (Pick<
        Vistoria,
        | "id"
        | "tipo"
        | "data"
        | "km"
        | "pneus_ok"
        | "freios_ok"
        | "carenagem_ok"
        | "retrovisores_ok"
        | "farol_ok"
        | "painel_ok"
        | "banco_ok"
      > & {
        nivel_combustivel: string | null;
      })[]
    | null;
};

/** Itens do checklist de vistoria (devem estar todos marcados p/ "completo"). */
const CHECKLIST_KEYS = [
  "pneus_ok",
  "freios_ok",
  "carenagem_ok",
  "retrovisores_ok",
  "farol_ok",
  "painel_ok",
  "banco_ok",
] as const;

/** Contrato "em aberto" (ainda não encerrado/rescindido). */
const STATUS_ABERTO = ["pendente_vistoria", "ativo"];

/** true se o contrato tem ao menos uma vistoria de entrega com checklist completo. */
function temEntregaCompleta(c: ContratoComRel): boolean {
  return (c.vistorias ?? []).some(
    (v) => v.tipo === "entrega" && CHECKLIST_KEYS.every((k) => v[k] === true),
  );
}

const STATUS_LABEL: Record<string, string> = {
  pendente_vistoria: "Pendente vistoria",
  ativo: "Ativo",
  encerrado: "Encerrado",
  cancelado: "Cancelado",
};
const STATUS_VARIANT: Record<
  string,
  "default" | "outline" | "secondary" | "destructive"
> = {
  pendente_vistoria: "outline",
  ativo: "default",
  encerrado: "secondary",
  cancelado: "destructive",
};
const fmtBRL = (v: number | null | undefined) =>
  Number(v ?? 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("pt-BR") : "—";

function LocatarioDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: locatario, isLoading } = useQuery({
    queryKey: ["locatario", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("locatarios")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as Locatario | null;
    },
  });

  const delMut = useMutation({
    mutationFn: async () => {
      const { count, error: cErr } = await supabase
        .from("contratos")
        .select("id", { count: "exact", head: true })
        .eq("locatario_id", id)
        .in("status", ["pendente_vistoria", "ativo"]);
      if (cErr) throw cErr;
      if ((count ?? 0) > 0) {
        throw new Error(
          "Este locatário tem contrato em andamento — encerre antes de arquivar.",
        );
      }
      const { error } = await supabase
        .from("locatarios")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Locatário arquivado");
      qc.invalidateQueries({ queryKey: ["locatarios"] });
      navigate({ to: "/locatarios" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (!locatario) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/locatarios">
            <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
          </Link>
        </Button>
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          Locatário não encontrado.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link to="/locatarios">
              <ArrowLeft className="mr-2 h-4 w-4" /> Locatários
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">
            {locatario.nome}
          </h1>
          <p className="text-sm text-muted-foreground font-mono">
            {tipoDocumento(locatario.cpf) ?? "CPF"} {maskCpfCnpj(locatario.cpf)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              try {
                const payload = await exportLocatarioData({
                  data: { locatarioId: id },
                });
                const blob = new Blob([JSON.stringify(payload, null, 2)], {
                  type: "application/json",
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `lgpd-${locatario.cpf}-${new Date()
                  .toISOString()
                  .slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
                toast.success("Export LGPD gerado");
              } catch (e) {
                toast.error((e as Error).message);
              }
            }}
          >
            <Download className="mr-2 h-4 w-4" />
            Exportar (LGPD)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="mr-2 h-4 w-4 text-destructive" />
            Arquivar
          </Button>
        </div>
      </div>

      <Tabs defaultValue="dados" className="space-y-4">
        <TabsList>
          <TabsTrigger value="dados">
            <User className="mr-2 h-4 w-4" /> Dados
          </TabsTrigger>
          <TabsTrigger value="contratos">
            <FileText className="mr-2 h-4 w-4" /> Contratos
          </TabsTrigger>
          <TabsTrigger value="vistorias">
            <ClipboardCheck className="mr-2 h-4 w-4" /> Vistorias
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dados">
          <DadosTab locatario={locatario} />
        </TabsContent>
        <TabsContent value="contratos">
          <ContratosTab locatarioId={id} />
        </TabsContent>
        <TabsContent value="vistorias">
          <VistoriasTab locatarioId={id} />
        </TabsContent>
      </Tabs>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arquivar locatário?</AlertDialogTitle>
            <AlertDialogDescription>
              {locatario.nome} deixa de aparecer nas listagens, mas o
              histórico (contratos, cobranças e vistorias) é preservado para
              compliance. Contratos em andamento bloqueiam o arquivamento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => delMut.mutate()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Arquivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Aba Dados                                                           */
/* ------------------------------------------------------------------ */

type DocTipo = "CPF" | "CNPJ";

type FormState = {
  nome: string;
  docTipo: DocTipo;
  cpf: string;
  rg: string;
  cnh_numero: string;
  cnh_categoria: string;
  cnh_validade: string;
  telefone: string;
  email: string;
  // endereço estruturado
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
};

function initForm(l: Locatario): FormState {
  const temEstruturado = !!(
    l.cep || l.logradouro || l.cidade || l.bairro || l.numero || l.uf
  );
  const docTipo: DocTipo = tipoDocumento(l.cpf) === "CNPJ" ? "CNPJ" : "CPF";
  return {
    nome: l.nome,
    docTipo,
    cpf: maskCpfCnpj(l.cpf, docTipo),
    rg: maskRg(l.rg ?? ""),
    cnh_numero: maskCnh(l.cnh_numero ?? ""),
    cnh_categoria: l.cnh_categoria ?? "",
    cnh_validade: l.cnh_validade ?? "",
    telefone: maskTelefone(l.telefone ?? ""),
    email: l.email ?? "",
    cep: l.cep ?? "",
    // Linhas antigas só têm `endereco` em texto livre: traz para logradouro
    // para não perder o dado e permitir reestruturar.
    logradouro: l.logradouro ?? (temEstruturado ? "" : (l.endereco ?? "")),
    numero: l.numero ?? "",
    complemento: l.complemento ?? "",
    bairro: l.bairro ?? "",
    cidade: l.cidade ?? "",
    uf: l.uf ?? "",
  };
}

function DadosTab({ locatario }: { locatario: Locatario }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(() => initForm(locatario));
  const [semCep, setSemCep] = useState<boolean>(
    () => !!(locatario.logradouro || locatario.cidade) && !locatario.cep,
  );
  const [buscandoCep, setBuscandoCep] = useState(false);

  useEffect(() => {
    setForm(initForm(locatario));
    setSemCep(!!(locatario.logradouro || locatario.cidade) && !locatario.cep);
  }, [locatario]);

  function setDocumento(raw: string) {
    // Autodetecção: ao passar de 11 dígitos, promove para CNPJ.
    const tipo: DocTipo = onlyDigits(raw).length > 11 ? "CNPJ" : form.docTipo;
    setForm((f) => ({ ...f, docTipo: tipo, cpf: maskCpfCnpj(raw, tipo) }));
  }

  function setDocTipo(tipo: DocTipo) {
    setForm((f) => ({ ...f, docTipo: tipo, cpf: maskCpfCnpj(f.cpf, tipo) }));
  }

  async function handleBuscarCep(cepArg?: string) {
    const cepValor = cepArg ?? form.cep;
    if (onlyDigits(cepValor).length !== 8) {
      toast.error("Informe um CEP com 8 dígitos");
      return;
    }
    try {
      setBuscandoCep(true);
      const r = await buscarCep(cepValor);
      setForm((f) => ({
        ...f,
        logradouro: r.logradouro || f.logradouro,
        bairro: r.bairro || f.bairro,
        cidade: r.cidade || f.cidade,
        uf: r.uf || f.uf,
      }));
      toast.success("Endereço preenchido pelo CEP");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBuscandoCep(false);
    }
  }

  const save = useMutation({
    mutationFn: async () => {
      const docDigits = onlyDigits(form.cpf);
      if (!form.nome.trim()) throw new Error("Nome é obrigatório");
      if (docDigits.length !== 11 && docDigits.length !== 14) {
        throw new Error("Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido");
      }
      const cepFinal = semCep ? "" : form.cep;
      const payload: TablesInsert<"locatarios"> = {
        nome: form.nome.trim(),
        cpf: maskCpfCnpj(form.cpf),
        rg: form.rg.trim() || null,
        cnh_numero: maskCnh(form.cnh_numero) || null,
        cnh_categoria: form.cnh_categoria.trim() || null,
        cnh_validade: form.cnh_validade || null,
        telefone: form.telefone.trim() || null,
        email: form.email.trim() || null,
        cep: onlyDigits(cepFinal) ? maskCep(cepFinal) : null,
        logradouro: form.logradouro.trim() || null,
        numero: form.numero.trim() || null,
        complemento: form.complemento.trim() || null,
        bairro: form.bairro.trim() || null,
        cidade: form.cidade.trim() || null,
        uf: form.uf.trim().toUpperCase() || null,
        endereco:
          composeEndereco({
            logradouro: form.logradouro,
            numero: form.numero,
            complemento: form.complemento,
            bairro: form.bairro,
            cidade: form.cidade,
            uf: form.uf,
            cep: cepFinal,
          }) || null,
      };
      const { error } = await supabase
        .from("locatarios")
        .update(payload)
        .eq("id", locatario.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Dados atualizados");
      qc.invalidateQueries({ queryKey: ["locatario", locatario.id] });
      qc.invalidateQueries({ queryKey: ["locatarios"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="space-y-5"
    >
      {/* Identificação */}
      <Section icon={IdCard} title="Identificação">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome *" className="sm:col-span-2">
            <Input
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              required
            />
          </Field>
          <DocumentoField
            value={form.cpf}
            tipo={form.docTipo}
            onChange={setDocumento}
            onTipoChange={setDocTipo}
          />
          <Field label="RG" className="sm:col-span-2">
            <Input
              value={form.rg}
              placeholder="00.000.000-0"
              onChange={(e) => setForm({ ...form, rg: maskRg(e.target.value) })}
            />
          </Field>
        </div>
      </Section>

      {/* Habilitação */}
      <Section icon={Car} title="Habilitação (CNH)">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="CNH nº">
            <Input
              inputMode="numeric"
              value={form.cnh_numero}
              placeholder="Somente números"
              onChange={(e) =>
                setForm({ ...form, cnh_numero: maskCnh(e.target.value) })
              }
            />
          </Field>
          <Field label="Categoria">
            <Select
              value={form.cnh_categoria || "__none"}
              onValueChange={(v) =>
                setForm({ ...form, cnh_categoria: v === "__none" ? "" : v })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">Nenhuma</SelectItem>
                {CNH_CATEGORIA_OPTIONS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Validade">
            <Input
              type="date"
              value={form.cnh_validade}
              onChange={(e) =>
                setForm({ ...form, cnh_validade: e.target.value })
              }
            />
          </Field>
        </div>
      </Section>

      {/* Contato */}
      <Section icon={Phone} title="Contato">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Telefone">
            <Input
              inputMode="tel"
              value={form.telefone}
              placeholder="(00) 00000-0000"
              onChange={(e) =>
                setForm({ ...form, telefone: maskTelefone(e.target.value) })
              }
            />
          </Field>
          <Field label="E-mail">
            <Input
              type="email"
              autoComplete="email"
              value={form.email}
              placeholder="nome@exemplo.com"
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </Field>
        </div>
      </Section>

      {/* Endereço */}
      <Section
        icon={MapPin}
        title="Endereço"
        action={
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Checkbox
              checked={semCep}
              onCheckedChange={(c) => setSemCep(c === true)}
            />
            Não tem CEP oficial
          </label>
        }
      >
        {!semCep && (
          <Field label="CEP" className="mb-4">
            <div className="flex gap-2">
              <Input
                inputMode="numeric"
                value={form.cep}
                placeholder="00000-000"
                className="max-w-[160px]"
                onChange={(e) => {
                  const masked = maskCep(e.target.value);
                  const antes = onlyDigits(form.cep).length;
                  const depois = onlyDigits(masked).length;
                  setForm((f) => ({ ...f, cep: masked }));
                  if (depois === 8 && antes < 8) void handleBuscarCep(masked);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleBuscarCep();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => handleBuscarCep()}
                disabled={buscandoCep}
              >
                {buscandoCep ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span className="ml-2">Buscar</span>
              </Button>
            </div>
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-6">
          <Field label="Logradouro" className="sm:col-span-4">
            <Input
              value={form.logradouro}
              placeholder="Rua / Av. ..."
              onChange={(e) => setForm({ ...form, logradouro: e.target.value })}
            />
          </Field>
          <Field label="Número" className="sm:col-span-2">
            <Input
              value={form.numero}
              placeholder="Nº (ou S/N)"
              onChange={(e) => setForm({ ...form, numero: e.target.value })}
            />
          </Field>
          <Field label="Complemento" className="sm:col-span-3">
            <Input
              value={form.complemento}
              placeholder="Apto, bloco..."
              onChange={(e) => setForm({ ...form, complemento: e.target.value })}
            />
          </Field>
          <Field label="Bairro" className="sm:col-span-3">
            <Input
              value={form.bairro}
              onChange={(e) => setForm({ ...form, bairro: e.target.value })}
            />
          </Field>
          <Field label="Cidade" className="sm:col-span-4">
            <Input
              value={form.cidade}
              onChange={(e) => setForm({ ...form, cidade: e.target.value })}
            />
          </Field>
          <Field label="UF" className="sm:col-span-2">
            <Input
              value={form.uf}
              maxLength={2}
              placeholder="UF"
              onChange={(e) =>
                setForm({ ...form, uf: e.target.value.toUpperCase() })
              }
            />
          </Field>
        </div>

        {semCep && (
          <p className="mt-3 text-xs text-muted-foreground">
            Endereço sem CEP oficial — preencha os campos manualmente.
          </p>
        )}
      </Section>

      <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Salvando..." : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}

/* ---- Campo de documento (CPF/CNPJ) com indicador de tipo e validade ---- */

function DocumentoField({
  value,
  tipo,
  onChange,
  onTipoChange,
}: {
  value: string;
  tipo: DocTipo;
  onChange: (v: string) => void;
  onTipoChange: (t: DocTipo) => void;
}) {
  const digits = onlyDigits(value).length;
  const max = tipo === "CPF" ? 11 : 14;
  const completo = digits === max;
  return (
    <div className="space-y-1.5 sm:col-span-2">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs text-muted-foreground">Documento *</Label>
        <div
          role="group"
          aria-label="Tipo de documento"
          className="inline-flex rounded-md border border-border p-0.5"
        >
          {(["CPF", "CNPJ"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onTipoChange(t)}
              aria-pressed={tipo === t}
              className={cn(
                "rounded px-2.5 py-0.5 text-xs font-medium transition-colors",
                tipo === t
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="relative">
        <Input
          inputMode="numeric"
          value={value}
          placeholder={tipo === "CPF" ? "000.000.000-00" : "00.000.000/0000-00"}
          onChange={(e) => onChange(e.target.value)}
          required
          aria-invalid={digits > 0 && !completo}
          className={cn(
            "pr-9",
            completo && "border-emerald-500/60 focus-visible:ring-emerald-500/20",
          )}
        />
        {completo && (
          <Check className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" />
        )}
      </div>
      <p
        className={cn(
          "text-xs",
          completo
            ? "text-emerald-600 dark:text-emerald-500"
            : "text-muted-foreground",
        )}
      >
        {digits === 0
          ? "Digite o documento — detectamos CPF ou CNPJ automaticamente."
          : completo
            ? `${tipo} válido`
            : `${digits}/${max} dígitos`}
      </p>
    </div>
  );
}

/* ---- Seção do formulário ---- */

function Section({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-lg border border-border p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">{title}</h3>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Aba Contratos                                                       */
/* ------------------------------------------------------------------ */

function ContratosTab({ locatarioId }: { locatarioId: string }) {
  const [novo, setNovo] = useState(false);
  const [vistoriaPara, setVistoriaPara] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["locatario-contratos", locatarioId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contratos")
        .select(
          "*, moto:motos(id, placa, marca_modelo), vistorias:vistorias(id, tipo, data, km, nivel_combustivel, pneus_ok, freios_ok, carenagem_ok, retrovisores_ok, farol_ok, painel_ok, banco_ok)",
        )
        .eq("locatario_id", locatarioId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ContratoComRel[];
    },
  });

  // Contratos em aberto cuja vistoria de entrega ainda não tem checklist completo.
  const contratosPendentes = (data ?? []).filter(
    (c) => STATUS_ABERTO.includes(c.status) && !temEntregaCompleta(c),
  );
  const podeNovoContrato = !isLoading && contratosPendentes.length === 0;
  const motivoBloqueio = contratosPendentes
    .map((c) => c.moto?.placa)
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted-foreground">Locações desta pessoa.</p>
        <div className="flex flex-col items-end gap-1.5">
          <Button
            size="sm"
            onClick={() => setNovo(true)}
            disabled={!podeNovoContrato}
            title={
              podeNovoContrato
                ? undefined
                : "Conclua a vistoria de entrega (checklist completo) dos contratos em aberto."
            }
          >
            <Plus className="mr-2 h-4 w-4" />
            Novo contrato
          </Button>
          {!isLoading && !podeNovoContrato && (
            <p className="max-w-[260px] text-right text-xs text-amber-600 dark:text-amber-500">
              Conclua a vistoria de entrega com o checklist completo
              {motivoBloqueio ? ` (${motivoBloqueio})` : ""} para liberar um novo
              contrato.
            </p>
          )}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : !data || data.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nenhum contrato ainda.
        </div>
      ) : (
        <div className="space-y-3">
          {data.map((c) => (
            <div
              key={c.id}
              className="rounded-lg border border-border p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <span className="font-mono">{c.moto?.placa ?? "—"}</span>
                    <span className="text-muted-foreground font-normal">
                      {c.moto?.marca_modelo}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {fmtDate(c.data_inicio)} → {fmtDate(c.data_fim)} ·{" "}
                    {fmtBRL(c.valor_semanal)}/sem · caução{" "}
                    {fmtBRL(c.caucao)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={STATUS_VARIANT[c.status] ?? "outline"}>
                    {STATUS_LABEL[c.status] ?? c.status}
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await generateContratoPDF(c.id);
                      } catch (e) {
                        toast.error(
                          e instanceof Error ? e.message : "Erro ao gerar PDF",
                        );
                      }
                    }}
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Ver contrato
                  </Button>
                </div>
              </div>

              {c.vistorias && c.vistorias.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border">
                  {c.vistorias.map((v) => (
                    <Badge
                      key={v.id}
                      variant="secondary"
                      className="text-[10px] font-normal"
                    >
                      {v.tipo === "entrega" ? "Entrega" : "Devolução"} ·{" "}
                      {fmtDate(v.data)}
                      {v.km != null ? ` · ${v.km} km` : ""}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <NovoContratoDialog
        open={novo}
        onClose={() => setNovo(false)}
        defaultLocatarioId={locatarioId}
      />
      <NovaVistoriaDialog
        open={!!vistoriaPara}
        onOpenChange={(o) => !o && setVistoriaPara(null)}
        defaultContratoId={vistoriaPara ?? undefined}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Aba Vistorias                                                       */
/* ------------------------------------------------------------------ */

function VistoriasTab({ locatarioId }: { locatarioId: string }) {
  const [vistoriaPara, setVistoriaPara] = useState<string | null>(null);
  const [verVistoria, setVerVistoria] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["locatario-vistorias", locatarioId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contratos")
        .select(
          "id, moto:motos(placa, marca_modelo), vistorias:vistorias(id, tipo, data, km, nivel_combustivel, observacoes)",
        )
        .eq("locatario_id", locatarioId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const flat = (data ?? []).flatMap((c) =>
    (c.vistorias ?? []).map((v) => ({ ...v, contrato_id: c.id, moto: c.moto })),
  );

  const { sort, toggle } = useSort<
    "tipo" | "data" | "moto" | "km" | "combustivel"
  >({ key: "data", dir: "desc" });
  const flatSorted = sortRows(flat, sort, {
    tipo: (v) => v.tipo,
    data: (v) => v.data,
    moto: (v) => v.moto?.placa ?? null,
    km: (v) => v.km,
    combustivel: (v) => v.nivel_combustivel,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Vistorias de entrega e devolução desta pessoa.
        </p>
        {data && data.length > 0 && (
          <Button
            size="sm"
            onClick={() => setVistoriaPara(data[0].id)}
            variant="outline"
          >
            <Plus className="mr-2 h-4 w-4" />
            Nova vistoria
          </Button>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : flat.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nenhuma vistoria registrada.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border scrollbar-hide">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <SortHeader label="Tipo" sortKey="tipo" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="Data" sortKey="data" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="Moto" sortKey="moto" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="KM" sortKey="km" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="Combustível" sortKey="combustivel" sort={sort} onSort={toggle} className="py-2" />
                <th className="w-10 px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {flatSorted.map((v) => (
                <tr key={v.id} className="border-t border-border">
                  <td className="px-4 py-2">
                    <Badge variant="outline">
                      {v.tipo === "entrega" ? "Entrega" : "Devolução"}
                    </Badge>
                  </td>
                  <td className="px-4 py-2">{fmtDate(v.data)}</td>
                  <td className="px-4 py-2">
                    <span className="font-mono">{v.moto?.placa ?? "—"}</span>{" "}
                    <span className="text-xs text-muted-foreground">
                      {v.moto?.marca_modelo}
                    </span>
                  </td>
                  <td className="px-4 py-2">{v.km ?? "—"}</td>
                  <td className="px-4 py-2">{v.nivel_combustivel ?? "—"}</td>
                  <td className="px-2 py-2 text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setVerVistoria(v.id)}
                      aria-label="Ver vistoria"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <NovaVistoriaDialog
        open={!!vistoriaPara}
        onOpenChange={(o) => !o && setVistoriaPara(null)}
        defaultContratoId={vistoriaPara ?? undefined}
      />
      <VistoriaDetailDialog
        id={verVistoria}
        onOpenChange={(o) => !o && setVerVistoria(null)}
      />
    </div>
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
