import jsPDF from "jspdf";
import { supabase } from "@/integrations/supabase/client";
import templateRaw from "@/templates/contrato.md?raw";

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("pt-BR") : "____";
const fmtBRL = (v: number | null | undefined) =>
  Number(v ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
const ok = (b: boolean | null | undefined) =>
  b === true ? "OK" : b === false ? "NÃO OK" : "—";

async function fetchAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateContratoPDF(contratoId: string) {
  // 1. Fetch everything
  const { data: contrato, error: ce } = await supabase
    .from("contratos")
    .select("*, moto:motos(*), locatario:locatarios(*)")
    .eq("id", contratoId)
    .single();
  if (ce) throw ce;

  const { data: locador } = await supabase
    .from("config_locador")
    .select("*")
    .limit(1)
    .maybeSingle();

  const { data: vistoria } = await supabase
    .from("vistorias")
    .select("*")
    .eq("contrato_id", contratoId)
    .eq("tipo", "entrega")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let fotos: { url: string; legenda: string | null }[] = [];
  if (vistoria) {
    const { data: fotoRows } = await supabase
      .from("vistoria_fotos")
      .select("*")
      .eq("vistoria_id", vistoria.id);
    if (fotoRows?.length) {
      const signed = await Promise.all(
        fotoRows.map(async (f) => {
          const { data: u } = await supabase.storage
            .from("vistorias")
            .createSignedUrl(f.storage_path, 3600);
          return { url: u?.signedUrl ?? null, legenda: f.legenda };
        }),
      );
      fotos = signed.filter((s): s is { url: string; legenda: string | null } => !!s.url);
    }
  }

  // 2. Substitute placeholders
  const today = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const map: Record<string, string> = {
    "locador.cnpj": locador?.cnpj ?? "____",
    "locador.cidade": locador?.cidade ?? "____",
    "locador.endereco": [locador?.endereco, locador?.cidade, locador?.uf]
      .filter(Boolean)
      .join(", ") || "____",
    "contrato.data_atual": today,
    "locatario.nome": contrato.locatario?.nome ?? "____",
    "locatario.cpf": contrato.locatario?.cpf ?? "____",
    "locatario.rg": contrato.locatario?.rg ?? "____",
    "locatario.cnh_numero": contrato.locatario?.cnh_numero ?? "____",
    "locatario.cnh_categoria": contrato.locatario?.cnh_categoria ?? "____",
    "locatario.cnh_validade": fmtDate(contrato.locatario?.cnh_validade),
    "locatario.endereco": contrato.locatario?.endereco ?? "____",
    "locatario.telefone": contrato.locatario?.telefone ?? "____",
    "locatario.email": contrato.locatario?.email ?? "____",
    "moto.marca_modelo": contrato.moto?.marca_modelo ?? "____",
    "moto.placa": contrato.moto?.placa ?? "____",
    "moto.ano": String(contrato.moto?.ano ?? "____"),
    "moto.chassi": contrato.moto?.chassi ?? "____",
    "moto.renavam": contrato.moto?.renavam ?? "____",
    "contrato.data_inicio": fmtDate(contrato.data_inicio),
    "contrato.data_fim": fmtDate(contrato.data_fim),
    "contrato.valor_semanal": fmtBRL(contrato.valor_semanal),
    "contrato.caucao": fmtBRL(contrato.caucao),
    "vistoria.km": vistoria?.km != null ? String(vistoria.km) : "____",
    "vistoria.data": fmtDate(vistoria?.data),
    "vistoria.nivel_combustivel": vistoria?.nivel_combustivel ?? "____",
    "vistoria.pneus_ok": ok(vistoria?.pneus_ok),
    "vistoria.freios_ok": ok(vistoria?.freios_ok),
    "vistoria.carenagem_ok": ok(vistoria?.carenagem_ok),
    "vistoria.retrovisores_ok": ok(vistoria?.retrovisores_ok),
    "vistoria.farol_ok": ok(vistoria?.farol_ok),
    "vistoria.painel_ok": ok(vistoria?.painel_ok),
    "vistoria.banco_ok": ok(vistoria?.banco_ok),
    "vistoria.observacoes": vistoria?.observacoes ?? "—",
  };

  // Strip the explanatory header (lines before the first ===== divider)
  const dividerIdx = templateRaw.indexOf("==========");
  const body = dividerIdx >= 0
    ? templateRaw.slice(templateRaw.indexOf("\n", dividerIdx) + 1)
    : templateRaw;

  const filled = body.replace(/\{\{([^}]+)\}\}/g, (_m, key) => {
    const v = map[key.trim()];
    return v ?? `{{${key}}}`;
  });

  // 3. Render PDF
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 48;
  const marginTop = 56;
  const marginBottom = 56;
  const contentW = pageW - marginX * 2;
  let y = marginTop;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const lineH = 13;

  const ensureSpace = (h: number) => {
    if (y + h > pageH - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  for (const rawLine of filled.split("\n")) {
    const line = rawLine.replace(/^=+$/g, "").trimEnd();

    if (line === "") {
      y += lineH * 0.5;
      continue;
    }

    // Heading detection
    const isTitle = /^(CONTRATO|ZIPMOTOS|ANEXO)/.test(line);
    const isClausula = /^CLÁUSULA\s/.test(line) || line === "QUALIFICAÇÃO DAS PARTES";
    const isSignature = line.startsWith("-----");

    if (isSignature) {
      ensureSpace(lineH * 2);
      doc.setDrawColor(120);
      doc.line(marginX, y, pageW - marginX, y);
      y += lineH;
      continue;
    }

    if (isTitle) {
      ensureSpace(lineH * 2);
      const isSubtitle = line === "ZIPMOTOS";
      doc.setFont("helvetica", "bold");
      if (isSubtitle) {
        doc.setFontSize(10);
        doc.setTextColor(232, 115, 12); // orange brand
      } else {
        doc.setFontSize(14);
        doc.setTextColor(20, 20, 20);
      }
      const wrapped = doc.splitTextToSize(line, contentW);
      for (const w of wrapped) {
        ensureSpace(16);
        doc.text(w, pageW / 2, y, { align: "center" });
        y += isSubtitle ? 14 : 18;
      }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      y += isSubtitle ? 6 : 4;
      continue;
    }

    if (isClausula) {
      ensureSpace(lineH * 2);
      y += 4;
      doc.setFont("helvetica", "bold");
      const wrapped = doc.splitTextToSize(line, contentW);
      for (const w of wrapped) {
        ensureSpace(lineH);
        doc.text(w, marginX, y);
        y += lineH;
      }
      doc.setFont("helvetica", "normal");
      continue;
    }

    // Body line with optional **bold** segments
    const renderBoldLine = (text: string) => {
      const wrapped = doc.splitTextToSize(text, contentW);
      for (const w of wrapped) {
        ensureSpace(lineH);
        const segments = w.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
        let x = marginX;
        for (const seg of segments) {
          const isBold = seg.startsWith("**") && seg.endsWith("**");
          const txt = isBold ? seg.slice(2, -2) : seg;
          doc.setFont("helvetica", isBold ? "bold" : "normal");
          doc.text(txt, x, y);
          x += doc.getTextWidth(txt);
        }
        doc.setFont("helvetica", "normal");
        y += lineH;
      }
    };
    renderBoldLine(line);
  }

  // 4. Anexo I — fotos
  if (fotos.length > 0) {
    doc.addPage();
    y = marginTop;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("ANEXO I — FOTOS DA VISTORIA DE ENTREGA", pageW / 2, y, {
      align: "center",
    });
    y += 24;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);

    const cols = 2;
    const gap = 16;
    const imgW = (contentW - gap * (cols - 1)) / cols;
    const imgH = imgW * 0.75;
    let col = 0;
    let rowY = y;

    for (const foto of fotos) {
      const dataUrl = await fetchAsDataUrl(foto.url);
      if (!dataUrl) continue;
      if (rowY + imgH > pageH - marginBottom) {
        doc.addPage();
        rowY = marginTop;
        col = 0;
      }
      const x = marginX + col * (imgW + gap);
      try {
        const fmt = dataUrl.includes("image/png") ? "PNG" : "JPEG";
        doc.addImage(dataUrl, fmt, x, rowY, imgW, imgH, undefined, "FAST");
      } catch {
        // skip broken image
      }
      col++;
      if (col >= cols) {
        col = 0;
        rowY += imgH + gap;
      }
    }
  }

  const fileName = `contrato-${contrato.locatario?.nome?.replace(/\s+/g, "_") ?? "locatario"}-${contrato.moto?.placa ?? "moto"}.pdf`;
  doc.save(fileName);
}
