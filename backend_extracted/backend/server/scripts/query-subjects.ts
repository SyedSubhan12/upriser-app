import { db } from "../db.js";
import { subjects } from "../../shared/schema.js";
import { ilike, or } from "drizzle-orm";

async function main() {
  const rows = await db.select({ id: subjects.id, subjectName: subjects.subjectName })
    .from(subjects)
    .where(or(
      ilike(subjects.subjectName, '%math%'),
      ilike(subjects.subjectName, '%biology%'),
      ilike(subjects.subjectName, '%accounting%'),
      ilike(subjects.subjectName, '%physics%'),
      ilike(subjects.subjectName, '%chemistry%'),
    ))
    .limit(20);
  console.log(JSON.stringify(rows, null, 2));
}
main().then(() => process.exit(0)).catch(e => { console.error(e.message); process.exit(1); });
