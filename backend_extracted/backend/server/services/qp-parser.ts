// @ts-ignore
import pdf from "pdf-parse/lib/pdf-parse.js";

export interface ParsedQuestionPaperQuestion {
  questionNumber: number;
  questionText: string;
  options: { label: string; text: string }[];
  correctOptionIndex: number;
  warnings: string[];
  parseStatus: "parsed" | "needs_review";
}

export interface QuestionPaperParseResult {
  questions: ParsedQuestionPaperQuestion[];
  warnings: string[];
  textLength: number;
}

const OPTION_LABELS = ["A", "B", "C", "D"] as const;

export async function parseQuestionPaperPdf(
  pdfBuffer: Buffer,
  answerKey: string[] = [],
): Promise<QuestionPaperParseResult> {
  // @ts-ignore - pdf-parse lacks official ES module typings but imports correctly
  const parsed = await pdf(pdfBuffer);
  const text = normalizeQuestionPaperText(parsed.text || "");

  if (text.length < 100) {
    return {
      questions: [],
      warnings: ["PDF has too little selectable text; OCR/manual review is required."],
      textLength: text.length,
    };
  }

  const lines = text.split("\n").map(line => line.trim()).filter(Boolean);
  const blocks = splitQuestionBlocks(lines);
  const questions = blocks
    .map(block => parseQuestionBlock(block, answerKey))
    .filter((question): question is ParsedQuestionPaperQuestion => Boolean(question));

  const warnings: string[] = [];
  if (blocks.length === 0) warnings.push("No numbered question blocks were detected.");
  if (questions.length === 0) warnings.push("No complete A-D MCQs were detected.");
  if (blocks.length > questions.length) warnings.push(`${blocks.length - questions.length} detected question block(s) were incomplete.`);

  return { questions, warnings, textLength: text.length };
}

function normalizeQuestionPaperText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[–—]/g, "-")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitQuestionBlocks(lines: string[]): Array<{ questionNumber: number; lines: string[] }> {
  const blocks: Array<{ questionNumber: number; lines: string[] }> = [];
  let current: { questionNumber: number; lines: string[] } | null = null;

  for (const line of lines) {
    const start = matchQuestionStart(line);
    if (start) {
      if (current) blocks.push(current);
      current = { questionNumber: start.questionNumber, lines: [start.remainder || ""] };
      continue;
    }

    if (current && !isBoilerplateLine(line)) {
      current.lines.push(line);
    }
  }

  if (current) blocks.push(current);
  return blocks.filter(block => block.questionNumber >= 1 && block.questionNumber <= 100);
}

function matchQuestionStart(line: string): { questionNumber: number; remainder: string } | null {
  if (/^(page|©|copyright|turn over|[0-9]+\s+ucles)/i.test(line)) return null;
  const match = line.match(/^([1-9]\d?)[.)]?\s+(.+)/);
  if (!match) return null;

  const questionNumber = parseInt(match[1], 10);
  const remainder = match[2].trim();
  if (/^(mark|marks|answer|section)\b/i.test(remainder)) return null;

  return { questionNumber, remainder };
}

function isBoilerplateLine(line: string): boolean {
  return /^(©|ucLES|cambridge|page \d+|turn over|\[\d+\])$/i.test(line.trim());
}

function parseQuestionBlock(
  block: { questionNumber: number; lines: string[] },
  answerKey: string[],
): ParsedQuestionPaperQuestion | null {
  const warnings: string[] = [];
  const lines = block.lines.filter(Boolean);
  let optionStarts = findOptionLineStarts(lines);

  if (optionStarts.length < 4) {
    const inline = parseInlineOptions(lines.join(" "));
    if (inline) {
      optionStarts = inline.optionStarts;
      lines.splice(0, lines.length, ...inline.lines);
    }
  }

  const orderedStarts = OPTION_LABELS
    .map(label => optionStarts.find(start => start.label === label))
    .filter((start): start is { label: string; index: number; text: string } => Boolean(start));

  if (orderedStarts.length !== 4) return null;

  const firstOptionIndex = orderedStarts[0].index;
  const questionText = cleanText(lines.slice(0, firstOptionIndex).join(" "));
  if (questionText.length < 5) return null;

  const options = orderedStarts.map((start, idx) => {
    const next = orderedStarts[idx + 1];
    const optionLines = lines.slice(start.index, next ? next.index : lines.length);
    const firstLineText = start.text;
    const continuation = optionLines.slice(1).join(" ");
    return {
      label: start.label,
      text: cleanText([firstLineText, continuation].filter(Boolean).join(" ")),
    };
  });

  if (options.some(option => option.text.length === 0)) warnings.push("One or more options parsed as empty.");
  if (new Set(options.map(option => option.text.toLowerCase())).size !== 4) warnings.push("Duplicate option text detected.");

  const answer = answerKey[block.questionNumber - 1]?.trim().toUpperCase();
  const correctOptionIndex = OPTION_LABELS.indexOf(answer as any);
  if (correctOptionIndex < 0) warnings.push("No matching Mark Scheme answer found; answer needs review.");

  return {
    questionNumber: block.questionNumber,
    questionText,
    options,
    correctOptionIndex: correctOptionIndex >= 0 ? correctOptionIndex : 0,
    warnings,
    parseStatus: warnings.length > 0 ? "needs_review" : "parsed",
  };
}

function findOptionLineStarts(lines: string[]) {
  return lines
    .map((line, index) => {
      const match = line.match(/^([A-D])(?:[.)]|\s)\s*(.+)$/);
      return match ? { label: match[1], index, text: match[2].trim() } : null;
    })
    .filter((value): value is { label: string; index: number; text: string } => Boolean(value));
}

function parseInlineOptions(flat: string): { lines: string[]; optionStarts: Array<{ label: string; index: number; text: string }> } | null {
  const matches = Array.from(flat.matchAll(/\b([A-D])\s+(.+?)(?=\s+[A-D]\s+|$)/g));
  if (matches.length < 4) return null;

  const firstOptionAt = matches[0].index ?? -1;
  if (firstOptionAt < 0) return null;

  const questionLine = flat.slice(0, firstOptionAt).trim();
  const optionLines = matches.slice(0, 4).map(match => `${match[1]} ${match[2].trim()}`);
  const lines = [questionLine, ...optionLines].filter(Boolean);
  return { lines, optionStarts: findOptionLineStarts(lines) };
}

function cleanText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
