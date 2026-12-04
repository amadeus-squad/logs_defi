import { formatDateFr } from "./ui";

const WIN_ANSI_EXTRA = {
  0x20ac: 0x80, // €
  0x201a: 0x82, // ‚
  0x2026: 0x85, // …
  0x2018: 0x91, // ‘
  0x2019: 0x92, // ’
  0x201c: 0x93, // “
  0x201d: 0x94, // ”
  0x2022: 0x95, // •
  0x2013: 0x96, // –
  0x2014: 0x97, // —
  0x0152: 0x8c, // Œ
  0x0153: 0x9c, // œ
  0x0178: 0x9f, // Ÿ
};

function encodePdfText(input) {
  const str = String(input ?? "").replace(/[\r\n\t]+/g, " ");
  let out = "";
  for (let i = 0; i < str.length; i++) {
    const cp = str.codePointAt(i);
    if (cp > 0xffff) i++;
    let byte = 0x3f; // '?'
    if (cp >= 0x20 && cp <= 0x7e) {
      byte = cp;
    } else if (cp >= 0xa0 && cp <= 0xff) {
      byte = cp;
    } else if (WIN_ANSI_EXTRA[cp] !== undefined) {
      byte = WIN_ANSI_EXTRA[cp];
    }
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) {
      out += "\\" + String.fromCharCode(byte);
    } else if (byte >= 0x20 && byte <= 0x7e) {
      out += String.fromCharCode(byte);
    } else {
      out += "\\" + byte.toString(8).padStart(3, "0");
    }
  }
  return out;
}

function wrapText(text, maxChars) {
  const clean = String(text ?? "").replace(/[\r\n\t]+/g, " ").trim();
  if (!clean) return ["—"];
  const words = clean.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word.length > maxChars ? word.slice(0, maxChars - 1) + "…" : word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += " " + word;
    } else {
      lines.push(current);
      current = word.length > maxChars ? word.slice(0, maxChars - 1) + "…" : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function buildLogsPdfBlob({
  logs,
  groups,
  critiques,
  periodeLabel,
  level,
  component,
  query,
}) {
  // A4 portrait: 595 x 842 pt
  const W = 595;
  const H = 842;
  const ML = 42;
  const MR = 42;
  const BOTTOM = 52;

  const pages = [];
  let cmds = [];
  let y = H - 48;

  function pushPage() {
    if (cmds.length) pages.push(cmds);
    cmds = [];
    y = H - 48;
  }

  function ensureSpace(needed) {
    if (y - needed < BOTTOM) {
      pushPage();
    }
  }

  function text(str, x, yPos, { font = "F1", size = 10, color = "0.17 0.14 0.12" } = {}) {
    cmds.push(`BT ${color} rg /${font} ${size} Tf ${x.toFixed(1)} ${yPos.toFixed(1)} Td (${encodePdfText(str)}) Tj ET`);
  }

  function line(x1, y1, x2, y2, { width = 0.6, color = "0.82 0.78 0.72" } = {}) {
    cmds.push(`${width} w ${color} RG ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`);
  }

  function rect(x, yPos, w, h, { fill = "0.95 0.93 0.89" } = {}) {
    cmds.push(`${fill} rg ${x.toFixed(1)} ${yPos.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  }

  // En-tête du rapport
  text("logs·défi — Rapport d'historique des erreurs", ML, y, {
    font: "F2",
    size: 16,
    color: "0.17 0.14 0.12",
  });
  y -= 18;
  const genDate = new Date().toLocaleString("fr-FR");
  text(`Généré le ${genDate}`, ML, y, {
    font: "F1",
    size: 9,
    color: "0.42 0.38 0.33",
  });
  y -= 14;

  const filtres = [
    `Période : ${periodeLabel}`,
    `Niveau : ${level || "Tous"}`,
    `Composant : ${component || "Tous"}`,
    query ? `Recherche : "${query}"` : null,
  ]
    .filter(Boolean)
    .join("   |   ");
  text(filtres, ML, y, { font: "F3", size: 8, color: "0.42 0.38 0.33" });
  y -= 14;
  line(ML, y, W - MR, y, { width: 1, color: "0.60 0.24 0.13" });
  y -= 20;

  // Résumé KPIs
  rect(ML, y - 26, W - ML - MR, 34, { fill: "0.95 0.93 0.89" });
  text(`Occurrences : ${logs.length}`, ML + 12, y - 13, { font: "F2", size: 10 });
  text(`Critiques : ${critiques}`, ML + 165, y - 13, {
    font: "F2",
    size: 10,
    color: "0.60 0.24 0.13",
  });
  text(`Types d'erreur : ${groups.length}`, ML + 310, y - 13, { font: "F2", size: 10 });
  y -= 46;

  // Section 1 : Résumé regroupé
  text("1. Résumé par type d'erreur", ML, y, { font: "F2", size: 12 });
  y -= 16;

  rect(ML, y - 6, W - ML - MR, 18, { fill: "0.91 0.88 0.83" });
  text("NIVEAU", ML + 6, y, { font: "F2", size: 8, color: "0.35 0.30 0.26" });
  text("COMPOSANT", ML + 68, y, { font: "F2", size: 8, color: "0.35 0.30 0.26" });
  text("NB", ML + 140, y, { font: "F2", size: 8, color: "0.35 0.30 0.26" });
  text("MESSAGE", ML + 172, y, { font: "F2", size: 8, color: "0.35 0.30 0.26" });
  y -= 18;

  for (const g of groups) {
    const msgLines = wrapText(g.message, 62).slice(0, 2);
    const rowH = Math.max(16, msgLines.length * 12 + 6);
    ensureSpace(rowH + 6);
    const nivColor =
      g.level === "CRITICAL" || g.level === "ERROR"
        ? "0.60 0.24 0.13"
        : g.level === "WARNING"
          ? "0.72 0.48 0.08"
          : "0.10 0.38 0.47";
    text(g.level || "ERROR", ML + 6, y, { font: "F2", size: 8.5, color: nivColor });
    text(g.component || "—", ML + 68, y, { font: "F3", size: 8.5 });
    text(String(g.count), ML + 140, y, { font: "F2", size: 9 });
    msgLines.forEach((l, i) => {
      text(l, ML + 172, y - i * 11.5, { font: "F1", size: 8.8 });
    });
    y -= rowH;
    line(ML, y + 6, W - MR, y + 6, { width: 0.4 });
  }

  y -= 16;
  ensureSpace(44);

  // Section 2 : Historique chronologique complet
  text(`2. Historique chronologique (${logs.length} entrée${logs.length > 1 ? "s" : ""})`, ML, y, {
    font: "F2",
    size: 12,
  });
  y -= 16;

  rect(ML, y - 6, W - ML - MR, 18, { fill: "0.91 0.88 0.83" });
  text("DATE", ML + 6, y, { font: "F2", size: 8, color: "0.35 0.30 0.26" });
  text("NIVEAU", ML + 88, y, { font: "F2", size: 8, color: "0.35 0.30 0.26" });
  text("REF", ML + 148, y, { font: "F2", size: 8, color: "0.35 0.30 0.26" });
  text("COMP.", ML + 216, y, { font: "F2", size: 8, color: "0.35 0.30 0.26" });
  text("MESSAGE", ML + 272, y, { font: "F2", size: 8, color: "0.35 0.30 0.26" });
  y -= 18;

  for (const item of logs) {
    const msgLines = wrapText(item.message, 46).slice(0, 2);
    const rowH = Math.max(15, msgLines.length * 11 + 5);
    ensureSpace(rowH + 6);
    const nivColor =
      item.level === "CRITICAL" || item.level === "ERROR"
        ? "0.60 0.24 0.13"
        : item.level === "WARNING"
          ? "0.72 0.48 0.08"
          : "0.10 0.38 0.47";
    text(formatDateFr(item.ts), ML + 6, y, { font: "F3", size: 7.8, color: "0.35 0.30 0.26" });
    text(item.level || "ERROR", ML + 88, y, { font: "F2", size: 7.8, color: nivColor });
    text(`ERR-${item.id || "—"}`, ML + 148, y, { font: "F3", size: 7.8 });
    text(String(item.component || "—").slice(0, 10), ML + 216, y, { font: "F3", size: 7.8 });
    msgLines.forEach((l, i) => {
      text(l, ML + 272, y - i * 10.5, { font: "F1", size: 8.2 });
    });
    y -= rowH;
    line(ML, y + 5, W - MR, y + 5, { width: 0.3 });
  }

  pushPage();

  // Pied de page numéroté sur chaque page
  const totalPages = pages.length;
  pages.forEach((pageCmds, idx) => {
    pageCmds.push(
      `BT 0.45 0.40 0.35 rg /F3 8 Tf ${ML} 26 Td (${encodePdfText(
        `logs·défi — Page ${idx + 1} / ${totalPages}`
      )}) Tj ET`
    );
  });

  // Assemblage PDF 1.4
  // Objets : 1 Catalog, 2 Pages, 3..5 Fonts (F1 Helvetica, F2 Helvetica-Bold, F3 Courier),
  // puis pour chaque page : (PageObj, ContentObj)
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  addObj(""); // 1: Catalog (rempli après)
  addObj(""); // 2: Pages (rempli après)
  const f1 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const f2 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const f3 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>");

  const pageIds = [];
  for (const pageCmds of pages) {
    const stream = pageCmds.join("\n");
    const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[0] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((body, idx) => {
    offsets.push(pdf.length);
    pdf += `${idx + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  return new Blob([pdf], { type: "application/pdf" });
}
