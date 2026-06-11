import { useEffect, useState } from "react";
import { createFileRoute, Outlet, Link, redirect, useRouter } from "@tanstack/react-router";
import { LayoutDashboard, Bike, Users, Settings, Wallet, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ZipLogo } from "@/components/zip-logo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ location }) => {
    if (typeof window === "undefined") return;
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({
        to: "/login",
        search: { redirect: location.href },
      });
    }
  },
  component: AppShell,
});

const NAV = [
  { to: "/", label: "Painel", icon: LayoutDashboard },
  { to: "/motos", label: "Motos", icon: Bike },
  { to: "/locatarios", label: "Pessoas", icon: Users },
  { to: "/financeiro", label: "Caixa", icon: Wallet },
  { to: "/configuracoes", label: "Config", icon: Settings },
] as const;

function AppShell() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.navigate({ to: "/login" });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between gap-3 px-4 lg:px-6">
          <Link to="/" className="flex items-center">
            <ZipLogo size={28} />
          </Link>
          <div className="flex items-center gap-3 text-sm">
            {email && (
              <span className="hidden text-muted-foreground sm:inline truncate max-w-[180px]">
                {email}
              </span>
            )}
            <Button variant="outline" size="sm" onClick={handleLogout} className="h-9">
              <LogOut className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar — apenas desktop */}
        <aside className="sticky top-14 z-20 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 border-r border-border bg-background lg:block">
          <nav className="flex flex-col gap-1 p-3">
            {NAV.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                activeOptions={{ exact: to === "/" }}
                activeProps={{
                  className:
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm bg-accent text-foreground font-medium",
                }}
              >
                <Icon className="h-4 w-4" />
                {to === "/locatarios"
                  ? "Locatários"
                  : to === "/financeiro"
                    ? "Financeiro"
                    : to === "/configuracoes"
                      ? "Configurações"
                      : label}
              </Link>
            ))}
          </nav>
        </aside>

        <main
          className={cn(
            "flex-1 min-w-0 p-4 lg:p-8",
            // espaço para o bottom nav no mobile
            "pb-[calc(4.5rem+env(safe-area-inset-bottom,0))] lg:pb-8",
          )}
        >
          <Outlet />
        </main>
      </div>

      {/* Bottom nav — mobile/tablet */}
      <nav
        className={cn(
          "fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur lg:hidden",
          "pb-[env(safe-area-inset-bottom,0)]",
        )}
        aria-label="Navegação principal"
      >
        <ul className="grid grid-cols-5">
          {NAV.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                className="flex h-16 min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] text-muted-foreground transition-colors active:bg-muted"
                activeOptions={{ exact: to === "/" }}
                activeProps={{
                  className:
                    "flex h-16 flex-col items-center justify-center gap-1 text-[11px] text-primary font-medium",
                }}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
