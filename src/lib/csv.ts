export type CsvCell = string | number | boolean | null | undefined;

const FORMULA_PREFIX_RE = /^\s*[=+\-@]/;

function formatCsvCell(cell: CsvCell): string {
  if (cell === null || cell === undefined) {
    return "";
  }

  if (typeof cell === "number") {
    return Number.isFinite(cell) ? String(cell) : "";
  }

  if (typeof cell === "boolean") {
    return cell ? "true" : "false";
  }

  let text = String(cell);
  if (FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function buildSafeCsv(headers: string[], rows: CsvCell[][]): string {
  const headerLine = headers.map((h) => formatCsvCell(h)).join(",");
  const rowLines = rows.map((row) =>
    row.map((cell) => formatCsvCell(cell)).join(",")
  );
  return `\uFEFF${[headerLine, ...rowLines].join("\r\n")}`;
}

export function downloadCsv(filename: string, csvContent: string): void {
  if (typeof window === "undefined") return;

  const safeFilename = filename.endsWith(".csv")
    ? filename
    : `${filename}.csv`;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", safeFilename);
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
