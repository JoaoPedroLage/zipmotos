import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  FileText,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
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
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { useSort, sortRows, SortHeader } from "@/components/sortable-table";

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

/** Dia anterior (ISO) — usado para o saldo de abertura do período. */
const diaAnterior = (iso: string) => {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
};

/** ISO yyyy-mm-dd a partir dos componentes locais (sem deslocamento de fuso). */
const isoOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

function monthRange(offset = 0) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const last =
    offset === 0
      ? now
      : new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
  return { inicio: isoOf(first), fim: isoOf(last) };
}
function lastNDays(n: number) {
  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - (n - 1));
  return { inicio: isoOf(start), fim: isoOf(now) };
}
function yearRange() {
  const now = new Date();
  return { inicio: isoOf(new Date(now.getFullYear(), 0, 1)), fim: isoOf(now) };
}

const PERIODOS = [
  { key: "mes", label: "Este mês", range: () => monthRange(0) },
  { key: "mes_passado", label: "Mês passado", range: () => monthRange(-1) },
  { key: "30d", label: "Últimos 30 dias", range: () => lastNDays(30) },
  { key: "ano", label: "Este ano", range: () => yearRange() },
] as const;

/** BRL compacto para eixos (ex.: R$ 222,2 mil). */
const compactBRL = (v: number) =>
  Number(v).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    notation: "compact",
    maximumFractionDigits: 1,
  });

/** Paleta categórica para o donut de saídas. */
const PALETTE = [
  "#e85d3a",
  "#f59e0b",
  "#a855f7",
  "#3b82f6",
  "#ec4899",
  "#14b8a6",
  "#84cc16",
  "#f43f5e",
];

const fluxoConfig = {
  entradas: { label: "Entradas", color: "#10b981" },
  saidas: { label: "Saídas", color: "#f43f5e" },
} satisfies ChartConfig;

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
  const [inicio, setInicio] = useState(() => monthRange(0).inicio);
  const [fim, setFim] = useState(() => monthRange(0).fim);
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

  const { data: saldoAnterior } = useQuery({
    queryKey: ["financeiro", "saldo-anterior", inicio],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_saldo_caixa", {
        _ate: diaAnterior(inicio),
      });
      if (error) throw error;
      return Number(data ?? 0);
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

  // Saldo acumulado (extrato): cada linha mostra o saldo após o movimento,
  // ancorado no saldo de abertura do período (saldo anterior).
  const { saldosLinha, saldoFinal } = useMemo(() => {
    const base = saldoAnterior ?? 0;
    const ordered = [...(movimentos ?? [])].sort((a, b) =>
      a.data.localeCompare(b.data),
    );
    const map = new Map<string, number>();
    let running = base;
    for (const m of ordered) {
      running += m.tipo === "receita" ? Number(m.valor) : -Number(m.valor);
      map.set(`${m.origem}:${m.origem_id}`, running);
    }
    return { saldosLinha: map, saldoFinal: running };
  }, [movimentos, saldoAnterior]);

  // Gráficos só renderizam após montar no cliente (recharts depende do DOM).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const activePreset =
    PERIODOS.find((p) => {
      const r = p.range();
      return r.inicio === inicio && r.fim === fim;
    })?.key ?? null;

  const nEntradas = (movimentos ?? []).filter((m) => m.tipo === "receita").length;
  const nSaidas = (movimentos ?? []).filter((m) => m.tipo === "despesa").length;

  // Fluxo agrupado por dia (entradas x saídas) para o gráfico de barras.
  const fluxoPorDia = useMemo(() => {
    const map = new Map<string, { entradas: number; saidas: number }>();
    for (const m of movimentos ?? []) {
      const cur = map.get(m.data) ?? { entradas: 0, saidas: 0 };
      if (m.tipo === "receita") cur.entradas += Number(m.valor);
      else cur.saidas += Number(m.valor);
      map.set(m.data, cur);
    }
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([data, v]) => ({
        ...v,
        label: new Date(data + "T00:00:00").toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
        }),
      }));
  }, [movimentos]);

  // Saídas agregadas por categoria para o donut.
  const despesasPorCategoria = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of movimentos ?? []) {
      if (m.tipo !== "despesa") continue;
      const label = CATEGORIA_LABEL[m.categoria] ?? m.categoria;
      map.set(label, (map.get(label) ?? 0) + Number(m.valor));
    }
    return [...map.entries()]
      .map(([categoria, valor], i) => ({
        categoria,
        valor,
        fill: PALETTE[i % PALETTE.length],
      }))
      .sort((a, b) => b.valor - a.valor);
  }, [movimentos]);

  const { sort, toggle } = useSort<
    "data" | "descricao" | "categoria" | "valor" | "saldo"
  >({ key: "data", dir: "desc" });

  const movimentosOrdenados = useMemo(
    () =>
      sortRows(movimentos ?? [], sort, {
        data: (m) => m.data,
        descricao: (m) => m.descricao,
        categoria: (m) => CATEGORIA_LABEL[m.categoria] ?? m.categoria,
        valor: (m) =>
          m.tipo === "receita" ? Number(m.valor) : -Number(m.valor),
        saldo: (m) => saldosLinha.get(`${m.origem}:${m.origem_id}`) ?? 0,
      }),
    [movimentos, sort, saldosLinha],
  );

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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={<Wallet className="h-5 w-5" />}
          label="Saldo atual"
          value={fmtBRL(saldo ?? 0)}
          sub="consolidado até hoje"
          tone={Number(saldo ?? 0) >= 0 ? "primary" : "negative"}
        />
        <KpiCard
          icon={<ArrowUpRight className="h-5 w-5" />}
          label="Entradas no período"
          value={fmtBRL(entradas)}
          sub={`${nEntradas} movimento(s)`}
          tone="positive"
        />
        <KpiCard
          icon={<ArrowDownRight className="h-5 w-5" />}
          label="Saídas no período"
          value={fmtBRL(saidas)}
          sub={`${nSaidas} movimento(s)`}
          tone="negative"
        />
        <KpiCard
          icon={
            entradas - saidas >= 0 ? (
              <TrendingUp className="h-5 w-5" />
            ) : (
              <TrendingDown className="h-5 w-5" />
            )
          }
          label="Resultado do período"
          value={fmtBRL(entradas - saidas)}
          sub="entradas − saídas"
          tone={entradas - saidas >= 0 ? "positive" : "negative"}
        />
      </div>

      {/* Período */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Período</Label>
            <div className="flex flex-wrap gap-1.5">
              {PERIODOS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    const r = p.range();
                    setInicio(r.inicio);
                    setFim(r.fim);
                  }}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                    activePreset === p.key
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Início</Label>
              <Input
                type="date"
                value={inicio}
                onChange={(e) => setInicio(e.target.value)}
                className="w-[160px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Fim</Label>
              <Input
                type="date"
                value={fim}
                onChange={(e) => setFim(e.target.value)}
                className="w-[160px]"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Gráficos */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Fluxo de caixa</CardTitle>
          </CardHeader>
          <CardContent>
            {!mounted ? (
              <Skeleton className="h-[260px] w-full" />
            ) : fluxoPorDia.length === 0 ? (
              <ChartEmpty />
            ) : (
              <ChartContainer
                config={fluxoConfig}
                className="aspect-auto h-[260px] w-full"
              >
                <BarChart data={fluxoPorDia} margin={{ top: 8, right: 8, left: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                  />
                  <YAxis
                    tickFormatter={(v) => compactBRL(Number(v))}
                    tickLine={false}
                    axisLine={false}
                    width={70}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="entradas"
                    fill="var(--color-entradas)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="saidas"
                    fill="var(--color-saidas)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Saídas por categoria</CardTitle>
          </CardHeader>
          <CardContent>
            {!mounted ? (
              <Skeleton className="h-[260px] w-full" />
            ) : despesasPorCategoria.length === 0 ? (
              <ChartEmpty />
            ) : (
              <div className="space-y-3">
                <ChartContainer
                  config={{}}
                  className="mx-auto aspect-auto h-[170px] w-full"
                >
                  <PieChart>
                    <Pie
                      data={despesasPorCategoria}
                      dataKey="valor"
                      nameKey="categoria"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={2}
                      strokeWidth={0}
                    >
                      {despesasPorCategoria.map((d) => (
                        <Cell key={d.categoria} fill={d.fill} />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
                <ul className="space-y-1.5 text-sm">
                  {despesasPorCategoria.map((d) => (
                    <li
                      key={d.categoria}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{ backgroundColor: d.fill }}
                        />
                        <span className="truncate text-muted-foreground">
                          {d.categoria}
                        </span>
                      </span>
                      <span className="font-mono whitespace-nowrap">
                        {fmtBRL(d.valor)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Extrato */}
      <Card className="overflow-hidden">
        <CardHeader className="gap-2 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
          <CardTitle className="text-base">Extrato</CardTitle>
          {!isLoading && movimentos && movimentos.length > 0 && (
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
              <span>
                Saldo anterior ({fmtDate(inicio)}):{" "}
                <span className="font-mono text-foreground">
                  {fmtBRL(saldoAnterior ?? 0)}
                </span>
              </span>
              <span>
                Saldo final ({fmtDate(fim)}):{" "}
                <span
                  className={cn(
                    "font-mono font-medium",
                    saldoFinal >= 0 ? "text-emerald-600" : "text-rose-600",
                  )}
                >
                  {fmtBRL(saldoFinal)}
                </span>
              </span>
            </div>
          )}
        </CardHeader>
        <CardContent className="p-0">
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
            <div className="overflow-x-auto scrollbar-hide">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <SortHeader label="Data" sortKey="data" sort={sort} onSort={toggle} />
                    <SortHeader label="Descrição" sortKey="descricao" sort={sort} onSort={toggle} />
                    <SortHeader label="Categoria" sortKey="categoria" sort={sort} onSort={toggle} />
                    <SortHeader label="Valor" sortKey="valor" sort={sort} onSort={toggle} align="right" />
                    <SortHeader label="Saldo" sortKey="saldo" sort={sort} onSort={toggle} align="right" />
                    <th className="w-10 px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {movimentosOrdenados.map((m) => {
                    const isReceita = m.tipo === "receita";
                    const saldoLinha =
                      saldosLinha.get(`${m.origem}:${m.origem_id}`) ?? 0;
                    return (
                      <tr
                        key={`${m.origem}:${m.origem_id}`}
                        className="border-b border-border last:border-0 hover:bg-muted/20"
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {fmtDate(m.data)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-2">
                            <span
                              className={cn(
                                "h-1.5 w-1.5 shrink-0 rounded-full",
                                isReceita ? "bg-emerald-500" : "bg-rose-500",
                              )}
                            />
                            <span className="font-medium">{m.descricao}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="secondary" className="font-normal">
                            {CATEGORIA_LABEL[m.categoria] ?? m.categoria}
                          </Badge>
                        </td>
                        <td
                          className={cn(
                            "whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums",
                            isReceita ? "text-emerald-600" : "text-rose-600",
                          )}
                        >
                          {isReceita ? "+ " : "− "}
                          {fmtBRL(Number(m.valor))}
                        </td>
                        <td
                          className={cn(
                            "whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums",
                            saldoLinha < 0 ? "text-rose-600" : "text-foreground",
                          )}
                        >
                          {fmtBRL(saldoLinha)}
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
                    <td colSpan={3} className="px-4 py-3 text-left text-muted-foreground">
                      Resultado do período
                    </td>
                    <td
                      className={cn(
                        "whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums",
                        entradas - saidas >= 0 ? "text-emerald-600" : "text-rose-600",
                      )}
                    >
                      {entradas - saidas >= 0 ? "+ " : "− "}
                      {fmtBRL(Math.abs(entradas - saidas))}
                    </td>
                    <td
                      className={cn(
                        "whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums",
                        saldoFinal >= 0 ? "text-emerald-600" : "text-rose-600",
                      )}
                    >
                      {fmtBRL(saldoFinal)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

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
  sub,
  tone = "neutral",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone?: "neutral" | "positive" | "negative" | "primary";
}) {
  const toneBox =
    tone === "positive"
      ? "bg-emerald-500/10 text-emerald-500"
      : tone === "negative"
        ? "bg-rose-500/10 text-rose-500"
        : tone === "primary"
          ? "bg-primary/10 text-primary"
          : "bg-muted text-foreground";
  const toneValue =
    tone === "positive"
      ? "text-emerald-600 dark:text-emerald-500"
      : tone === "negative"
        ? "text-rose-600 dark:text-rose-500"
        : "text-foreground";
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg",
            toneBox,
          )}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="truncate text-xs text-muted-foreground">{label}</div>
          <div
            className={cn(
              "truncate text-xl font-semibold tracking-tight",
              toneValue,
            )}
          >
            {value}
          </div>
          {sub && (
            <div className="truncate text-[11px] text-muted-foreground">{sub}</div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function ChartEmpty() {
  return (
    <div className="flex h-[220px] flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
      <FileText className="h-7 w-7" />
      <p>Sem dados no período.</p>
    </div>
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg md:max-w-2xl">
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
