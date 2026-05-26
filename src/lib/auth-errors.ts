import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/**
 * Detecta erros vindos do Supabase/PostgREST que indicam falta de sessão
 * autenticada ou permissão negada por RLS.
 */
export function isAuthError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as {
    status?: number;
    code?: string;
    message?: string;
    name?: string;
  };
  if (e.status === 401 || e.status === 403) return true;
  // PostgREST: JWT expired/invalid
  if (e.code === "PGRST301" || e.code === "PGRST302") return true;
  // Postgres: insufficient_privilege (RLS bloqueou)
  if (e.code === "42501") return true;
  const msg = (e.message ?? "").toLowerCase();
  if (
    msg.includes("jwt") ||
    msg.includes("not authenticated") ||
    msg.includes("permission denied") ||
    msg.includes("row-level security") ||
    msg.includes("row level security") ||
    msg.includes("unauthorized")
  ) {
    return true;
  }
  return false;
}

let handling = false;

/**
 * Trata um erro de autenticação/autorização de forma centralizada:
 * encerra a sessão local e redireciona para /login. Idempotente.
 */
export async function handleAuthError(err: unknown) {
  if (!isAuthError(err)) return false;
  if (handling) return true;
  handling = true;
  try {
    toast.error("Sua sessão expirou. Faça login novamente.");
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      const redirect = encodeURIComponent(
        window.location.pathname + window.location.search,
      );
      window.location.replace(`/login?redirect=${redirect}`);
    }
  } finally {
    // mantém a flag até o reload da página
    setTimeout(() => {
      handling = false;
    }, 5000);
  }
  return true;
}
