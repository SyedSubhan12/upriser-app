import { db } from "../db.js";
import { fileAssets, subjects } from "../../shared/schema.js";
import { eq, and } from "drizzle-orm";
import { parseMarkSchemePdf } from "./ms-parser.js";
import { parseQuestionPaperPdf } from "./qp-parser.js";
import * as mcqStorage from "../mcq-storage.js";

/**
 * Triggered automatically when a past paper file asset is uploaded.
 * Uses deterministic QP/MS parsing only. No AI extraction is used here.
 */
export async function triggerAutomaticDigitization(fileAsset: any, fileBuffer: Buffer) {
    try {
        console.log(`[AUTO-DIGITIZER] Starting automatic digitization check for file: ${fileAsset.id} (${fileAsset.fileName}, type: ${fileAsset.fileType})`);
        
        const { subjectId, year, session, paper, variant } = fileAsset;
        if (!subjectId || !year || !session || !paper || !variant) {
            console.log(`[AUTO-DIGITIZER] Missing required metadata on fileAsset for digitizing. Skipping.`);
            return;
        }

        // Helper: Download a PDF buffer from a public URL
        const downloadPdfBuffer = async (url: string): Promise<Buffer> => {
            console.log(`[AUTO-DIGITIZER] Fetching file from URL: ${url}`);
            const res = await fetch(url);
            if (!res.ok) {
                throw new Error(`Failed to download PDF from URL: ${url} (status: ${res.status})`);
            }
            return Buffer.from(await res.arrayBuffer());
        };

        const parseAndStoreAnswerKey = async (msBuffer: Buffer) => {
            const parsedAnswers = await parseMarkSchemePdf(msBuffer);
            if (parsedAnswers.length === 0) {
                console.log(`[AUTO-DIGITIZER] Mark Scheme parsed with no answers. Skipping answer-key upsert.`);
                return;
            }

            const answersStr = parsedAnswers.join(',');
            console.log(`[AUTO-DIGITIZER] Upserting answer key: ${answersStr}`);
            await mcqStorage.upsertMcqPastPaperAnswers({
                subjectId,
                year,
                session,
                paper,
                variant,
                answers: answersStr,
            });
        };

        const getStoredAnswerKey = async (): Promise<string[]> => {
            const existingAnswers = await mcqStorage.getMcqPastPaperAnswers({
                subjectId,
                year,
                session,
                paper,
                variant,
            });

            return existingAnswers
                ? existingAnswers.answers.split(',').map(answer => answer.trim())
                : [];
        };

        const importQuestionPaperDrafts = async (qpFile: any, qpBuffer: Buffer, msFile?: any) => {
            const answerKey = await getStoredAnswerKey();
            const parsed = await parseQuestionPaperPdf(qpBuffer, answerKey);
            const [subject] = await db.select().from(subjects).where(eq(subjects.id, subjectId)).limit(1);

            let created = 0;
            let updated = 0;

            for (const parsedQuestion of parsed.questions) {
                const existing = await mcqStorage.getMcqQuestionByPastPaperNumber({
                    subjectId,
                    year,
                    session,
                    paper,
                    variant,
                    questionNumber: parsedQuestion.questionNumber,
                });

                const record = {
                    subjectId,
                    boardId: subject?.boardId || null,
                    qualId: subject?.qualId || null,
                    branchId: subject?.branchId || null,
                    topicId: null,
                    questionText: parsedQuestion.questionText,
                    options: parsedQuestion.options,
                    correctOptionIndex: parsedQuestion.correctOptionIndex,
                    explanation: "",
                    difficulty: "medium" as const,
                    source: "extracted" as const,
                    sourceFileId: qpFile.id,
                    sourceMsFileId: msFile?.id || null,
                    year,
                    session,
                    paper,
                    variant,
                    questionNumber: parsedQuestion.questionNumber,
                    parseStatus: parsedQuestion.parseStatus,
                    parseWarnings: parsedQuestion.warnings,
                    tags: ["past-paper", `q${parsedQuestion.questionNumber}`],
                    bloomsLevel: "apply",
                    marks: 1,
                    isVerified: false,
                    createdBy: null,
                };

                if (existing) {
                    await mcqStorage.updateMcqQuestion(existing.id, record);
                    updated++;
                } else {
                    await mcqStorage.createMcqQuestion(record);
                    created++;
                }
            }

            console.log(
                `[AUTO-DIGITIZER] QP import complete for ${qpFile.id}: ${created} created, ${updated} updated, ${parsed.warnings.length} parser warning(s).`
            );
            if (parsed.warnings.length > 0) {
                console.warn(`[AUTO-DIGITIZER] QP parser warnings: ${parsed.warnings.join(' | ')}`);
            }
        };

        // Case 1: Uploaded file is a Mark Scheme
        if (fileAsset.fileType === 'ms') {
            console.log(`[AUTO-DIGITIZER] Parsing uploaded Mark Scheme...`);
            try {
                await parseAndStoreAnswerKey(fileBuffer);
            } catch (err: any) {
                console.error(`[AUTO-DIGITIZER] Error parsing Mark Scheme PDF:`, err.message);
                return;
            }

            // Find concurrent Question Paper (QP) only for logging/list readiness.
            console.log(`[AUTO-DIGITIZER] Searching for concurrent Question Paper...`);
            const [qpFile] = await db.select()
                .from(fileAssets)
                .where(and(
                    eq(fileAssets.subjectId, subjectId),
                    eq(fileAssets.year, year),
                    eq(fileAssets.session, session),
                    eq(fileAssets.paper, paper),
                    eq(fileAssets.variant, variant),
                    eq(fileAssets.fileType, 'qp')
                ))
                .limit(1);

            if (qpFile && qpFile.url) {
                console.log(`[AUTO-DIGITIZER] Concurrent Question Paper found: ${qpFile.id}. Importing draft MCQs...`);
                try {
                    const qpBuffer = await downloadPdfBuffer(qpFile.url);
                    await importQuestionPaperDrafts(qpFile, qpBuffer, fileAsset);
                } catch (err: any) {
                    console.error(`[AUTO-DIGITIZER] Error importing concurrent Question Paper:`, err.message);
                }
            } else {
                console.log(`[AUTO-DIGITIZER] No concurrent Question Paper found yet. Answer key is stored and will be used when the QP is uploaded.`);
            }
        }

        // Case 2: Uploaded file is a Question Paper
        else if (fileAsset.fileType === 'qp') {
            let msFile: any | undefined;
            // Find concurrent Mark Scheme (MS)
            console.log(`[AUTO-DIGITIZER] Searching for concurrent Mark Scheme...`);
            const [foundMsFile] = await db.select()
                .from(fileAssets)
                .where(and(
                    eq(fileAssets.subjectId, subjectId),
                    eq(fileAssets.year, year),
                    eq(fileAssets.session, session),
                    eq(fileAssets.paper, paper),
                    eq(fileAssets.variant, variant),
                    eq(fileAssets.fileType, 'ms')
                ))
                .limit(1);
            msFile = foundMsFile;

            if (msFile) {
                console.log(`[AUTO-DIGITIZER] Concurrent Mark Scheme found: ${msFile.id}`);
                
                // Parse MS answers first if not already parsed
                const existingAnswers = await mcqStorage.getMcqPastPaperAnswers({
                    subjectId,
                    year,
                    session,
                    paper,
                    variant,
                });

                if (!existingAnswers && msFile.url) {
                    console.log(`[AUTO-DIGITIZER] Answer key not present. Downloading and parsing Mark Scheme...`);
                    try {
                        const msBuffer = await downloadPdfBuffer(msFile.url);
                        await parseAndStoreAnswerKey(msBuffer);
                    } catch (err: any) {
                        console.error(`[AUTO-DIGITIZER] Error parsing concurrent Mark Scheme:`, err.message);
                    }
                } else if (existingAnswers) {
                    console.log(`[AUTO-DIGITIZER] Existing answer key found.`);
                }
            } else {
                console.log(`[AUTO-DIGITIZER] No concurrent Mark Scheme found yet. Draft questions will require answer review until the MS is uploaded.`);
            }

            try {
                await importQuestionPaperDrafts(fileAsset, fileBuffer, msFile);
            } catch (err: any) {
                console.error(`[AUTO-DIGITIZER] Error importing uploaded Question Paper:`, err.message);
            }
        }
    } catch (err: any) {
        console.error(`[AUTO-DIGITIZER] Unexpected error in triggerAutomaticDigitization:`, err);
    }
}
