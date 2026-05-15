import { db } from "../db.js";
import { mcqQuestions, subjects } from "../../shared/schema.js";
import { eq } from "drizzle-orm";
import { count } from "drizzle-orm";

async function main() {
  const total = await db.select({ count: count() }).from(mcqQuestions);
  console.log("Total MCQ questions:", total[0].count);
  
  const bySubject = await db
    .select({ id: subjects.id, subjectName: subjects.subjectName, count: count(mcqQuestions.id) })
    .from(mcqQuestions)
    .innerJoin(subjects, eq(mcqQuestions.subjectId, subjects.id))
    .groupBy(subjects.id, subjects.subjectName);
  console.log("By subject:", JSON.stringify(bySubject, null, 2));
  
  // Show sample question
  const sample = await db.select({ questionText: mcqQuestions.questionText, options: mcqQuestions.options, correctOptionIndex: mcqQuestions.correctOptionIndex }).from(mcqQuestions).limit(1);
  console.log("\nSample question:", JSON.stringify(sample[0], null, 2));
}
main().then(() => process.exit(0)).catch(e => { console.error(e.message); process.exit(1); });
