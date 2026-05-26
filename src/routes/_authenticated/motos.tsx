import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Wallet, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert, Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/motos")({
  component: MotosPage,
});

type Moto = Tables<"motos">;
const STATUSES = ["disponivel", "alugada", "reservada", "manutencao", "inativa"] as const;
const STATUS_LABEL: Record<string, string> = {
  disponivel: "Disponível",
  alugada: "Alugada",
  reservada: "Reservada",
  manutencao: "Manutenção",
  inativa: "Inativa",
};

function MotosPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Moto | null>(null);
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<Moto | null>(null);
  const [pagamentosMoto, setPagamentosMoto] = useState<Moto | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["motos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("motos")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("motos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Moto excluída");
      qc.invalidateQueries({ queryKey: ["motos"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setToDelete(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Motos</h1>
          <p className="text-sm text-muted-foreground">
            Cadastro da frota.
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Nova moto
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : error ? (
        <div className="text-sm text-destructive">{(error as Error).message}</div>
      ) : !data || data.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Nenhuma moto cadastrada. Clique em “Nova moto” para começar.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left">Placa</th>
                <th className="px-4 py-2 text-left">Marca/Modelo</th>
                <th className="px-4 py-2 text-left">Ano</th>
                <th className="px-4 py-2 text-left">KM</th>
                <th className="px-4 py-2 text-left">Status</th>
                <th className="px-4 py-2 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {data.map((m) => (
                <tr key={m.id} className="border-t border-border">
                  <td className="px-4 py-2 font-mono">{m.placa}</td>
                  <td className="px-4 py-2">{m.marca_modelo}</td>
                  <td className="px-4 py-2">{m.ano ?? "—"}</td>
                  <td className="px-4 py-2">{m.km_atual ?? 0}</td>
                  <td className="px-4 py-2">
                    <Badge variant="outline">{STATUS_LABEL[m.status] ?? m.status}</Badge>
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button variant="ghost" size="icon" onClick={() => setPagamentosMoto(m)} title="Pagamentos">
                      <Wallet className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setEditing(m)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setToDelete(m)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <MotoFormDialog
        open={creating || !!editing}
        moto={editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir moto?</AlertDialogTitle>
            <AlertDialogDescription>
              A moto <span className="font-mono">{toDelete?.placa}</span> será removida.
              Esta ação não pode ser desfeita.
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
  placa: string;
  marca_modelo: string;
  ano: string;
  chassi: string;
  renavam: string;
  km_atual: string;
  status: string;
};
const emptyForm: FormState = {
  placa: "",
  marca_modelo: "",
  ano: "",
  chassi: "",
  renavam: "",
  km_atual: "0",
  status: "disponivel",
};

function MotoFormDialog({
  open,
  moto,
  onClose,
}: {
  open: boolean;
  moto: Moto | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(emptyForm);

  useEffect(() => {
    if (moto) {
      setForm({
        placa: moto.placa,
        marca_modelo: moto.marca_modelo,
        ano: moto.ano?.toString() ?? "",
        chassi: moto.chassi ?? "",
        renavam: moto.renavam ?? "",
        km_atual: (moto.km_atual ?? 0).toString(),
        status: moto.status,
      });
    } else {
      setForm(emptyForm);
    }
  }, [moto, open]);

  const save = useMutation({
    mutationFn: async () => {
      const payload: TablesInsert<"motos"> = {
        placa: form.placa.trim().toUpperCase(),
        marca_modelo: form.marca_modelo.trim(),
        ano: form.ano ? Number(form.ano) : null,
        chassi: form.chassi.trim() || null,
        renavam: form.renavam.trim() || null,
        km_atual: form.km_atual ? Number(form.km_atual) : 0,
        status: form.status,
      };
      if (!payload.placa || !payload.marca_modelo) {
        throw new Error("Placa e marca/modelo são obrigatórios");
      }
      if (moto) {
        const { error } = await supabase.from("motos").update(payload).eq("id", moto.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("motos").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(moto ? "Moto atualizada" : "Moto cadastrada");
      qc.invalidateQueries({ queryKey: ["motos"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{moto ? "Editar moto" : "Nova moto"}</DialogTitle>
          <DialogDescription>
            Informações do veículo da frota.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          <Field label="Placa *">
            <Input
              value={form.placa}
              onChange={(e) => setForm({ ...form, placa: e.target.value })}
              maxLength={10}
              required
            />
          </Field>
          <Field label="Marca / Modelo *">
            <Input
              value={form.marca_modelo}
              onChange={(e) => setForm({ ...form, marca_modelo: e.target.value })}
              required
            />
          </Field>
          <Field label="Ano">
            <Input
              type="number"
              value={form.ano}
              onChange={(e) => setForm({ ...form, ano: e.target.value })}
            />
          </Field>
          <Field label="KM atual">
            <Input
              type="number"
              value={form.km_atual}
              onChange={(e) => setForm({ ...form, km_atual: e.target.value })}
            />
          </Field>
          <Field label="Chassi">
            <Input
              value={form.chassi}
              onChange={(e) => setForm({ ...form, chassi: e.target.value })}
            />
          </Field>
          <Field label="RENAVAM">
            <Input
              value={form.renavam}
              onChange={(e) => setForm({ ...form, renavam: e.target.value })}
            />
          </Field>
          <Field label="Status" className="sm:col-span-2">
            <Select
              value={form.status}
              onValueChange={(v) => setForm({ ...form, status: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
      </DialogContent>
    </Dialog>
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
