import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bike, Users, CircleDollarSign, AlertTriangle, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authenticated/")({
  component: DashboardPage,
});

function startOfWeek(d = new Date()) {
  const x = new Date(d);
  const day = x.getDay(); // 0=dom
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfWeek(d = new Date()) {
  const x = startOfWeek(d);
  x.setDate(x.getDate() + 7);
  return x;
}
function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}
function brl(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const today = iso(new Date());
      const wkStart = iso(startOfWeek());
      const wkEnd = iso(endOfWeek());

      const [motos, contratosAtivos, cobrSemana, cobrAtrasadas] =
        await Promise.all([
          supabase.from("motos").select("id,placa,marca_modelo,status"),
          supabase
            .from("contratos")
            .select(
              "id,data_inicio,data_fim,valor_semanal,moto:motos(placa,marca_modelo),locatario:locatarios(nome)",
            )
            .eq("status", "ativo")
            .order("data_inicio", { ascending: false }),
          supabase
            .from("cobrancas")
            .select("id,valor,data_vencimento,status")
            .eq("status", "pendente")
            .gte("data_vencimento", wkStart)
            .lt("data_vencimento", wkEnd),
          supabase
            .from("cobrancas")
            .select("id,valor,data_vencimento,contrato_id")
            .eq("status", "pendente")
            .lt("data_vencimento", today),
        ]);

      if (motos.error) throw motos.error;
      if (contratosAtivos.error) throw contratosAtivos.error;
      if (cobrSemana.error) throw cobrSemana.error;
      if (cobrAtrasadas.error) throw cobrAtrasadas.error;

      return {
        motos: motos.data ?? [],
        contratosAtivos: contratosAtivos.data ?? [],
        cobrSemana: cobrSemana.data ?? [],
        cobrAtrasadas: cobrAtrasadas.data ?? [],
      };
    },
  });
}

function StatCard({
  title,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  title: string;
  value: string | number;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "warning" | "success";
}) {
  const toneCls =
    tone === "warning"
      ? "text-destructive"
      : tone === "success"
        ? "text-primary"
        : "text-foreground";
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className={`h-4 w-4 ${toneCls}`} />
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-semibold ${toneCls}`}>{value}</div>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function DashboardPage() {
  const { data, isLoading, error } = useDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight">Painel</h1>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="text-sm text-destructive">
        Erro ao carregar painel: {(error as Error).message}
      </div>
    );
  }

  const motos = data!.motos;
  const disponiveis = motos.filter((m) => m.status === "disponivel").length;
  const alugadas = motos.filter((m) => m.status === "alugada").length;
  const totalSemana = data!.cobrSemana.reduce((s, c) => s + Number(c.valor), 0);
  const totalAtraso = data!.cobrAtrasadas.reduce(
    (s, c) => s + Number(c.valor),
    0,
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Painel</h1>
          <p className="text-sm text-muted-foreground">
            Visão geral da operação da ZipMotos.
          </p>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Motos alugadas"
          value={alugadas}
          hint={`${motos.length} no total`}
          icon={Bike}
        />
        <StatCard
          title="Disponíveis"
          value={disponiveis}
          hint="prontas para locar"
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          title="A receber esta semana"
          value={brl(totalSemana)}
          hint={`${data!.cobrSemana.length} cobranças pendentes`}
          icon={CircleDollarSign}
        />
        <StatCard
          title="Atrasadas"
          value={brl(totalAtraso)}
          hint={`${data!.cobrAtrasadas.length} em atraso`}
          icon={AlertTriangle}
          tone={totalAtraso > 0 ? "warning" : "default"}
        />
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Motos alugadas</h2>
          <Link
            to="/motos"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Ver todas →
          </Link>
        </div>
        {data!.contratosAtivos.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
            Nenhum contrato ativo no momento.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {data!.contratosAtivos.map((c) => (
              <Card key={c.id}>
                <CardContent className="space-y-2 pt-6">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-medium">
                        {c.moto?.marca_modelo ?? "—"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Placa {c.moto?.placa ?? "—"}
                      </div>
                    </div>
                    <Badge variant="secondary">{brl(Number(c.valor_semanal))}/sem</Badge>
                  </div>
                  <div className="text-sm">
                    <span className="text-muted-foreground">Locatário: </span>
                    {c.locatario?.nome ?? "—"}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {c.data_inicio} → {c.data_fim}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Disponibilidade da frota</h2>
        <div className="overflow-hidden rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left">Placa</th>
                <th className="px-4 py-2 text-left">Modelo</th>
                <th className="px-4 py-2 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {motos.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-6 text-center text-muted-foreground"
                  >
                    Nenhuma moto cadastrada.
                  </td>
                </tr>
              ) : (
                motos.map((m) => (
                  <tr key={m.id} className="border-t border-border">
                    <td className="px-4 py-2 font-mono">{m.placa}</td>
                    <td className="px-4 py-2">{m.marca_modelo}</td>
                    <td className="px-4 py-2">
                      <StatusBadge status={m.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    disponivel: { label: "Disponível", variant: "default" },
    alugada: { label: "Alugada", variant: "secondary" },
    reservada: { label: "Reservada", variant: "outline" },
    manutencao: { label: "Manutenção", variant: "destructive" },
    inativa: { label: "Inativa", variant: "outline" },
  };
  const cfg = map[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
