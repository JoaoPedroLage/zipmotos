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
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert, Tables } from "@/integrations/supabase/types";
import { generateContratoPDF } from "@/lib/contrato-pdf";
import { exportLocatarioData } from "@/lib/lgpd.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
    | (Pick<Vistoria, "id" | "tipo" | "data" | "km"> & {
        nivel_combustivel: string | null;
      })[]
    | null;
};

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
            CPF {locatario.cpf}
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

type FormState = {
  nome: string;
  cpf: string;
  rg: string;
  cnh_numero: string;
  cnh_categoria: string;
  cnh_validade: string;
  telefone: string;
  email: string;
  endereco: string;
};

function DadosTab({ locatario }: { locatario: Locatario }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(() => ({
    nome: locatario.nome,
    cpf: locatario.cpf,
    rg: locatario.rg ?? "",
    cnh_numero: locatario.cnh_numero ?? "",
    cnh_categoria: locatario.cnh_categoria ?? "",
    cnh_validade: locatario.cnh_validade ?? "",
    telefone: locatario.telefone ?? "",
    email: locatario.email ?? "",
    endereco: locatario.endereco ?? "",
  }));

  useEffect(() => {
    setForm({
      nome: locatario.nome,
      cpf: locatario.cpf,
      rg: locatario.rg ?? "",
      cnh_numero: locatario.cnh_numero ?? "",
      cnh_categoria: locatario.cnh_categoria ?? "",
      cnh_validade: locatario.cnh_validade ?? "",
      telefone: locatario.telefone ?? "",
      email: locatario.email ?? "",
      endereco: locatario.endereco ?? "",
    });
  }, [locatario]);

  const save = useMutation({
    mutationFn: async () => {
      const payload: TablesInsert<"locatarios"> = {
        nome: form.nome.trim(),
        cpf: form.cpf.trim(),
        rg: form.rg.trim() || null,
        cnh_numero: form.cnh_numero.trim() || null,
        cnh_categoria: form.cnh_categoria.trim() || null,
        cnh_validade: form.cnh_validade || null,
        telefone: form.telefone.trim() || null,
        email: form.email.trim() || null,
        endereco: form.endereco.trim() || null,
      };
      if (!payload.nome || !payload.cpf) {
        throw new Error("Nome e CPF são obrigatórios");
      }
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
      className="grid gap-4 rounded-lg border border-border p-5 sm:grid-cols-2"
    >
      <Field label="Nome *" className="sm:col-span-2">
        <Input
          value={form.nome}
          onChange={(e) => setForm({ ...form, nome: e.target.value })}
          required
        />
      </Field>
      <Field label="CPF *">
        <Input
          value={form.cpf}
          onChange={(e) => setForm({ ...form, cpf: e.target.value })}
          required
        />
      </Field>
      <Field label="RG">
        <Input
          value={form.rg}
          onChange={(e) => setForm({ ...form, rg: e.target.value })}
        />
      </Field>
      <Field label="CNH nº">
        <Input
          value={form.cnh_numero}
          onChange={(e) => setForm({ ...form, cnh_numero: e.target.value })}
        />
      </Field>
      <Field label="Categoria CNH">
        <Input
          value={form.cnh_categoria}
          maxLength={4}
          onChange={(e) => setForm({ ...form, cnh_categoria: e.target.value })}
        />
      </Field>
      <Field label="Validade CNH">
        <Input
          type="date"
          value={form.cnh_validade}
          onChange={(e) => setForm({ ...form, cnh_validade: e.target.value })}
        />
      </Field>
      <Field label="Telefone">
        <Input
          value={form.telefone}
          onChange={(e) => setForm({ ...form, telefone: e.target.value })}
        />
      </Field>
      <Field label="E-mail" className="sm:col-span-2">
        <Input
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
      </Field>
      <Field label="Endereço" className="sm:col-span-2">
        <Input
          value={form.endereco}
          onChange={(e) => setForm({ ...form, endereco: e.target.value })}
        />
      </Field>
      <div className="sm:col-span-2 flex justify-end">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Salvando..." : "Salvar alterações"}
        </Button>
      </div>
    </form>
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
          "*, moto:motos(id, placa, marca_modelo), vistorias:vistorias(id, tipo, data, km, nivel_combustivel)",
        )
        .eq("locatario_id", locatarioId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ContratoComRel[];
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Locações desta pessoa.
        </p>
        <Button size="sm" onClick={() => setNovo(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Novo contrato
        </Button>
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
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left">Tipo</th>
                <th className="px-4 py-2 text-left">Data</th>
                <th className="px-4 py-2 text-left">Moto</th>
                <th className="px-4 py-2 text-left">KM</th>
                <th className="px-4 py-2 text-left">Combustível</th>
                <th className="px-4 py-2 w-10" />
              </tr>
            </thead>
            <tbody>
              {flat.map((v) => (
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
  label: string;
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
