import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert, Tables } from "@/integrations/supabase/types";
import { motoSchema } from "@/lib/schemas";
import { FieldRHF } from "@/components/form-field-rhf";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { useSort, sortRows, SortHeader } from "@/components/sortable-table";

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
      // Soft delete: preserva histórico de contratos/vistorias.
      const { error } = await supabase
        .from("motos")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Moto arquivada");
      qc.invalidateQueries({ queryKey: ["motos"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setToDelete(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { sort, toggle } = useSort<
    "placa" | "marca_modelo" | "ano" | "km" | "status"
  >();
  const sorted = sortRows(data ?? [], sort, {
    placa: (m) => m.placa,
    marca_modelo: (m) => m.marca_modelo,
    ano: (m) => m.ano,
    km: (m) => m.km_atual,
    status: (m) => STATUS_LABEL[m.status] ?? m.status,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Motos</h1>
          <p className="text-sm text-muted-foreground">Cadastro da frota.</p>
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
        <div className="overflow-x-auto rounded-lg border border-border scrollbar-hide">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <SortHeader label="Placa" sortKey="placa" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="Marca/Modelo" sortKey="marca_modelo" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="Ano" sortKey="ano" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="KM" sortKey="km" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="Status" sortKey="status" sort={sort} onSort={toggle} className="py-2" />
                <th className="px-4 py-2 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((m) => (
                <tr key={m.id} className="border-t border-border">
                  <td className="px-4 py-2 font-mono">{m.placa}</td>
                  <td className="px-4 py-2">{m.marca_modelo}</td>
                  <td className="px-4 py-2">{m.ano ?? "—"}</td>
                  <td className="px-4 py-2">{m.km_atual ?? 0}</td>
                  <td className="px-4 py-2">
                    <Badge variant="outline">{STATUS_LABEL[m.status] ?? m.status}</Badge>
                  </td>
                  <td className="px-4 py-2 text-right">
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
              A moto <span className="font-mono">{toDelete?.placa}</span> será removida. Esta ação
              não pode ser desfeita.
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

type MotoFormInput = z.input<typeof motoSchema>;

const defaultMotoForm: MotoFormInput = {
  placa: "",
  marca_modelo: "",
  ano: null as unknown as number, // input vazio
  chassi: "",
  renavam: "",
  km_atual: 0,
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
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<MotoFormInput>({
    resolver: zodResolver(motoSchema),
    defaultValues: defaultMotoForm,
  });

  useEffect(() => {
    if (moto) {
      reset({
        placa: moto.placa,
        marca_modelo: moto.marca_modelo,
        ano: moto.ano ?? (null as unknown as number),
        chassi: moto.chassi ?? "",
        renavam: moto.renavam ?? "",
        km_atual: moto.km_atual ?? 0,
        status: moto.status as MotoFormInput["status"],
      });
    } else {
      reset(defaultMotoForm);
    }
  }, [moto, open, reset]);

  const save = useMutation({
    mutationFn: async (data: z.output<typeof motoSchema>) => {
      const payload: TablesInsert<"motos"> = {
        placa: data.placa,
        marca_modelo: data.marca_modelo,
        ano: data.ano,
        chassi: data.chassi,
        renavam: data.renavam,
        km_atual: data.km_atual,
        status: data.status,
      };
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

  const onSubmit = handleSubmit((data) => save.mutate(data as z.output<typeof motoSchema>));

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg md:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{moto ? "Editar moto" : "Nova moto"}</DialogTitle>
          <DialogDescription>Informações do veículo da frota.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
          <FieldRHF label="Placa *" error={errors.placa?.message}>
            <Input maxLength={10} {...register("placa")} />
          </FieldRHF>
          <FieldRHF label="Marca / Modelo *" error={errors.marca_modelo?.message}>
            <Input {...register("marca_modelo")} />
          </FieldRHF>
          <FieldRHF label="Ano" error={errors.ano?.message}>
            <Input type="number" {...register("ano")} />
          </FieldRHF>
          <FieldRHF label="KM atual" error={errors.km_atual?.message}>
            <Input type="number" {...register("km_atual")} />
          </FieldRHF>
          <FieldRHF label="Chassi" error={errors.chassi?.message}>
            <Input {...register("chassi")} />
          </FieldRHF>
          <FieldRHF label="RENAVAM" error={errors.renavam?.message}>
            <Input {...register("renavam")} />
          </FieldRHF>
          <FieldRHF label="Status" className="sm:col-span-2" error={errors.status?.message}>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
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
              )}
            />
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
