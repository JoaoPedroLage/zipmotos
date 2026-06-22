import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

type ErrShape = {
  status?: number;
  code?: string;
  message?: string;
  name?: string;
};

function asErr(err: unknown): ErrShape | null {
  if (!err || typeof err !== "object") return null;
  return err as ErrShape;
}

/**
 * Erro de AUTENTICAÇÃO: sessão/JWT ausente, expirado ou inválido.
 * Ex.: 401, PGRST301/302, "JWT expired".
 */
function isSessionError(err: unknown): boolean {
  const e = asErr(err);
  if (!e) return false;
  if (e.status === 401) return true;
  if (e.code === "PGRST301" || e.code === "PGRST302") return true;
  const msg = (e.message ?? "").toLowerCase();
  return (
    msg.includes("jwt expired") ||
    msg.includes("jwt is expired") ||
    msg.includes("invalid jwt") ||
    msg.includes("token is expired") ||
    msg.includes("missing jwt") ||
    msg.includes("empty jwt") ||
    msg.includes("not authenticated") ||
    msg.includes("session not found") ||
    msg.includes("session_not_found") ||
    msg.includes("refresh_token_not_found")
  );
}

/**
 * Erro de AUTORIZAÇÃO/RLS. Pode significar DUAS coisas distintas:
 *  - a sessão foi perdida e a requisição saiu como `anon` (→ relogar), ou
 *  - o usuário está logado mas não tem permissão para a ação (→ erro normal).
 * Ex.: 403, código 42501, "new row violates row-level security policy".
 */
function isPermissionError(err: unknown): boolean {
  const e = asErr(err);
  if (!e) return false;
  if (e.status === 403) return true;
  if (e.code === "42501") return true;
  const msg = (e.message ?? "").toLowerCase();
  return (
    msg.includes("row-level security") ||
    msg.includes("row level security") ||
    msg.includes("permission denied")
  );
}

/**
 * Usado pela lógica de retry do React Query: não repetir erros de sessão nem
 * de permissão (repetir não vai resolver).
 */
export function isAuthError(err: unknown): boolean {
  return isSessionError(err) || isPermissionError(err);
}

let handling = false;

async function forceLogin() {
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
}

/**
 * Trata erros de auth de forma centralizada e idempotente:
 *  - Permissão COM usuário logado → falta real de permissão: não desloga,
 *    deixa o erro aparecer normalmente (toast da mutação / estado de erro).
 *  - Sessão expirada/perdida (ou permissão SEM usuário válido) → tenta RENOVAR
 *    a sessão; se conseguir, segue logado (o usuário só refaz a ação). Se não,
 *    encerra e manda para /login.
 */
export async function handleAuthError(err: unknown): Promise<boolean> {
  const session = isSessionError(err);
  const permission = isPermissionError(err);
  if (!session && !permission) return false;

  // Erro de permissão: confirma se ainda existe um usuário válido. Se existe,
  // é falta legítima de permissão — não mexe na sessão.
  if (permission && !session) {
    try {
      const { data } = await supabase.auth.getUser();
      if (data.user) return false;
    } catch {
      // getUser falhou → trata como sessão perdida abaixo
    }
  }

  if (handling) return true;
  handling = true;
  try {
    // Token pode estar só expirado, mas renovável pelo refresh token.
    try {
      const { data } = await supabase.auth.refreshSession();
      if (data?.session) {
        handling = false;
        return true; // sessão renovada → não desloga
      }
    } catch {
      // refresh falhou → segue para o logout
    }
    await forceLogin();
  } finally {
    setTimeout(() => {
      handling = false;
    }, 5000);
  }
  return true;
}
