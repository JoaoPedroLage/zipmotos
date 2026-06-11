import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Tables } from "@/integrations/supabase/types";

type CobrancaRow = Tables<"cobrancas">;
type VistoriaRow = Tables<"vistorias"> & {
  fotos: Pick<Tables<"vistoria_fotos">, "id" | "storage_path" | "legenda">[];
};

async function assertAdmin(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden: admin role required");
}

const idSchema = z.object({ locatarioId: z.string().uuid() });

/**
 * Exporta TODOS os dados pessoais de um locatário e dos seus contratos
 * vinculados, atendendo ao direito de portabilidade da LGPD (Art. 18, V).
 *
 * Inclui registros marcados como soft-deleted, já que o titular tem direito
 * a saber o que ainda existe sobre ele.
 */
export const exportLocatarioData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => idSchema.parse(input))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);

    const { locatarioId } = data;

    const { data: locatario, error: lErr } = await supabaseAdmin
      .from("locatarios")
      .select("*")
      .eq("id", locatarioId)
      .maybeSingle();
    if (lErr) throw new Error(lErr.message);
    if (!locatario) throw new Error("Locatário não encontrado");

    const { data: contratos, error: cErr } = await supabaseAdmin
      .from("contratos")
      .select("*, moto:motos(id, placa, marca_modelo, ano)")
      .eq("locatario_id", locatarioId);
    if (cErr) throw new Error(cErr.message);

    const contratoIds = (contratos ?? []).map((c) => c.id);

    let cobrancas: CobrancaRow[] = [];
    let vistorias: VistoriaRow[] = [];
    if (contratoIds.length) {
      const cobR = await supabaseAdmin.from("cobrancas").select("*").in("contrato_id", contratoIds);
      if (cobR.error) throw new Error(cobR.error.message);
      cobrancas = (cobR.data ?? []) as CobrancaRow[];

      const vistR = await supabaseAdmin
        .from("vistorias")
        .select("*, fotos:vistoria_fotos(id, storage_path, legenda)")
        .in("contrato_id", contratoIds);
      if (vistR.error) throw new Error(vistR.error.message);
      vistorias = (vistR.data ?? []) as unknown as VistoriaRow[];
    }

    return {
      schema: "zipmotos.lgpd.export/v1",
      generated_at: new Date().toISOString(),
      generated_by: context.userId,
      locatario,
      contratos: contratos ?? [],
      cobrancas,
      vistorias,
      notice:
        "Documento gerado em atendimento ao direito de portabilidade " +
        "previsto no Art. 18 da Lei nº 13.709/2018 (LGPD).",
    };
  });
