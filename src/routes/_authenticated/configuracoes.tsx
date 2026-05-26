import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Building2, UserPlus, Users, Trash2, ShieldCheck } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  listTeam,
  inviteTeamMember,
  setTeamRole,
  deleteTeamMember,
  getMyRoles,
} from "@/lib/team.functions";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  component: ConfiguracoesPage,
});


const onlyDigits = (s: string) => s.replace(/\D/g, "");

function formatCNPJ(v: string) {
  const d = onlyDigits(v).slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

function isValidCNPJ(raw: string) {
  const c = onlyDigits(raw);
  if (c.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(c)) return false;
  const calc = (base: string) => {
    const weights =
      base.length === 12
        ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
        : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = base
      .split("")
      .reduce((acc, n, i) => acc + Number(n) * weights[i], 0);
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = calc(c.slice(0, 12));
  const d2 = calc(c.slice(0, 12) + d1);
  return d1 === Number(c[12]) && d2 === Number(c[13]);
}

const schema = z.object({
  razao_social: z
    .string()
    .trim()
    .min(2, "Informe a razão social")
    .max(255, "Razão social muito longa"),
  cnpj: z
    .string()
    .transform(onlyDigits)
    .refine((v) => v.length === 0 || isValidCNPJ(v), "CNPJ inválido"),
  endereco: z.string().trim().max(255).optional().or(z.literal("")),
  cidade: z.string().trim().max(120).optional().or(z.literal("")),
  uf: z
    .string()
    .trim()
    .max(2)
    .regex(/^([A-Za-z]{2})?$/, "UF deve ter 2 letras")
    .optional()
    .or(z.literal("")),
  responsavel_legal: z.string().trim().max(255).optional().or(z.literal("")),
});

type FormData = z.infer<typeof schema>;

function ConfiguracoesPage() {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["config_locador"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("config_locador")
        .select("*")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [form, setForm] = useState<FormData>({
    razao_social: "ZIPMOTOS",
    cnpj: "",
    endereco: "",
    cidade: "",
    uf: "",
    responsavel_legal: "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>(
    {},
  );

  useEffect(() => {
    if (data) {
      setForm({
        razao_social: data.razao_social ?? "ZIPMOTOS",
        cnpj: data.cnpj ?? "",
        endereco: data.endereco ?? "",
        cidade: data.cidade ?? "",
        uf: data.uf ?? "",
        responsavel_legal: data.responsavel_legal ?? "",
      });
    }
  }, [data]);

  const save = useMutation({
    mutationFn: async (payload: FormData) => {
      const row = {
        razao_social: payload.razao_social,
        cnpj: payload.cnpj || null,
        endereco: payload.endereco || null,
        cidade: payload.cidade || null,
        uf: payload.uf ? payload.uf.toUpperCase() : null,
        responsavel_legal: payload.responsavel_legal || null,
        updated_at: new Date().toISOString(),
      };
      if (data?.id) {
        const { error } = await supabase
          .from("config_locador")
          .update(row)
          .eq("id", data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("config_locador").insert(row);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success("Configurações salvas.");
      qc.invalidateQueries({ queryKey: ["config_locador"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const fe: typeof errors = {};
      for (const issue of parsed.error.issues) {
        fe[issue.path[0] as keyof FormData] = issue.message;
      }
      setErrors(fe);
      return;
    }
    save.mutate(parsed.data);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="flex items-center gap-3">
        <Building2 className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Configurações da empresa
          </h1>
          <p className="text-sm text-muted-foreground">
            Dados do locador usados nos contratos e recibos.
          </p>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Cadastro de CNPJ</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="razao_social">Razão social *</Label>
                <Input
                  id="razao_social"
                  value={form.razao_social}
                  onChange={(e) =>
                    setForm({ ...form, razao_social: e.target.value })
                  }
                  maxLength={255}
                />
                {errors.razao_social && (
                  <p className="text-xs text-destructive">{errors.razao_social}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="cnpj">CNPJ</Label>
                <Input
                  id="cnpj"
                  inputMode="numeric"
                  placeholder="00.000.000/0000-00"
                  value={formatCNPJ(form.cnpj)}
                  onChange={(e) =>
                    setForm({ ...form, cnpj: onlyDigits(e.target.value) })
                  }
                  maxLength={18}
                />
                {errors.cnpj && (
                  <p className="text-xs text-destructive">{errors.cnpj}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="endereco">Endereço</Label>
                <Input
                  id="endereco"
                  value={form.endereco ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, endereco: e.target.value })
                  }
                  maxLength={255}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="cidade">Cidade</Label>
                  <Input
                    id="cidade"
                    value={form.cidade ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, cidade: e.target.value })
                    }
                    maxLength={120}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="uf">UF</Label>
                  <Input
                    id="uf"
                    value={form.uf ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        uf: e.target.value.toUpperCase().slice(0, 2),
                      })
                    }
                    maxLength={2}
                  />
                  {errors.uf && (
                    <p className="text-xs text-destructive">{errors.uf}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="responsavel_legal">Responsável legal</Label>
                <Input
                  id="responsavel_legal"
                  value={form.responsavel_legal ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, responsavel_legal: e.target.value })
                  }
                  maxLength={255}
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? "Salvando..." : "Salvar"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
