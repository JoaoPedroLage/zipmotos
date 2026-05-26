import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, FileText, ClipboardCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert, Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { NovaVistoriaDialog } from "./vistorias";

export const Route = createFileRoute("/_authenticated/locatarios")({
  component: LocatariosPage,
});

type Locatario = Tables<"locatarios">;

function LocatariosPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Locatario | null>(null);
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<Locatario | null>(null);
  const [search, setSearch] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["locatarios"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("locatarios")
        .select("*")
        .order("nome");
      if (error) throw error;
      return data;
    },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("locatarios").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Locatário excluído");
      qc.invalidateQueries({ queryKey: ["locatarios"] });
      setToDelete(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = (data ?? []).filter((l) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      l.nome.toLowerCase().includes(q) ||
      l.cpf.toLowerCase().includes(q) ||
      (l.telefone ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Locatários</h1>
          <p className="text-sm text-muted-foreground">
            Pessoas cadastradas para locação.
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Novo locatário
        </Button>
      </div>

      <Input
        placeholder="Buscar por nome, CPF ou telefone..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : error ? (
        <div className="text-sm text-destructive">{(error as Error).message}</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          {data?.length
            ? "Nenhum resultado para a busca."
            : "Nenhum locatário cadastrado."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left">Nome</th>
                <th className="px-4 py-2 text-left">CPF</th>
                <th className="px-4 py-2 text-left">CNH</th>
                <th className="px-4 py-2 text-left">Telefone</th>
                <th className="px-4 py-2 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className="border-t border-border">
                  <td className="px-4 py-2 font-medium">{l.nome}</td>
                  <td className="px-4 py-2 font-mono">{l.cpf}</td>
                  <td className="px-4 py-2">
                    {l.cnh_numero ?? "—"}
                    {l.cnh_categoria ? ` (${l.cnh_categoria})` : ""}
                  </td>
                  <td className="px-4 py-2">{l.telefone ?? "—"}</td>
                  <td className="px-4 py-2 text-right">
                    <Button variant="ghost" size="icon" onClick={() => setEditing(l)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setToDelete(l)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <LocatarioFormDialog
        open={creating || !!editing}
        locatario={editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir locatário?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete?.nome} será removido. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => toDelete && del.mutate(toDelete.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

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
const emptyForm: FormState = {
  nome: "",
  cpf: "",
  rg: "",
  cnh_numero: "",
  cnh_categoria: "",
  cnh_validade: "",
  telefone: "",
  email: "",
  endereco: "",
};

function LocatarioFormDialog({
  open,
  locatario,
  onClose,
}: {
  open: boolean;
  locatario: Locatario | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(emptyForm);

  useEffect(() => {
    if (locatario) {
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
    } else {
      setForm(emptyForm);
    }
  }, [locatario, open]);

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
      if (locatario) {
        const { error } = await supabase
          .from("locatarios")
          .update(payload)
          .eq("id", locatario.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("locatarios").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(locatario ? "Locatário atualizado" : "Locatário cadastrado");
      qc.invalidateQueries({ queryKey: ["locatarios"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {locatario ? `Editar — ${locatario.nome}` : "Novo locatário"}
          </DialogTitle>
          <DialogDescription>
            Dados pessoais, contratos e vistorias da pessoa.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="grid gap-4 sm:grid-cols-2"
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

          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>

        {locatario && (
          <>
            <Separator className="my-2" />
            <LocatarioContratosSection locatarioId={locatario.id} />
          </>
        )}
      </DialogContent>
    </Dialog>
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

type ContratoComVistorias = Tables<"contratos"> & {
  moto: Pick<Tables<"motos">, "id" | "placa" | "marca_modelo"> | null;
  vistorias: Pick<Tables<"vistorias">, "id" | "tipo" | "data" | "km">[] | null;
};

function LocatarioContratosSection({ locatarioId }: { locatarioId: string }) {
  const [novoContrato, setNovoContrato] = useState(false);
  const [vistoriaPara, setVistoriaPara] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["locatario-contratos", locatarioId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contratos")
        .select(
          "*, moto:motos(id, placa, marca_modelo), vistorias:vistorias(id, tipo, data, km)",
        )
        .eq("locatario_id", locatarioId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ContratoComVistorias[];
    },
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold tracking-tight flex items-center gap-2">
            <FileText className="h-4 w-4" /> Contratos & vistorias
          </h3>
          <p className="text-xs text-muted-foreground">
            Histórico de locações desta pessoa.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setNovoContrato(true)}
        >
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          Novo contrato
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-24" />
      ) : !data || data.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
          Nenhum contrato para esta pessoa ainda.
        </div>
      ) : (
        <div className="space-y-2">
          {data.map((c) => (
            <div
              key={c.id}
              className="rounded-md border border-border p-3 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <span className="font-mono">{c.moto?.placa ?? "—"}</span>
                    <span className="text-muted-foreground font-normal">
                      {c.moto?.marca_modelo}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {fmtDate(c.data_inicio)} → {fmtDate(c.data_fim)} ·{" "}
                    {fmtBRL(c.valor_semanal)}/sem
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={STATUS_VARIANT[c.status] ?? "outline"}>
                    {STATUS_LABEL[c.status] ?? c.status}
                  </Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setVistoriaPara(c.id)}
                  >
                    <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" />
                    Vistoria
                  </Button>
                </div>
              </div>

              {c.vistorias && c.vistorias.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-border">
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
        open={novoContrato}
        onClose={() => setNovoContrato(false)}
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
