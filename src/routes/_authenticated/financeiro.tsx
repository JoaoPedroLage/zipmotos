import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Wallet, ArrowUpRight, ArrowDownRight, Trash2, FileText } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

export const Route = createFileRoute("/_authenticated/financeiro")({
  component: FinanceiroPage,
});

/* ----------------------------- helpers ----------------------------- */

const fmtBRL = (v: number | null | undefined) =>
  Number(v ?? 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("pt-BR") : "—";

const todayISO = () => new Date().toISOString().slice(0, 10);

const startOfMonthISO = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
};

const ORIGEM_LABEL: Record<string, string> = {
  cobranca: "Cobrança",
  multa: "Multa",
  manutencao: "Manutenção",
  lancamento: "Lançamento",
};

const CATEGORIAS_DESPESA = [
  { value: "aluguel_imovel", label: "Aluguel do imóvel" },
  { value: "salarios", label: "Salários" },
  { value: "combustivel", label: "Combustível" },
  { value: "peca", label: "Peça" },
  { value: "servico", label: "Serviço" },
  { value: "tributos", label: "Tributos" },
  { value: "seguros", label: "Seguros" },
  { value: "marketing", label: "Marketing" },
  { value: "outros_despesa", label: "Outros" },
] as const;

const CATEGORIAS_RECEITA = [
  { value: "venda_moto", label: "Venda de moto" },
  { value: "receita_avulsa", label: "Receita avulsa" },
  { value: "outros_receita", label: "Outros" },
] as const;

const CATEGORIA_LABEL: Record<string, string> = Object.fromEntries(
  [
    ...CATEGORIAS_DESPESA,
    ...CATEGORIAS_RECEITA,
    {
      value: "aluguel",
      label: "Aluguel semanal",
    },
    { value: "multa", label: "Multa" },
    {
      value: "manutencao",
      label: "Manutenção",
    },
  ].map((c) => [c.value, c.label]),
);

type Movimento = {
  origem: string;
  origem_id: string;
  data: string;
  tipo: string; // 'receita' | 'despesa'
  categoria: string;
  descricao: string;
  valor: number;
  moto_id: string | null;
  contrato_id: string | null;
};

/* ----------------------------- page ----------------------------- */

function FinanceiroPage() {
  const qc = useQueryClient();
  const [inicio, setInicio] = useState(startOfMonthISO);
  const [fim, setFim] = useState(todayISO);
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<Movimento | null>(null);

  const { data: saldo } = useQuery({
    queryKey: ["financeiro", "saldo"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_saldo_caixa", {
        _ate: todayISO(),
      });
      if (error) throw error;
      return Number(data ?? 0);
    },
  });

  const { data: movimentos, isLoading } = useQuery({
    queryKey: ["financeiro", "fluxo", inicio, fim],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_fluxo_caixa", {
        _inicio: inicio,
        _fim: fim,
      });
      if (error) throw error;
      return (data ?? []) as Movimento[];
    },
  });

  const { entradas, saidas } = useMemo(() => {
    let e = 0;
    let s = 0;
    for (const m of movimentos ?? []) {
      if (m.tipo === "receita") e += Number(m.valor);
      else s += Number(m.valor);
    }
    return { entradas: e, saidas: s };
  }, [movimentos]);

  const delLancamento = useMutation({
    mutationFn: async (m: Movimento) => {
      if (m.origem !== "lancamento") {
        throw new Error(
          "Só lançamentos manuais podem ser excluídos daqui. " +
            "Para reverter uma cobrança ou ocorrência, edite o registro de origem.",
        );
      }
      const { error } = await supabase
        .from("lancamentos_financeiros")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", m.origem_id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Lançamento removido");
      qc.invalidateQueries({ queryKey: ["financeiro"] });
      setToDelete(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Financeiro</h1>
          <p className="text-sm text-muted-foreground">Entradas, saídas e saldo consolidado.</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Novo lançamento
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard
          icon={<Wallet className="h-4 w-4 text-primary" />}
          label="Saldo atual"
          value={fmtBRL(saldo ?? 0)}
          accent={Number(saldo ?? 0) >= 0 ? "positive" : "negative"}
        />
        <KpiCard
          icon={<ArrowUpRight className="h-4 w-4 text-emerald-500" />}
          label="Entradas no período"
          value={fmtBRL(entradas)}
        />
        <KpiCard
          icon={<ArrowDownRight className="h-4 w-4 text-rose-500" />}
          label="Saídas no período"
          value={fmtBRL(saidas)}
        />
      </div>

      {/* Filtros */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Período</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Início</Label>
            <Input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Fim</Label>
            <Input type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
          </div>
          <div className="flex items-end">
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => {
                setInicio(startOfMonthISO());
                setFim(todayISO());
              }}
            >
              Este mês
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabela de movimentações */}
      <div className="rounded-lg border border-border">
        {isLoading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : !movimentos || movimentos.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center text-muted-foreground">
            <FileText className="h-8 w-8" />
            <p>Nenhuma movimentação no período.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Origem</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Descrição</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {movimentos.map((m) => {
                  const isReceita = m.tipo === "receita";
                  return (
                    <tr
                      key={`${m.origem}:${m.origem_id}`}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">{fmtDate(m.data)}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{ORIGEM_LABEL[m.origem] ?? m.origem}</Badge>
                      </td>
                      <td className="px-4 py-3">{CATEGORIA_LABEL[m.categoria] ?? m.categoria}</td>
                      <td className="px-4 py-3">{m.descricao}</td>
                      <td
                        className={`px-4 py-3 text-right font-mono ${
                          isReceita ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {isReceita ? "+" : "−"} {fmtBRL(Number(m.valor))}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {m.origem === "lancamento" ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setToDelete(m)}
                            title="Excluir lançamento"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-border bg-muted/30 text-sm font-medium">
                  <td colSpan={4} className="px-4 py-3 text-right">
                    Saldo do período
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono ${
                      entradas - saidas >= 0 ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {fmtBRL(entradas - saidas)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      <NovoLancamentoDialog open={creating} onClose={() => setCreating(false)} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lançamento?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete?.descricao} — {fmtBRL(Number(toDelete?.valor ?? 0))}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => toDelete && delLancamento.mutate(toDelete)}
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

/* ----------------------------- KPI ----------------------------- */

function KpiCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent?: "positive" | "negative";
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {icon}
          {label}
        </div>
        <div
          className={`mt-1 text-2xl font-semibold tracking-tight ${
            accent === "positive"
              ? "text-emerald-600"
              : accent === "negative"
                ? "text-rose-600"
                : ""
          }`}
        >
          {value}
        </div>
      </CardContent>
    </Card>
  );
}

/* ----------------------------- dialog ----------------------------- */

const lancamentoSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  tipo: z.enum(["receita", "despesa"]),
  categoria: z.string().min(1, "Selecione uma categoria"),
  descricao: z.string().trim().min(3, "Descrição obrigatória"),
  valor: z
    .union([z.string(), z.number()])
    .transform((v) => Number(v))
    .refine((n) => Number.isFinite(n) && n > 0, "Valor deve ser maior que zero"),
});

function NovoLancamentoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    data: todayISO(),
    tipo: "despesa" as "receita" | "despesa",
    categoria: "",
    descricao: "",
    valor: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const categorias = form.tipo === "receita" ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA;

  // Reseta categoria se mudar o tipo
  function setTipo(t: "receita" | "despesa") {
    setForm((f) => ({ ...f, tipo: t, categoria: "" }));
    setErrors({});
  }

  const save = useMutation({
    mutationFn: async () => {
      const parsed = lancamentoSchema.safeParse(form);
      if (!parsed.success) {
        const errs: Record<string, string> = {};
        for (const i of parsed.error.issues) {
          errs[String(i.path[0] ?? "")] = i.message;
        }
        setErrors(errs);
        throw new Error("Corrija os campos destacados");
      }
      setErrors({});
      const payload: TablesInsert<"lancamentos_financeiros"> = {
        data: parsed.data.data,
        tipo: parsed.data.tipo,
        categoria: parsed.data.categoria,
        descricao: parsed.data.descricao,
        valor: parsed.data.valor,
      };
      const { error } = await supabase.from("lancamentos_financeiros").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Lançamento registrado");
      qc.invalidateQueries({ queryKey: ["financeiro"] });
      setForm({
        data: todayISO(),
        tipo: "despesa",
        categoria: "",
        descricao: "",
        valor: "",
      });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo lançamento</DialogTitle>
          <DialogDescription>
            Despesa operacional ou receita avulsa. Não use para cobranças semanais — essas são
            geradas a partir do contrato.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo *" error={errors.tipo}>
            <Select value={form.tipo} onValueChange={(v) => setTipo(v as "receita" | "despesa")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="despesa">Despesa (saída)</SelectItem>
                <SelectItem value="receita">Receita (entrada)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Data *" error={errors.data}>
            <Input
              type="date"
              value={form.data}
              onChange={(e) => setForm({ ...form, data: e.target.value })}
            />
          </Field>
          <Field label="Categoria *" error={errors.categoria} className="sm:col-span-2">
            <Select
              value={form.categoria}
              onValueChange={(v) => setForm({ ...form, categoria: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {categorias.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Descrição *" error={errors.descricao} className="sm:col-span-2">
            <Textarea
              rows={2}
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              placeholder="Ex: Aluguel galpão dezembro"
            />
          </Field>
          <Field label="Valor (R$) *" error={errors.valor}>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              value={form.valor}
              onChange={(e) => setForm({ ...form, valor: e.target.value })}
            />
          </Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Salvando..." : "Registrar"}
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
  error,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  error?: string;
  className?: string;
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
