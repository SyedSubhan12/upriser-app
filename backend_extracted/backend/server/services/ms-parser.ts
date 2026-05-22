// @ts-ignore
import pdf from 'pdf-parse/lib/pdf-parse.js';

/**
 * Automatically parses MCQ answers from CAIE Mark Scheme PDF buffer.
 * Matches lines like "1 A", "2 C", or "1 A 11 B 21 C 31 D" and returns the ordered list.
 */
export async function parseMarkSchemePdf(pdfBuffer: Buffer): Promise<string[]> {
  // @ts-ignore - pdf-parse lacks official ES module typings but imports correctly
  const parsed = await pdf(pdfBuffer);
  const text = normalizeMarkSchemeText(parsed.text || '');

  if (!text) {
    throw new Error('No text content extracted from Mark Scheme PDF');
  }

  const lines = text.split('\n');
  const answersMap = new Map<number, string>();

  for (const line of lines) {
    parseInlineAnswerPairs(line, answersMap);
  }

  parseQuestionAnswerRows(lines, answersMap);

  const sortedQNums = Array.from(answersMap.keys()).sort((a, b) => a - b);

  if (sortedQNums.length === 0) {
    throw new Error('No valid MCQ answer keys found in Mark Scheme text');
  }

  const maxQNum = Math.max(...sortedQNums);

  // CAIE MCQ papers usually have between 30 and 50 questions, but keep this
  // broad for other boards and subjects that still use A-D objective answers.
  if (maxQNum < 10 || maxQNum > 100) {
    throw new Error(`Parsed suspicious number of questions: ${maxQNum}`);
  }

  const answers: string[] = [];
  for (let i = 1; i <= maxQNum; i++) {
    const ans = answersMap.get(i);
    answers.push(ans || '?');
  }

  return answers;
}

function normalizeMarkSchemeText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[–—]/g, '-')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function parseInlineAnswerPairs(line: string, answersMap: Map<number, string>): void {
  // Pattern: number (1-100) followed by whitespace/punctuation, then A-D.
  // Handles "1 A", "1. A", "1 - A", and repeated rows like "1 A 11 B".
  const pattern = /(?:^|\s)([1-9]\d?)(?:\s|[.)-])+\s*([A-D])(?:\s|$)/g;
  let match;
  while ((match = pattern.exec(line)) !== null) {
    const qNum = parseInt(match[1], 10);
    const answer = match[2];

    if (qNum >= 1 && qNum <= 100) {
      answersMap.set(qNum, answer);
    }
  }
}

function parseQuestionAnswerRows(lines: string[], answersMap: Map<number, string>): void {
  for (let i = 0; i < lines.length - 1; i++) {
    const current = lines[i].trim();
    const next = lines[i + 1].trim();

    if (!/^questions?\b/i.test(current) && !/^q(?:uestion)?\s*(?:no\.?|number)?\b/i.test(current)) {
      continue;
    }

    if (!/^answers?\b/i.test(next) && !/^key\b/i.test(next)) {
      continue;
    }

    const qNums = current.match(/\b[1-9]\d?\b/g)?.map(n => parseInt(n, 10)) || [];
    const answerLetters = next.match(/\b[A-D]\b/g) || [];

    qNums.forEach((qNum, idx) => {
      const answer = answerLetters[idx];
      if (qNum >= 1 && qNum <= 100 && answer) {
        answersMap.set(qNum, answer);
      }
    });
  }

  // Some PDFs extract tables as:
  // 1 2 3 4 5
  // A C D B A
  // without row labels. Treat adjacent numeric/letter-only rows as answer rows.
  for (let i = 0; i < lines.length - 1; i++) {
    const qNums = lines[i].trim().match(/\b[1-9]\d?\b/g)?.map(n => parseInt(n, 10)) || [];
    const answerLetters = lines[i + 1].trim().match(/\b[A-D]\b/g) || [];

    if (qNums.length < 5 || qNums.length !== answerLetters.length) {
      continue;
    }

    const numericOnly = lines[i].replace(/\b[1-9]\d?\b/g, '').replace(/\s/g, '').length === 0;
    const answersOnly = lines[i + 1].replace(/\b[A-D]\b/g, '').replace(/\s/g, '').length === 0;
    if (!numericOnly || !answersOnly) {
      continue;
    }

    qNums.forEach((qNum, idx) => {
      const answer = answerLetters[idx];
      if (qNum >= 1 && qNum <= 100 && answer) {
        answersMap.set(qNum, answer);
      }
    });
  }
}
