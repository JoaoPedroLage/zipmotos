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

      <PagamentosMotoDialog
        moto={pagamentosMoto}
        onClose={() => setPagamentosMoto(null)}
      />
    </div>
  );
}

function PagamentosMotoDialog({
  moto,
  onClose,
}: {
  moto: Moto | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const motoId = moto?.id;

  const { data, isLoading } = useQuery({
    queryKey: ["pagamentos-moto", motoId],
    enabled: !!motoId,
    queryFn: async () => {
      const { data: contratos, error: cErr } = await supabase
        .from("contratos")
        .select("id, data_inicio, data_fim, locatarios(nome)")
        .eq("moto_id", motoId!);
      if (cErr) throw cErr;
      const ids = (contratos ?? []).map((c) => c.id);
      if (ids.length === 0) return { contratos: [], cobrancas: [] };
      const { data: cobrancas, error: bErr } = await supabase
        .from("cobrancas")
        .select("*")
        .in("contrato_id", ids)
        .order("data_vencimento", { ascending: false });
      if (bErr) throw bErr;
      return { contratos: contratos ?? [], cobrancas: cobrancas ?? [] };
    },
  });

  const marcarPago = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("cobrancas")
        .update({ status: "pago", data_pagamento: new Date().toISOString().slice(0, 10) })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pagamento registrado");
      qc.invalidateQueries({ queryKey: ["pagamentos-moto", motoId] });
      qc.invalidateQueries({ queryKey: ["cobrancas"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const cobrancas = data?.cobrancas ?? [];
  const contratos = data?.contratos ?? [];
  const locatarioPorContrato = new Map(
    contratos.map((c) => [c.id, (c.locatarios as { nome: string } | null)?.nome ?? "—"]),
  );

  const total = cobrancas.reduce((s, c) => s + Number(c.valor), 0);
  const recebido = cobrancas
    .filter((c) => c.status === "pago")
    .reduce((s, c) => s + Number(c.valor), 0);
  const emAberto = total - recebido;

  const fmt = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const statusVariant = (s: string) =>
    s === "pago" ? "default" : s === "atrasado" ? "destructive" : "secondary";

  return (
    <Dialog open={!!moto} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Pagamentos — {moto?.placa}</DialogTitle>
          <DialogDescription>
            Cobranças de todos os contratos desta moto.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-3 text-sm">
          <div className="rounded-md border border-border p-3">
            <div className="text-xs text-muted-foreground">Total</div>
            <div className="font-semibold">{fmt(total)}</div>
          </div>
          <div className="rounded-md border border-border p-3">
            <div className="text-xs text-muted-foreground">Recebido</div>
            <div className="font-semibold text-green-600">{fmt(recebido)}</div>
          </div>
          <div className="rounded-md border border-border p-3">
            <div className="text-xs text-muted-foreground">Em aberto</div>
            <div className="font-semibold text-amber-600">{fmt(emAberto)}</div>
          </div>
        </div>

        {isLoading ? (
          <Skeleton className="h-40" />
        ) : cobrancas.length === 0 ? (
          <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Nenhuma cobrança registrada para esta moto.
          </div>
        ) : (
          <div className="max-h-[50vh] overflow-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Vencimento</th>
                  <th className="px-3 py-2 text-left">Locatário</th>
                  <th className="px-3 py-2 text-right">Valor</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2 text-left">Pago em</th>
                  <th className="px-3 py-2 text-right">Ação</th>
                </tr>
              </thead>
              <tbody>
                {cobrancas.map((c) => (
                  <tr key={c.id} className="border-t border-border">
                    <td className="px-3 py-2">
                      {new Date(c.data_vencimento).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="px-3 py-2">{locatarioPorContrato.get(c.contrato_id)}</td>
                    <td className="px-3 py-2 text-right font-mono">{fmt(Number(c.valor))}</td>
                    <td className="px-3 py-2">
                      <Badge variant={statusVariant(c.status)}>{c.status}</Badge>
                    </td>
                    <td className="px-3 py-2">
                      {c.data_pagamento
                        ? new Date(c.data_pagamento).toLocaleDateString("pt-BR")
                        : "—"}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {c.status !== "pago" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => marcarPago.mutate(c.id)}
                          disabled={marcarPago.isPending}
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          Marcar pago
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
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
