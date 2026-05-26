import { useEffect, useState } from "react";
import {
  createFileRoute,
  Outlet,
  Link,
  redirect,
  useRouter,
} from "@tanstack/react-router";
import {
  LayoutDashboard,
  Bike,
  Users,
  FileText,
  ClipboardCheck,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ location }) => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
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
  { to: "/locatarios", label: "Locatários", icon: Users },
  { to: "/contratos", label: "Contratos", icon: FileText },
  { to: "/vistorias", label: "Vistorias", icon: ClipboardCheck },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const;

function AppShell() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) =>
      setEmail(data.user?.email ?? null),
    );
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.navigate({ to: "/login" });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-label="Menu"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-primary" />
              <span className="text-base font-semibold tracking-tight">
                ZIPMOTOS
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            {email && (
              <span className="hidden text-muted-foreground sm:inline">
                {email}
              </span>
            )}
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 top-14 z-20 w-60 border-r border-border bg-background transition-transform lg:sticky lg:translate-x-0",
            open ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <nav className="flex flex-col gap-1 p-3">
            {NAV.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                activeOptions={{ exact: to === "/" }}
                activeProps={{
                  className:
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm bg-accent text-foreground font-medium",
                }}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </nav>
        </aside>

        {open && (
          <div
            className="fixed inset-0 top-14 z-10 bg-black/50 lg:hidden"
            onClick={() => setOpen(false)}
          />
        )}

        <main className="flex-1 min-w-0 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
