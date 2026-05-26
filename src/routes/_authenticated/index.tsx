import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/")({
  component: HomePage,
});

function HomePage() {
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-block h-2 w-2 rounded-full bg-primary" />
            <h1 className="text-lg font-semibold tracking-tight">ZIPMOTOS</h1>
          </div>
          <div className="flex items-center gap-4 text-sm">
            {email && <span className="text-muted-foreground">{email}</span>}
            <Button variant="outline" size="sm" onClick={handleLogout}>
              Sair
            </Button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-16">
        <h2 className="text-3xl font-semibold tracking-tight">
          Bem-vindo ao ZIPMOTOS
        </h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Backend conectado e schema aplicado. As telas de gestão (motos, locatários,
          contratos, cobranças, vistorias e ocorrências) serão construídas nos
          próximos passos.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            "Motos",
            "Locatários",
            "Contratos",
            "Cobranças",
            "Vistorias",
            "Ocorrências",
          ].map((label) => (
            <div
              key={label}
              className="rounded-lg border border-border bg-card p-5 text-card-foreground"
            >
              <div className="text-sm uppercase tracking-wide text-muted-foreground">
                Módulo
              </div>
              <div className="mt-1 text-lg font-medium">{label}</div>
              <div className="mt-3 text-xs text-muted-foreground">Em breve</div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
