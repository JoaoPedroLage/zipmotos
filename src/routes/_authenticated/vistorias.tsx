import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  ClipboardCheck,
  Trash2,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { assertArquivoImagemValido } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { useSort, sortRows, SortHeader } from "@/components/sortable-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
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

export const Route = createFileRoute("/_authenticated/vistorias")({
  component: VistoriasPage,
});

type Vistoria = Tables<"vistorias">;
type Contrato = Tables<"contratos">;
type Moto = Tables<"motos">;
type Locatario = Tables<"locatarios">;
type VistoriaFoto = Tables<"vistoria_fotos">;

type ContratoOpt = Pick<Contrato, "id" | "status"> & {
  moto: Pick<Moto, "placa" | "marca_modelo"> | null;
  locatario: Pick<Locatario, "nome"> | null;
};

type VistoriaRow = Vistoria & {
  contrato:
    | (Pick<Contrato, "id" | "status"> & {
        moto: Pick<Moto, "placa" | "marca_modelo"> | null;
        locatario: Pick<Locatario, "nome"> | null;
      })
    | null;
};

const TIPO_LABEL: Record<string, string> = {
  entrega: "Entrega",
  devolucao: "Devolução",
};

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("pt-BR") : "—";

const CHECKLIST: { key: keyof Vistoria; label: string }[] = [
  { key: "pneus_ok", label: "Pneus" },
  { key: "freios_ok", label: "Freios" },
  { key: "carenagem_ok", label: "Carenagem" },
  { key: "retrovisores_ok", label: "Retrovisores" },
  { key: "farol_ok", label: "Farol" },
  { key: "painel_ok", label: "Painel" },
  { key: "banco_ok", label: "Banco" },
];

const FOTOS_PREDEF: { key: string; label: string }[] = [
  { key: "frente", label: "Frente" },
  { key: "traseira", label: "Traseira" },
  { key: "lado_direito", label: "Lado direito" },
  { key: "lado_esquerdo", label: "Lado esquerdo" },
  { key: "painel_km", label: "Painel / KM" },
  { key: "chassi", label: "Chassi" },
  { key: "cnh", label: "CNH do locatário" },
];

function VistoriasPage() {
  const [newOpen, setNewOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const qc = useQueryClient();

  const { data: vistorias, isLoading } = useQuery({
    queryKey: ["vistorias"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vistorias")
        .select(
          "*, contrato:contratos(id, status, moto:motos(placa, marca_modelo), locatario:locatarios(nome))",
        )
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as VistoriaRow[];
    },
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      // remove fotos do storage
      const { data: fotos } = await supabase
        .from("vistoria_fotos")
        .select("storage_path")
        .eq("vistoria_id", id);
      if (fotos && fotos.length) {
        await supabase.storage.from("vistorias").remove(fotos.map((f) => f.storage_path));
      }
      await supabase.from("vistoria_fotos").delete().eq("vistoria_id", id);
      const { error } = await supabase.from("vistorias").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Vistoria removida");
      qc.invalidateQueries({ queryKey: ["vistorias"] });
      setDeleteId(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { sort, toggle } = useSort<
    "data" | "tipo" | "moto" | "locatario" | "km" | "ciencia"
  >({ key: "data", dir: "desc" });
  const sorted = sortRows(vistorias ?? [], sort, {
    data: (v) => v.data,
    tipo: (v) => TIPO_LABEL[v.tipo] ?? v.tipo,
    moto: (v) => v.contrato?.moto?.placa ?? null,
    locatario: (v) => v.contrato?.locatario?.nome ?? null,
    km: (v) => v.km,
    ciencia: (v) => (v.ciencia_locatario ? 1 : 0),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Vistorias</h1>
          <p className="text-sm text-muted-foreground">
            Checklist de entrega e devolução com fotos.
          </p>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Nova vistoria
        </Button>
      </div>

      <div className="rounded-lg border border-border">
        {isLoading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : !vistorias || vistorias.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center text-muted-foreground">
            <ClipboardCheck className="h-8 w-8" />
            <p>Nenhuma vistoria registrada ainda.</p>
          </div>
        ) : (
          <div className="overflow-x-auto scrollbar-hide">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-xs uppercase text-muted-foreground">
                <tr>
                  <SortHeader label="Data" sortKey="data" sort={sort} onSort={toggle} />
                  <SortHeader label="Tipo" sortKey="tipo" sort={sort} onSort={toggle} />
                  <SortHeader label="Moto" sortKey="moto" sort={sort} onSort={toggle} />
                  <SortHeader label="Locatário" sortKey="locatario" sort={sort} onSort={toggle} />
                  <SortHeader label="KM" sortKey="km" sort={sort} onSort={toggle} />
                  <SortHeader label="Ciência" sortKey="ciencia" sort={sort} onSort={toggle} />
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((v) => (
                  <tr key={v.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3">{fmtDate(v.data)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={v.tipo === "entrega" ? "default" : "secondary"}>
                        {TIPO_LABEL[v.tipo] ?? v.tipo}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {v.contrato?.moto
                        ? `${v.contrato.moto.placa} — ${v.contrato.moto.marca_modelo}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3">{v.contrato?.locatario?.nome ?? "—"}</td>
                    <td className="px-4 py-3">{v.km ?? "—"}</td>
                    <td className="px-4 py-3">
                      {v.ciencia_locatario ? (
                        <CheckCircle2 className="h-4 w-4 text-primary" />
                      ) : (
                        <XCircle className="h-4 w-4 text-muted-foreground" />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setDetailId(v.id)}>
                        Detalhes
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteId(v.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <NovaVistoriaDialog open={newOpen} onOpenChange={setNewOpen} />
      <VistoriaDetailDialog id={detailId} onOpenChange={(o) => !o && setDetailId(null)} />

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover vistoria?</AlertDialogTitle>
            <AlertDialogDescription>
              As fotos também serão excluídas. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && deleteMut.mutate(deleteId)}>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ---------------- Nova vistoria ----------------

export function NovaVistoriaDialog({
  open,
  onOpenChange,
  defaultContratoId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  defaultContratoId?: string;
}) {
  const qc = useQueryClient();
  const [contratoId, setContratoId] = useState<string>(defaultContratoId ?? "");
  const [tipo, setTipo] = useState<"entrega" | "devolucao">("entrega");
  const [data, setData] = useState(() => new Date().toISOString().slice(0, 10));
  const [km, setKm] = useState<string>("");
  const [combustivel, setCombustivel] = useState<string>("");
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [notas, setNotas] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [ciencia, setCiencia] = useState(false);
  const [fotosPredef, setFotosPredef] = useState<Record<string, File | null>>({});
  const [fotosExtras, setFotosExtras] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      setContratoId(defaultContratoId ?? "");
      setTipo("entrega");
      setData(new Date().toISOString().slice(0, 10));
      setKm("");
      setCombustivel("");
      setChecks({});
      setNotas("");
      setObservacoes("");
      setCiencia(false);
      setFotosPredef({});
      setFotosExtras([]);
    } else if (defaultContratoId) {
      setContratoId(defaultContratoId);
    }
  }, [open, defaultContratoId]);

  const { data: contratos } = useQuery({
    queryKey: ["contratos-para-vistoria"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contratos")
        .select("id, status, moto:motos(placa, marca_modelo), locatario:locatarios(nome)")
        .in("status", ["pendente_vistoria", "ativo"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as ContratoOpt[];
    },
    enabled: open,
  });

  const contratoSel = useMemo(
    () => contratos?.find((c) => c.id === contratoId),
    [contratos, contratoId],
  );

  async function handleSave() {
    if (!contratoId) {
      toast.error("Selecione um contrato");
      return;
    }
    // Regras de negócio: ciência sempre obrigatória; entrega exige as 7 fotos.
    if (!ciencia) {
      toast.error("É obrigatório registrar a ciência do locatário");
      return;
    }
    if (tipo === "entrega") {
      const faltando = FOTOS_PREDEF.filter((f) => !fotosPredef[f.key]);
      if (faltando.length) {
        toast.error(`Fotos obrigatórias faltando: ${faltando.map((f) => f.label).join(", ")}`);
        return;
      }
    } else if (tipo === "devolucao") {
      const enviadas = FOTOS_PREDEF.filter((f) => fotosPredef[f.key]).length + fotosExtras.length;
      if (enviadas < 3) {
        toast.error("Vistoria de devolução exige pelo menos 3 fotos do estado de devolução");
        return;
      }
    }
    setSaving(true);
    try {
      // 1. cria vistoria
      const { data: vist, error: vErr } = await supabase
        .from("vistorias")
        .insert({
          contrato_id: contratoId,
          tipo,
          data,
          km: km ? Number(km) : null,
          nivel_combustivel: combustivel || null,
          pneus_ok: checks.pneus_ok ?? null,
          freios_ok: checks.freios_ok ?? null,
          carenagem_ok: checks.carenagem_ok ?? null,
          retrovisores_ok: checks.retrovisores_ok ?? null,
          farol_ok: checks.farol_ok ?? null,
          painel_ok: checks.painel_ok ?? null,
          banco_ok: checks.banco_ok ?? null,
          checklist_notas: notas || null,
          observacoes: observacoes || null,
          ciencia_locatario: ciencia,
        })
        .select()
        .single();
      if (vErr) throw vErr;

      // 2. upload das fotos (uma a uma para detectar falhas).
      // Limites centralizados em @/lib/schemas.
      const MIME_TO_EXT: Record<string, string> = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "image/heic": "heic",
        "image/heif": "heif",
      };
      const uploaded: { path: string; legenda: string }[] = [];
      const allFiles: { file: File; legenda: string }[] = [
        ...FOTOS_PREDEF.flatMap((f) => {
          const file = fotosPredef[f.key];
          return file ? [{ file, legenda: f.label }] : [];
        }),
        ...fotosExtras.map((file) => ({ file, legenda: "Extra" })),
      ];
      for (const { file, legenda } of allFiles) {
        try {
          assertArquivoImagemValido(file);
        } catch (e) {
          toast.error(`${file.name}: ${(e as Error).message}`);
          continue;
        }
        const ext = MIME_TO_EXT[file.type] ?? "bin";
        const path = `${vist.id}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("vistorias").upload(path, file, {
          contentType: file.type,
          upsert: false,
        });
        if (upErr) {
          toast.error(`Falha ao subir ${file.name}: ${upErr.message}`);
          continue;
        }
        uploaded.push({ path, legenda });
      }
      if (uploaded.length) {
        const { error: fErr } = await supabase.from("vistoria_fotos").insert(
          uploaded.map((u) => ({
            vistoria_id: vist.id,
            storage_path: u.path,
            legenda: u.legenda,
          })),
        );
        if (fErr) throw fErr;
      }

      // 3. transição de status quando vistoria de ENTREGA é concluída (ciência)
      if (tipo === "entrega" && ciencia && contratoSel) {
        const { error: cErr } = await supabase
          .from("contratos")
          .update({ status: "ativo" })
          .eq("id", contratoId)
          .eq("status", "pendente_vistoria");
        if (cErr) throw cErr;

        // moto -> alugada
        const { data: contratoFull } = await supabase
          .from("contratos")
          .select("moto_id")
          .eq("id", contratoId)
          .single();
        if (contratoFull?.moto_id) {
          await supabase.from("motos").update({ status: "alugada" }).eq("id", contratoFull.moto_id);
        }

        // cobranças aguardando -> pendente
        await supabase
          .from("cobrancas")
          .update({ status: "pendente" })
          .eq("contrato_id", contratoId)
          .eq("status", "aguardando");
      }

      // 4. devolução: encerrar contrato e liberar moto
      if (tipo === "devolucao") {
        const { data: contratoFull } = await supabase
          .from("contratos")
          .select("moto_id")
          .eq("id", contratoId)
          .single();
        await supabase.from("contratos").update({ status: "encerrado" }).eq("id", contratoId);
        if (contratoFull?.moto_id) {
          await supabase
            .from("motos")
            .update({ status: "disponivel" })
            .eq("id", contratoFull.moto_id);
        }
      }

      toast.success("Vistoria registrada");
      qc.invalidateQueries({ queryKey: ["vistorias"] });
      qc.invalidateQueries({ queryKey: ["contratos"] });
      qc.invalidateQueries({ queryKey: ["motos"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onOpenChange(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erro ao salvar";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl md:max-w-3xl lg:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Nova vistoria</DialogTitle>
          <DialogDescription>Checklist e fotos do estado da moto.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
              <Label>Contrato</Label>
              <Select value={contratoId} onValueChange={setContratoId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um contrato" />
                </SelectTrigger>
                <SelectContent>
                  {contratos?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.moto?.placa} · {c.locatario?.nome} ({c.status})
                    </SelectItem>
                  ))}
                  {contratos && contratos.length === 0 && (
                    <div className="px-2 py-1.5 text-sm text-muted-foreground">
                      Nenhum contrato disponível
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as "entrega" | "devolucao")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="entrega">Entrega</SelectItem>
                  <SelectItem value="devolucao">Devolução</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Data</Label>
              <Input type="date" value={data} onChange={(e) => setData(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label>KM atual</Label>
              <Input
                type="number"
                value={km}
                onChange={(e) => setKm(e.target.value)}
                placeholder="12345"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Nível de combustível</Label>
              <Select value={combustivel} onValueChange={setCombustivel}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vazio">Vazio</SelectItem>
                  <SelectItem value="1/4">1/4</SelectItem>
                  <SelectItem value="1/2">1/2</SelectItem>
                  <SelectItem value="3/4">3/4</SelectItem>
                  <SelectItem value="cheio">Cheio</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2 rounded-md border border-border p-3">
            <p className="text-sm font-medium">Checklist</p>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
              {CHECKLIST.map((item) => (
                <label
                  key={item.key as string}
                  className="flex cursor-pointer items-center gap-2 rounded-md p-2 hover:bg-accent"
                >
                  <Checkbox
                    checked={!!checks[item.key as string]}
                    onCheckedChange={(c) =>
                      setChecks((prev) => ({
                        ...prev,
                        [item.key as string]: !!c,
                      }))
                    }
                  />
                  <span className="text-sm">{item.label} OK</span>
                </label>
              ))}
            </div>
            <Textarea
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Notas do checklist (arranhões, peças soltas...)"
              rows={2}
            />
          </div>

          <div className="space-y-3 rounded-md border border-border p-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Fotos obrigatórias</p>
              <span className="text-xs text-muted-foreground">
                {FOTOS_PREDEF.filter((f) => fotosPredef[f.key]).length}/{FOTOS_PREDEF.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {FOTOS_PREDEF.map((f) => {
                const file = fotosPredef[f.key];
                const done = !!file;
                return (
                  <label
                    key={f.key}
                    className={cn(
                      "relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed p-3 text-center transition-colors",
                      done
                        ? "border-primary/50 bg-primary/5"
                        : "border-border hover:border-primary/40 active:bg-muted",
                    )}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      onChange={(e) =>
                        setFotosPredef((prev) => ({
                          ...prev,
                          [f.key]: e.target.files?.[0] ?? null,
                        }))
                      }
                    />
                    {done ? (
                      <CheckCircle2 className="h-5 w-5 text-primary" />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-muted-foreground" />
                    )}
                    <span className="text-xs font-medium leading-tight">{f.label}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {done ? "tocar para trocar" : "tocar para tirar foto"}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="space-y-1.5 border-t border-border pt-3">
              <Label className="text-xs">Fotos adicionais (opcional)</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  multiple
                  className="h-11"
                  onChange={(e) => setFotosExtras(e.target.files ? Array.from(e.target.files) : [])}
                />
                <Upload className="h-4 w-4 text-muted-foreground" />
              </div>
              {fotosExtras.length > 0 && (
                <p className="text-xs text-muted-foreground">{fotosExtras.length} extra(s)</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Observações</Label>
            <Textarea
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              rows={2}
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-border p-3">
            <Checkbox checked={ciencia} onCheckedChange={(c) => setCiencia(!!c)} />
            <span className="text-sm">
              Locatário deu ciência do estado da moto
              <span className="block text-xs text-muted-foreground">
                Entrega: ativa contrato e marca moto como alugada. Devolução: encerra contrato e
                libera moto.
              </span>
            </span>
          </label>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Salvando..." : "Salvar vistoria"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------- Detalhes ----------------

export function VistoriaDetailDialog({
  id,
  onOpenChange,
}: {
  id: string | null;
  onOpenChange: (o: boolean) => void;
}) {
  const open = !!id;

  const { data: vistoria } = useQuery({
    queryKey: ["vistoria", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vistorias")
        .select(
          "*, contrato:contratos(id, moto:motos(placa, marca_modelo), locatario:locatarios(nome))",
        )
        .eq("id", id!)
        .single();
      if (error) throw error;
      return data as unknown as VistoriaRow;
    },
    enabled: open,
  });

  const { data: fotos } = useQuery({
    queryKey: ["vistoria-fotos", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vistoria_fotos")
        .select("*")
        .eq("vistoria_id", id!);
      if (error) throw error;
      // signed URLs
      const withUrl = await Promise.all(
        (data as VistoriaFoto[]).map(async (f) => {
          const { data: u } = await supabase.storage
            .from("vistorias")
            .createSignedUrl(f.storage_path, 3600);
          return { ...f, url: u?.signedUrl ?? null };
        }),
      );
      return withUrl;
    },
    enabled: open,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl md:max-w-3xl lg:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Vistoria {vistoria && TIPO_LABEL[vistoria.tipo]}</DialogTitle>
          <DialogDescription>
            {vistoria?.contrato?.moto?.placa} · {vistoria?.contrato?.locatario?.nome} ·{" "}
            {fmtDate(vistoria?.data)}
          </DialogDescription>
        </DialogHeader>

        {vistoria && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-muted-foreground">KM</span>
                <p>{vistoria.km ?? "—"}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Combustível</span>
                <p>{vistoria.nivel_combustivel ?? "—"}</p>
              </div>
            </div>

            <div className="rounded-md border border-border p-3">
              <p className="mb-2 font-medium">Checklist</p>
              <div className="grid grid-cols-2 gap-1">
                {CHECKLIST.map((it) => {
                  const val = vistoria[it.key] as boolean | null;
                  return (
                    <div key={it.key as string} className="flex items-center gap-2">
                      {val === true ? (
                        <CheckCircle2 className="h-4 w-4 text-primary" />
                      ) : val === false ? (
                        <XCircle className="h-4 w-4 text-destructive" />
                      ) : (
                        <span className="h-4 w-4 text-muted-foreground">—</span>
                      )}
                      <span>{it.label}</span>
                    </div>
                  );
                })}
              </div>
              {vistoria.checklist_notas && (
                <p className="mt-2 text-muted-foreground">{vistoria.checklist_notas}</p>
              )}
            </div>

            {vistoria.observacoes && (
              <div>
                <span className="text-muted-foreground">Observações</span>
                <p>{vistoria.observacoes}</p>
              </div>
            )}

            <div>
              <p className="mb-2 font-medium">Fotos</p>
              {!fotos || fotos.length === 0 ? (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <ImageIcon className="h-4 w-4" />
                  Sem fotos
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {fotos.map((f) => (
                    <a
                      key={f.id}
                      href={f.url ?? "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="block overflow-hidden rounded-md border border-border"
                    >
                      {f.url ? (
                        <img
                          src={f.url}
                          alt={f.legenda ?? ""}
                          className="aspect-square w-full object-cover"
                        />
                      ) : (
                        <div className="aspect-square w-full bg-muted" />
                      )}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
