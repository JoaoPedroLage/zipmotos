import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, ChevronRight, Wallet, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert, Tables } from "@/integrations/supabase/types";
import { CNH_CATEGORIA_OPTIONS, locatarioSchema } from "@/lib/schemas";
import { FieldRHF } from "@/components/form-field-rhf";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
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

export const Route = createFileRoute("/_authenticated/locatarios")({
  component: LocatariosPage,
});

type Locatario = Tables<"locatarios">;

function LocatariosPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Locatario | null>(null);
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<Locatario | null>(null);
  const [pagamentos, setPagamentos] = useState<Locatario | null>(null);
  const [search, setSearch] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["locatarios"],
    queryFn: async () => {
      const { data, error } = await supabase.from("locatarios").select("*").order("nome");
      if (error) throw error;
      return data;
    },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      // Bloqueia se houver contrato ATIVO; histórico de contratos encerrados
      // é preservado pelo soft delete e fica disponível para admin.
      const { count, error: cErr } = await supabase
        .from("contratos")
        .select("id", { count: "exact", head: true })
        .eq("locatario_id", id)
        .in("status", ["pendente_vistoria", "ativo"]);
      if (cErr) throw cErr;
      if ((count ?? 0) > 0) {
        throw new Error("Este locatário tem contrato em andamento — encerre antes de arquivar.");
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
          <p className="text-sm text-muted-foreground">Pessoas cadastradas para locação.</p>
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
          {data?.length ? "Nenhum resultado para a busca." : "Nenhum locatário cadastrado."}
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
                <tr key={l.id} className="border-t border-border hover:bg-muted/30">
                  <td className="px-4 py-2 font-medium">
                    <Link
                      to="/locatarios/$id"
                      params={{ id: l.id }}
                      className="flex items-center gap-1 hover:underline"
                    >
                      {l.nome}
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                    </Link>
                  </td>
                  <td className="px-4 py-2 font-mono">{l.cpf}</td>
                  <td className="px-4 py-2">
                    {l.cnh_numero ?? "—"}
                    {l.cnh_categoria ? ` (${l.cnh_categoria})` : ""}
                  </td>
                  <td className="px-4 py-2">{l.telefone ?? "—"}</td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setPagamentos(l)}
                      title="Pagamentos"
                    >
                      <Wallet className="h-4 w-4" />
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

      <PagamentosLocatarioDialog locatario={pagamentos} onClose={() => setPagamentos(null)} />
    </div>
  );
}

function PagamentosLocatarioDialog({
  locatario,
  onClose,
}: {
  locatario: Locatario | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const locId = locatario?.id;

  const { data, isLoading } = useQuery({
    queryKey: ["pagamentos-locatario", locId],
    enabled: !!locId,
    queryFn: async () => {
      const { data: contratos, error: cErr } = await supabase
        .from("contratos")
        .select("id, data_inicio, data_fim, motos(placa, marca_modelo)")
        .eq("locatario_id", locId!);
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
      qc.invalidateQueries({ queryKey: ["pagamentos-locatario", locId] });
      qc.invalidateQueries({ queryKey: ["cobrancas"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const cobrancas = data?.cobrancas ?? [];
  const contratos = data?.contratos ?? [];
  const motoPorContrato = new Map(
    contratos.map((c) => {
      const m = c.motos as { placa: string; marca_modelo: string } | null;
      return [c.id, m ? `${m.placa} — ${m.marca_modelo}` : "—"];
    }),
  );

  const total = cobrancas.reduce((s, c) => s + Number(c.valor), 0);
  const recebido = cobrancas
    .filter((c) => c.status === "pago")
    .reduce((s, c) => s + Number(c.valor), 0);
  const emAberto = total - recebido;

  const fmt = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const statusVariant = (s: string) =>
    s === "pago" ? "default" : s === "atrasado" ? "destructive" : "secondary";

  return (
    <Dialog open={!!locatario} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Pagamentos — {locatario?.nome}</DialogTitle>
          <DialogDescription>Cobranças de todos os contratos deste locatário.</DialogDescription>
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
            Nenhuma cobrança registrada para este locatário.
          </div>
        ) : (
          <div className="max-h-[50vh] overflow-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Vencimento</th>
                  <th className="px-3 py-2 text-left">Moto</th>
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
                    <td className="px-3 py-2">{motoPorContrato.get(c.contrato_id)}</td>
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

type LocatarioFormInput = z.input<typeof locatarioSchema>;

const defaultLocatarioForm: LocatarioFormInput = {
  nome: "",
  cpf: "",
  rg: "",
  cnh_numero: "",
  cnh_categoria: null,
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
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<LocatarioFormInput>({
    resolver: zodResolver(locatarioSchema),
    defaultValues: defaultLocatarioForm,
  });

  useEffect(() => {
    if (locatario) {
      reset({
        nome: locatario.nome,
        cpf: locatario.cpf,
        rg: locatario.rg ?? "",
        cnh_numero: locatario.cnh_numero ?? "",
        cnh_categoria: (locatario.cnh_categoria as LocatarioFormInput["cnh_categoria"]) ?? null,
        cnh_validade: locatario.cnh_validade ?? "",
        telefone: locatario.telefone ?? "",
        email: locatario.email ?? "",
        endereco: locatario.endereco ?? "",
      });
    } else {
      reset(defaultLocatarioForm);
    }
  }, [locatario, open, reset]);

  const save = useMutation({
    mutationFn: async (data: z.output<typeof locatarioSchema>) => {
      const payload: TablesInsert<"locatarios"> = {
        nome: data.nome,
        cpf: data.cpf,
        rg: data.rg,
        cnh_numero: data.cnh_numero,
        cnh_categoria: data.cnh_categoria,
        cnh_validade: data.cnh_validade,
        telefone: data.telefone,
        email: data.email,
        endereco: data.endereco,
      };
      if (locatario) {
        const { error } = await supabase.from("locatarios").update(payload).eq("id", locatario.id);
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

  const onSubmit = handleSubmit((data) => save.mutate(data as z.output<typeof locatarioSchema>));

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{locatario ? `Editar — ${locatario.nome}` : "Novo locatário"}</DialogTitle>
          <DialogDescription>Dados pessoais, contratos e vistorias da pessoa.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
          <FieldRHF label="Nome *" className="sm:col-span-2" error={errors.nome?.message}>
            <Input {...register("nome")} />
          </FieldRHF>
          <FieldRHF label="CPF *" error={errors.cpf?.message}>
            <Input {...register("cpf")} placeholder="000.000.000-00" />
          </FieldRHF>
          <FieldRHF label="RG" error={errors.rg?.message}>
            <Input {...register("rg")} />
          </FieldRHF>
          <FieldRHF label="CNH nº" error={errors.cnh_numero?.message}>
            <Input {...register("cnh_numero")} />
          </FieldRHF>
          <FieldRHF label="Categoria CNH" error={errors.cnh_categoria?.message}>
            <Controller
              name="cnh_categoria"
              control={control}
              render={({ field }) => (
                <Select
                  value={(field.value as string | null) ?? ""}
                  onValueChange={(v) => field.onChange(v || null)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {CNH_CATEGORIA_OPTIONS.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FieldRHF>
          <FieldRHF label="Validade CNH" error={errors.cnh_validade?.message}>
            <Input type="date" {...register("cnh_validade")} />
          </FieldRHF>
          <FieldRHF label="Telefone *" error={errors.telefone?.message}>
            <Input {...register("telefone")} />
          </FieldRHF>
          <FieldRHF label="E-mail" className="sm:col-span-2" error={errors.email?.message}>
            <Input type="email" {...register("email")} />
          </FieldRHF>
          <FieldRHF label="Endereço" className="sm:col-span-2" error={errors.endereco?.message}>
            <Input {...register("endereco")} />
          </FieldRHF>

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
