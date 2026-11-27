import type { SpreadsheetDocument, SpreadsheetDocumentRecord } from "../types";

export function createEmptySpreadsheet(rows = 8, columns = 6): SpreadsheetDocument {
  return {
    name: "Nova Planilha",
    rows: Array.from({ length: rows }, () => Array.from({ length: columns }, () => "")),
  };
}

export function fromStoredSpreadsheet(
  sheet: SpreadsheetDocument | SpreadsheetDocumentRecord | null | undefined,
): SpreadsheetDocument | null {
  if (!sheet || typeof sheet !== "object") return null;

  const name =
    typeof sheet.name === "string" && sheet.name.trim() ? sheet.name : "Nova Planilha";
  const source = sheet.rows;

  if (Array.isArray(source)) {
    return {
      name,
      rows: source.map((row) =>
        Array.isArray(row) ? row.map((cell) => (cell == null ? "" : String(cell))) : [],
      ),
    };
  }

  if (source && typeof source === "object") {
    const rows = Object.keys(source)
      .sort((left, right) => Number(left) - Number(right))
      .map((key) => {
        const row = (source as Record<string, unknown>)[key];
        return Array.isArray(row)
          ? row.map((cell) => (cell == null ? "" : String(cell)))
          : [];
      });
    return { name, rows };
  }

  return null;
}

export function toStoredSpreadsheet(
  sheet: SpreadsheetDocument | SpreadsheetDocumentRecord | null | undefined,
): SpreadsheetDocumentRecord {
  const normalized = fromStoredSpreadsheet(sheet) ?? createEmptySpreadsheet();

  return {
    name: normalized.name,
    rows: normalized.rows.reduce<Record<string, string[]>>((accumulator, row, index) => {
      accumulator[String(index)] = row.map((cell) => (cell == null ? "" : String(cell)));
      return accumulator;
    }, {}),
  };
}
