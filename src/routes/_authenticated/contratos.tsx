import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, FileText, CheckCircle2, XCircle, Trash2, Download } from "lucide-react";
import { generateContratoPDF } from "@/lib/contrato-pdf";
import { toast } from "sonner";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import { assertCnhValidaPara, contratoSchema } from "@/lib/schemas";
import { FieldRHF } from "@/components/form-field-rhf";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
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

export const Route = createFileRoute("/_authenticated/contratos")({
  component: ContratosPage,
});

type Contrato = Tables<"contratos">;
type Moto = Tables<"motos">;
type Locatario = Tables<"locatarios">;
type Cobranca = Tables<"cobrancas">;

type ContratoRow = Contrato & {
  moto: Pick<Moto, "id" | "placa" | "marca_modelo"> | null;
  locatario: Pick<Locatario, "id" | "nome" | "cpf"> | null;
};

const STATUS_LABEL: Record<string, string> = {
  pendente_vistoria: "Pendente vistoria",
  ativo: "Ativo",
  encerrado: "Encerrado",
  cancelado: "Cancelado",
};
const STATUS_VARIANT: Record<string, "default" | "outline" | "secondary" | "destructive"> = {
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

function ContratosPage() {
  const qc = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<ContratoRow | null>(null);
  const [toDelete, setToDelete] = useState<ContratoRow | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["contratos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contratos")
        .select("*, moto:motos(id, placa, marca_modelo), locatario:locatarios(id, nome, cpf)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ContratoRow[];
    },
  });

  const del = useMutation({
    mutationFn: async (row: ContratoRow) => {
      // Soft delete: cobranças e vistorias permanecem como histórico.
      // Hard delete só por admin via banco para casos LGPD.
      const { error } = await supabase
        .from("contratos")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", row.id);
      if (error) throw error;
      // Libera a moto se ela estava reservada/alugada para este contrato.
      if (row.moto?.id && row.status !== "encerrado") {
        await supabase.from("motos").update({ status: "disponivel" }).eq("id", row.moto.id);
      }
    },
    onSuccess: () => {
      toast.success("Contrato arquivado");
      qc.invalidateQueries({ queryKey: ["contratos"] });
      qc.invalidateQueries({ queryKey: ["motos"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setToDelete(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { sort, toggle } = useSort<
    "locatario" | "moto" | "periodo" | "semanal" | "status"
  >();
  const sorted = sortRows(data ?? [], sort, {
    locatario: (c) => c.locatario?.nome ?? null,
    moto: (c) => c.moto?.placa ?? null,
    periodo: (c) => c.data_inicio,
    semanal: (c) => Number(c.valor_semanal),
    status: (c) => STATUS_LABEL[c.status] ?? c.status,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Contratos</h1>
          <p className="text-sm text-muted-foreground">Locações ativas, pendentes e encerradas.</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Novo contrato
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : error ? (
        <div className="text-sm text-destructive">{(error as Error).message}</div>
      ) : !data || data.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Nenhum contrato. Clique em “Novo contrato” para começar.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border scrollbar-hide">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <SortHeader label="Locatário" sortKey="locatario" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="Moto" sortKey="moto" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="Período" sortKey="periodo" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="Semanal" sortKey="semanal" sort={sort} onSort={toggle} className="py-2" />
                <SortHeader label="Status" sortKey="status" sort={sort} onSort={toggle} className="py-2" />
                <th className="px-4 py-2 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((c) => (
                <tr key={c.id} className="border-t border-border">
                  <td className="px-4 py-2">
                    <div className="font-medium">{c.locatario?.nome ?? "—"}</div>
                    <div className="text-xs text-muted-foreground font-mono">
                      {c.locatario?.cpf}
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    <div className="font-mono">{c.moto?.placa ?? "—"}</div>
                    <div className="text-xs text-muted-foreground">{c.moto?.marca_modelo}</div>
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {fmtDate(c.data_inicio)}
                    <br />
                    até {fmtDate(c.data_fim)}
                  </td>
                  <td className="px-4 py-2">{fmtBRL(c.valor_semanal)}</td>
                  <td className="px-4 py-2">
                    <Badge variant={STATUS_VARIANT[c.status] ?? "outline"}>
                      {STATUS_LABEL[c.status] ?? c.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDetail(c)}
                      title="Detalhes / cobranças"
                    >
                      <FileText className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setToDelete(c)}
                      title="Excluir"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <NovoContratoDialog open={creating} onClose={() => setCreating(false)} />

      <ContratoDetailDialog contrato={detail} onClose={() => setDetail(null)} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir contrato?</AlertDialogTitle>
            <AlertDialogDescription>
              Todas as cobranças do contrato serão removidas e a moto voltará para “disponível”.
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => toDelete && del.mutate(toDelete)}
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

/* ------------------------------------------------------------------ */
/* Novo contrato                                                       */
/* ------------------------------------------------------------------ */

type ContratoFormInput = z.input<typeof contratoSchema>;

const todayISO = () => new Date().toISOString().slice(0, 10);
const addDaysISO = (iso: string, days: number) => {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};
const diffDays = (a: string, b: string) =>
  Math.round(
    (new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / 86400000,
  );

export function NovoContratoDialog({
  open,
  onClose,
  defaultLocatarioId,
}: {
  open: boolean;
  onClose: () => void;
  defaultLocatarioId?: string;
}) {
  const qc = useQueryClient();
  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    formState: { errors },
  } = useForm<ContratoFormInput>({
    resolver: zodResolver(contratoSchema),
    defaultValues: {
      moto_id: "",
      locatario_id: defaultLocatarioId ?? "",
      data_inicio: todayISO(),
      data_fim: addDaysISO(todayISO(), 7 * 12),
      valor_semanal: "",
      caucao: "0",
      observacoes: "",
    },
  });

  useEffect(() => {
    if (open) {
      const start = todayISO();
      reset({
        moto_id: "",
        locatario_id: defaultLocatarioId ?? "",
        data_inicio: start,
        data_fim: addDaysISO(start, 7 * 12),
        valor_semanal: "",
        caucao: "0",
        observacoes: "",
      });
    }
  }, [open, defaultLocatarioId, reset]);

  const dataInicio = watch("data_inicio");
  const dataFim = watch("data_fim");
  const valorSemanalRaw = watch("valor_semanal");

  const { data: motos } = useQuery({
    queryKey: ["motos", "disponiveis"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("motos")
        .select("id, placa, marca_modelo, status")
        .in("status", ["disponivel", "reservada"])
        .order("placa");
      if (error) throw error;
      return data;
    },
  });

  const { data: locatarios } = useQuery({
    queryKey: ["locatarios", "list"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("locatarios")
        .select("id, nome, cpf, cnh_validade")
        .order("nome");
      if (error) throw error;
      return data;
    },
  });

  const semanas = useMemo(() => {
    if (!dataInicio || !dataFim) return 0;
    const d = diffDays(dataInicio, dataFim);
    return d > 0 ? Math.ceil(d / 7) : 0;
  }, [dataInicio, dataFim]);

  const save = useMutation({
    mutationFn: async (data: z.output<typeof contratoSchema>) => {
      // Regra de negócio: CNH não pode estar vencida na data de início
      const locatario = (locatarios ?? []).find((l) => l.id === data.locatario_id);
      assertCnhValidaPara(locatario?.cnh_validade, data.data_inicio);

      const payload: TablesInsert<"contratos"> = {
        moto_id: data.moto_id,
        locatario_id: data.locatario_id,
        data_inicio: data.data_inicio,
        data_fim: data.data_fim,
        valor_semanal: data.valor_semanal,
        caucao: data.caucao ?? 0,
        observacoes: data.observacoes ?? null,
        // Nasce pendente_vistoria; vira "ativo" quando a vistoria de
        // entrega é registrada com ciência do locatário.
        status: "pendente_vistoria",
      };

      const { data: contrato, error } = await supabase
        .from("contratos")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;

      // Gera cobranças semanais (status "aguardando" até a vistoria de entrega
      // liberá-las para "pendente").
      const cobrancas: TablesInsert<"cobrancas">[] = [];
      for (let i = 0; i < semanas; i++) {
        cobrancas.push({
          contrato_id: contrato.id,
          data_vencimento: addDaysISO(data.data_inicio, i * 7),
          valor: data.valor_semanal,
          status: "aguardando",
        });
      }
      if (cobrancas.length) {
        const { error: eC } = await supabase.from("cobrancas").insert(cobrancas);
        if (eC) throw eC;
      }

      // Reserva a moto (somente vai para "alugada" após vistoria de entrega).
      const { error: eM } = await supabase
        .from("motos")
        .update({ status: "reservada" })
        .eq("id", data.moto_id);
      if (eM) throw eM;

      return contrato;
    },
    onSuccess: () => {
      toast.success(`Contrato criado com ${semanas} cobrança(s) semanal(is)`);
      qc.invalidateQueries({ queryKey: ["contratos"] });
      qc.invalidateQueries({ queryKey: ["motos"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl md:max-w-3xl lg:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Novo contrato</DialogTitle>
          <DialogDescription>As cobranças semanais são geradas automaticamente.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={handleSubmit((data) => save.mutate(data as z.output<typeof contratoSchema>))}
          className="grid gap-4 sm:grid-cols-2"
        >
          <FieldRHF label="Moto *" className="sm:col-span-2" error={errors.moto_id?.message}>
            <Controller
              name="moto_id"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma moto disponível" />
                  </SelectTrigger>
                  <SelectContent>
                    {(motos ?? []).length === 0 ? (
                      <div className="px-2 py-3 text-sm text-muted-foreground">
                        Nenhuma moto disponível.
                      </div>
                    ) : (
                      (motos ?? []).map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.placa} — {m.marca_modelo}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              )}
            />
          </FieldRHF>

          <FieldRHF
            label="Locatário *"
            className="sm:col-span-2"
            error={errors.locatario_id?.message}
          >
            <Controller
              name="locatario_id"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um locatário" />
                  </SelectTrigger>
                  <SelectContent>
                    {(locatarios ?? []).length === 0 ? (
                      <div className="px-2 py-3 text-sm text-muted-foreground">
                        Cadastre um locatário primeiro.
                      </div>
                    ) : (
                      (locatarios ?? []).map((l) => {
                        const cnhVencida = !!l.cnh_validade && l.cnh_validade < dataInicio;
                        return (
                          <SelectItem key={l.id} value={l.id} disabled={cnhVencida}>
                            {l.nome} ({l.cpf}){cnhVencida ? " — CNH vencida" : ""}
                          </SelectItem>
                        );
                      })
                    )}
                  </SelectContent>
                </Select>
              )}
            />
          </FieldRHF>

          <FieldRHF label="Início *" error={errors.data_inicio?.message}>
            <Input type="date" {...register("data_inicio")} />
          </FieldRHF>
          <FieldRHF label="Fim *" error={errors.data_fim?.message}>
            <Input type="date" {...register("data_fim")} />
          </FieldRHF>

          <FieldRHF label="Valor semanal (R$) *" error={errors.valor_semanal?.message}>
            <Input type="number" step="0.01" min="0" {...register("valor_semanal")} />
          </FieldRHF>
          <FieldRHF label="Caução (R$)" error={errors.caucao?.message}>
            <Input type="number" step="0.01" min="0" {...register("caucao")} />
          </FieldRHF>

          <FieldRHF
            label="Observações"
            className="sm:col-span-2"
            error={errors.observacoes?.message}
          >
            <Textarea rows={3} {...register("observacoes")} />
          </FieldRHF>

          <div className="sm:col-span-2 rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
            Serão geradas <b className="text-foreground">{semanas}</b> cobrança(s) semanal(is) de{" "}
            <b className="text-foreground">{fmtBRL(Number(valorSemanalRaw) || 0)}</b>.
          </div>

          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Criando..." : "Criar contrato"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Detalhes + cobranças                                                */
/* ------------------------------------------------------------------ */

function ContratoDetailDialog({
  contrato,
  onClose,
}: {
  contrato: ContratoRow | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const open = !!contrato;

  const { data: cobrancas, isLoading } = useQuery({
    queryKey: ["cobrancas", contrato?.id],
    enabled: open && !!contrato?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cobrancas")
        .select("*")
        .eq("contrato_id", contrato!.id)
        .order("data_vencimento");
      if (error) throw error;
      return data as Cobranca[];
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "pago" | "aguardando" }) => {
      const { error } = await supabase
        .from("cobrancas")
        .update({
          status,
          data_pagamento: status === "pago" ? todayISO() : null,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cobrancas", contrato?.id] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const encerrar = useMutation({
    mutationFn: async () => {
      if (!contrato) return;
      const { error } = await supabase
        .from("contratos")
        .update({ status: "encerrado" })
        .eq("id", contrato.id);
      if (error) throw error;
      if (contrato.moto?.id) {
        await supabase.from("motos").update({ status: "disponivel" }).eq("id", contrato.moto.id);
      }
    },
    onSuccess: () => {
      toast.success("Contrato encerrado");
      qc.invalidateQueries({ queryKey: ["contratos"] });
      qc.invalidateQueries({ queryKey: ["motos"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { sort, toggle } = useSort<"vencimento" | "valor" | "status">({
    key: "vencimento",
    dir: "asc",
  });

  if (!contrato) return null;

  const isOverdue = (c: Cobranca) => c.status === "aguardando" && c.data_vencimento < todayISO();
  const cobrancasSorted = sortRows(cobrancas ?? [], sort, {
    vencimento: (c) => c.data_vencimento,
    valor: (c) => Number(c.valor),
    status: (c) =>
      c.status === "pago" ? "pago" : isOverdue(c) ? "atrasada" : "aguardando",
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl md:max-w-3xl lg:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Contrato</DialogTitle>
          <DialogDescription>
            {contrato.locatario?.nome} — {contrato.moto?.placa}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 rounded-md border border-border p-3 text-sm">
          <Info label="Início" value={fmtDate(contrato.data_inicio)} />
          <Info label="Fim" value={fmtDate(contrato.data_fim)} />
          <Info label="Semanal" value={fmtBRL(contrato.valor_semanal)} />
          <Info label="Caução" value={fmtBRL(contrato.caucao)} />
          <Info label="Status" value={STATUS_LABEL[contrato.status] ?? contrato.status} />
          <Info
            label="Moto"
            value={`${contrato.moto?.placa ?? "—"} ${contrato.moto?.marca_modelo ?? ""}`}
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Cobranças semanais</h3>
            {contrato.status === "ativo" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => encerrar.mutate()}
                disabled={encerrar.isPending}
              >
                Encerrar contrato
              </Button>
            )}
          </div>
          {isLoading ? (
            <Skeleton className="h-40" />
          ) : !cobrancas || cobrancas.length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Sem cobranças.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <SortHeader label="Vencimento" sortKey="vencimento" sort={sort} onSort={toggle} className="px-3 py-2" />
                    <SortHeader label="Valor" sortKey="valor" sort={sort} onSort={toggle} className="px-3 py-2" />
                    <SortHeader label="Status" sortKey="status" sort={sort} onSort={toggle} className="px-3 py-2" />
                    <th className="px-3 py-2 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {cobrancasSorted.map((c) => (
                    <tr key={c.id} className="border-t border-border">
                      <td className="px-3 py-2">{fmtDate(c.data_vencimento)}</td>
                      <td className="px-3 py-2">{fmtBRL(c.valor)}</td>
                      <td className="px-3 py-2">
                        {c.status === "pago" ? (
                          <Badge>Pago</Badge>
                        ) : isOverdue(c) ? (
                          <Badge variant="destructive">Atrasada</Badge>
                        ) : (
                          <Badge variant="outline">Aguardando</Badge>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {c.status === "pago" ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setStatus.mutate({
                                id: c.id,
                                status: "aguardando",
                              })
                            }
                          >
                            <XCircle className="mr-1 h-4 w-4" />
                            Desfazer
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setStatus.mutate({ id: c.id, status: "pago" })}
                          >
                            <CheckCircle2 className="mr-1 h-4 w-4" />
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
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                await generateContratoPDF(contrato.id);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Erro ao gerar PDF");
              }
            }}
          >
            <Download className="mr-2 h-4 w-4" />
            Gerar PDF
          </Button>
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
