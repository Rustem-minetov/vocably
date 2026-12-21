import type { PartOfSpeech } from "@/data/seed-words";

export interface ParsedCSVWord {
  english: string;
  russian: string;
  definition: string;
  partOfSpeech: PartOfSpeech;
  example: string;
  ipa: string;
}

const VALID_POS = new Set<string>(["noun", "verb", "adjective", "adverb"]);

/**
 * Minimal RFC 4180 CSV parser supporting quoted values, escaped quotes, and commas inside fields.
 */
export function parseCSVRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);

  return rows;
}

export function parseWordCSV(text: string): {
  words: ParsedCSVWord[];
  errors: string[];
} {
  const rows = parseCSVRows(text);
  if (rows.length === 0) {
    return { words: [], errors: ["The CSV input is empty."] };
  }

  const headerLower = rows[0].map((c) => c.toLowerCase());
  const looksLikeHeader =
    headerLower.includes("english") ||
    headerLower.includes("word") ||
    headerLower.includes("russian") ||
    headerLower.includes("translation");

  const startIndex = looksLikeHeader ? 1 : 0;

  const colIdx = {
    english: looksLikeHeader
      ? Math.max(headerLower.indexOf("english"), headerLower.indexOf("word"))
      : 0,
    russian: looksLikeHeader
      ? Math.max(headerLower.indexOf("russian"), headerLower.indexOf("translation"))
      : 1,
    definition: looksLikeHeader ? headerLower.indexOf("definition") : 2,
    partOfSpeech: looksLikeHeader
      ? Math.max(headerLower.indexOf("partofspeech"), headerLower.indexOf("pos"), headerLower.indexOf("part_of_speech"))
      : 3,
    example: looksLikeHeader ? headerLower.indexOf("example") : 4,
    ipa: looksLikeHeader ? headerLower.indexOf("ipa") : 5,
  };

  if (colIdx.english < 0) colIdx.english = 0;
  if (colIdx.russian < 0) colIdx.russian = 1;
  if (colIdx.definition < 0) colIdx.definition = 2;

  const words: ParsedCSVWord[] = [];
  const errors: string[] = [];

  for (let i = startIndex; i < rows.length; i++) {
    const r = rows[i];
    const lineNum = i + 1;
    const english = (r[colIdx.english] ?? "").trim();
    const russian = (r[colIdx.russian] ?? "").trim();
    const definition = (r[colIdx.definition] ?? "").trim();
    const rawPos = (colIdx.partOfSpeech >= 0 ? r[colIdx.partOfSpeech] ?? "" : "")
      .trim()
      .toLowerCase();
    const example = (colIdx.example >= 0 ? r[colIdx.example] ?? "" : "").trim();
    const ipa = (colIdx.ipa >= 0 ? r[colIdx.ipa] ?? "" : "").trim();

    if (!english || !russian) {
      errors.push(`Row ${lineNum}: missing english word or russian translation.`);
      continue;
    }

    const partOfSpeech: PartOfSpeech = VALID_POS.has(rawPos)
      ? (rawPos as PartOfSpeech)
      : "noun";

    words.push({
      english,
      russian,
      definition: definition || russian,
      partOfSpeech,
      example,
      ipa,
    });
  }

  return { words, errors };
}
