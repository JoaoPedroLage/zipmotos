import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Wrapper de campo para formulários com react-hook-form.
 * Mostra label, conteúdo e (se houver) mensagem de erro inline.
 *
 * Mantemos os <Input>/<Select> como children para evitar uma reescrita
 * grande: o componente apenas posiciona label e error, sem injetar lógica.
 */
export function FieldRHF({
  label,
  children,
  error,
  className = "",
}: {
  label: string;
  children: ReactNode;
  error?: string;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
