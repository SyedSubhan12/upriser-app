/**
 * Seed MCQ Questions
 *
 * Seeds the database with sample MCQ questions across 4 subjects:
 * Accounting, Biology, Mathematics, and Physics.
 *
 * Run with: npx tsx server/scripts/seed-mcq-questions.ts
 */

import { db } from "../db.js";
import { subjects, mcqQuestions } from "../../shared/schema.js";
import { ilike, or, eq } from "drizzle-orm";
import { randomUUID } from "crypto";

async function getSubjectId(name: string): Promise<string | null> {
    const [row] = await db
        .select({ id: subjects.id, subjectName: subjects.subjectName })
        .from(subjects)
        .where(eq(subjects.subjectName, name))
        .limit(1);
    return row?.id ?? null;
}

async function main() {
    console.log("🔍 Resolving subject IDs...");

    const accountingId = await getSubjectId("Accounting");
    const biologyId = await getSubjectId("Biology");
    const mathematicsId = await getSubjectId("Mathematics");
    const physicsId = await getSubjectId("Physics");

    const missing = [
        !accountingId && "Accounting",
        !biologyId && "Biology",
        !mathematicsId && "Mathematics",
        !physicsId && "Physics",
    ].filter(Boolean);

    if (missing.length > 0) {
        console.error(`❌ Could not find subjects: ${missing.join(", ")}`);
        console.error("   Run the subject seed script first: npx tsx server/seed-all-subjects.ts");
        process.exit(1);
    }

    console.log(`  ✅ Accounting: ${accountingId}`);
    console.log(`  ✅ Biology:    ${biologyId}`);
    console.log(`  ✅ Mathematics: ${mathematicsId}`);
    console.log(`  ✅ Physics:    ${physicsId}`);

    const questions = [
        // ─── ACCOUNTING (10 questions) ───────────────────────────────────────
        {
            subjectId: accountingId!,
            questionText: "Which accounting principle requires businesses to record expenses in the same period as the revenues they helped generate?",
            options: [
                { label: "A", text: "Consistency principle" },
                { label: "B", text: "Matching principle" },
                { label: "C", text: "Prudence principle" },
                { label: "D", text: "Going concern principle" },
            ],
            correctOptionIndex: 1,
            explanation: "The matching principle (accruals concept) states that expenses should be recognised in the same period as the revenues they helped to generate.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: accountingId!,
            questionText: "A business purchases machinery for $50,000. After 5 years the residual value is $5,000. Using the straight-line method, what is the annual depreciation charge?",
            options: [
                { label: "A", text: "$10,000" },
                { label: "B", text: "$9,000" },
                { label: "C", text: "$5,000" },
                { label: "D", text: "$45,000" },
            ],
            correctOptionIndex: 1,
            explanation: "Straight-line depreciation = (Cost − Residual value) ÷ Useful life = ($50,000 − $5,000) ÷ 5 = $9,000 per year.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: accountingId!,
            questionText: "Which of the following is classified as a current liability?",
            options: [
                { label: "A", text: "Bank loan repayable in 3 years" },
                { label: "B", text: "Trade payables" },
                { label: "C", text: "Debentures" },
                { label: "D", text: "Ordinary share capital" },
            ],
            correctOptionIndex: 1,
            explanation: "Trade payables are amounts owed to suppliers that are due within 12 months, making them current liabilities.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: accountingId!,
            questionText: "The gross profit margin of a business is 40% and its revenue is $200,000. What is the cost of goods sold?",
            options: [
                { label: "A", text: "$80,000" },
                { label: "B", text: "$120,000" },
                { label: "C", text: "$140,000" },
                { label: "D", text: "$160,000" },
            ],
            correctOptionIndex: 1,
            explanation: "Gross profit = 40% × $200,000 = $80,000. Cost of goods sold = Revenue − Gross profit = $200,000 − $80,000 = $120,000.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: accountingId!,
            questionText: "Which document is sent by a seller to a buyer to correct an overcharge on a previous invoice?",
            options: [
                { label: "A", text: "Debit note" },
                { label: "B", text: "Credit note" },
                { label: "C", text: "Remittance advice" },
                { label: "D", text: "Goods received note" },
            ],
            correctOptionIndex: 1,
            explanation: "A credit note is issued by the seller to reduce the amount owed by the buyer, for example when there has been an overcharge or goods are returned.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: accountingId!,
            questionText: "In a partnership, the capital accounts are maintained under the fixed capital method. Where are drawings recorded?",
            options: [
                { label: "A", text: "Capital account" },
                { label: "B", text: "Current account" },
                { label: "C", text: "Appropriation account" },
                { label: "D", text: "Revaluation account" },
            ],
            correctOptionIndex: 1,
            explanation: "Under the fixed capital method, drawings, share of profit/loss, interest on capital and salaries are recorded in the current account, keeping the capital account fixed.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: accountingId!,
            questionText: "Which ratio measures how efficiently a business collects cash from its credit customers?",
            options: [
                { label: "A", text: "Current ratio" },
                { label: "B", text: "Inventory turnover" },
                { label: "C", text: "Trade receivables days" },
                { label: "D", text: "Gearing ratio" },
            ],
            correctOptionIndex: 2,
            explanation: "Trade receivables days (debtor days) = (Trade receivables ÷ Revenue) × 365. It measures the average number of days to collect payment from customers.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: accountingId!,
            questionText: "A business has total assets of $500,000 and total liabilities of $200,000. What is the equity?",
            options: [
                { label: "A", text: "$200,000" },
                { label: "B", text: "$300,000" },
                { label: "C", text: "$500,000" },
                { label: "D", text: "$700,000" },
            ],
            correctOptionIndex: 1,
            explanation: "Equity = Total assets − Total liabilities = $500,000 − $200,000 = $300,000 (fundamental accounting equation).",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: accountingId!,
            questionText: "Under which inventory valuation method is the most recently purchased inventory assumed to be sold first?",
            options: [
                { label: "A", text: "FIFO" },
                { label: "B", text: "LIFO" },
                { label: "C", text: "Weighted average" },
                { label: "D", text: "Specific identification" },
            ],
            correctOptionIndex: 1,
            explanation: "LIFO (Last In, First Out) assumes the most recently purchased items are sold first. FIFO assumes the oldest stock is sold first.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: accountingId!,
            questionText: "A company's profit before tax is $60,000. Tax is charged at 25%. What is the profit after tax?",
            options: [
                { label: "A", text: "$15,000" },
                { label: "B", text: "$40,000" },
                { label: "C", text: "$45,000" },
                { label: "D", text: "$75,000" },
            ],
            correctOptionIndex: 2,
            explanation: "Tax = 25% × $60,000 = $15,000. Profit after tax = $60,000 − $15,000 = $45,000.",
            difficulty: "easy" as const,
            marks: 1,
        },

        // ─── BIOLOGY (10 questions) ──────────────────────────────────────────
        {
            subjectId: biologyId!,
            questionText: "Which organelle is responsible for producing ATP through aerobic respiration?",
            options: [
                { label: "A", text: "Ribosome" },
                { label: "B", text: "Nucleus" },
                { label: "C", text: "Mitochondrion" },
                { label: "D", text: "Chloroplast" },
            ],
            correctOptionIndex: 2,
            explanation: "Mitochondria carry out oxidative phosphorylation to produce the majority of ATP in aerobic respiration via the electron transport chain.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: biologyId!,
            questionText: "What is the role of messenger RNA (mRNA) in protein synthesis?",
            options: [
                { label: "A", text: "It carries amino acids to the ribosome" },
                { label: "B", text: "It carries the genetic code from DNA to the ribosome" },
                { label: "C", text: "It catalyses the formation of peptide bonds" },
                { label: "D", text: "It unwinds the DNA double helix during transcription" },
            ],
            correctOptionIndex: 1,
            explanation: "mRNA is transcribed from DNA in the nucleus and carries the codon sequence to ribosomes in the cytoplasm, directing the order of amino acids during translation.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: biologyId!,
            questionText: "Which process describes the movement of water molecules from a region of higher water potential to a region of lower water potential across a partially permeable membrane?",
            options: [
                { label: "A", text: "Active transport" },
                { label: "B", text: "Diffusion" },
                { label: "C", text: "Osmosis" },
                { label: "D", text: "Facilitated diffusion" },
            ],
            correctOptionIndex: 2,
            explanation: "Osmosis is the net movement of water molecules from a region of higher water potential to a region of lower water potential through a partially permeable membrane.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: biologyId!,
            questionText: "During which phase of mitosis do chromosomes align at the cell's equatorial plate?",
            options: [
                { label: "A", text: "Prophase" },
                { label: "B", text: "Metaphase" },
                { label: "C", text: "Anaphase" },
                { label: "D", text: "Telophase" },
            ],
            correctOptionIndex: 1,
            explanation: "During metaphase, chromosomes are moved to the metaphase plate (cell equator) by spindle fibres attaching to centromeres.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: biologyId!,
            questionText: "What is the base pairing rule for DNA, where adenine always pairs with?",
            options: [
                { label: "A", text: "Cytosine" },
                { label: "B", text: "Guanine" },
                { label: "C", text: "Uracil" },
                { label: "D", text: "Thymine" },
            ],
            correctOptionIndex: 3,
            explanation: "In DNA, adenine (A) pairs with thymine (T) via two hydrogen bonds, while guanine (G) pairs with cytosine (C) via three hydrogen bonds.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: biologyId!,
            questionText: "Which type of white blood cell produces antibodies?",
            options: [
                { label: "A", text: "Neutrophil" },
                { label: "B", text: "B lymphocyte (plasma cell)" },
                { label: "C", text: "T lymphocyte" },
                { label: "D", text: "Macrophage" },
            ],
            correctOptionIndex: 1,
            explanation: "B lymphocytes differentiate into plasma cells upon activation, which then secrete large quantities of specific antibodies against an antigen.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: biologyId!,
            questionText: "What is the overall equation for aerobic respiration?",
            options: [
                { label: "A", text: "C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + ATP" },
                { label: "B", text: "6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂" },
                { label: "C", text: "C₆H₁₂O₆ → 2C₃H₆O₃ + ATP" },
                { label: "D", text: "C₆H₁₂O₆ + 6H₂O → 6CO₂ + 12H₂ + ATP" },
            ],
            correctOptionIndex: 0,
            explanation: "Aerobic respiration: glucose + oxygen → carbon dioxide + water + ATP energy. This releases approximately 36–38 ATP molecules per glucose.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: biologyId!,
            questionText: "A plant cell is placed in a solution with a lower water potential than the cell's contents. What will happen?",
            options: [
                { label: "A", text: "The cell will become turgid" },
                { label: "B", text: "The cell will undergo plasmolysis" },
                { label: "C", text: "The cell will remain unchanged" },
                { label: "D", text: "The cell membrane will burst" },
            ],
            correctOptionIndex: 1,
            explanation: "When placed in a more concentrated (lower water potential) solution, water leaves the cell by osmosis, causing the cytoplasm to shrink away from the cell wall — this is plasmolysis.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: biologyId!,
            questionText: "Which hormone is released by the pancreas when blood glucose levels are too high?",
            options: [
                { label: "A", text: "Glucagon" },
                { label: "B", text: "Adrenaline" },
                { label: "C", text: "Insulin" },
                { label: "D", text: "Thyroxine" },
            ],
            correctOptionIndex: 2,
            explanation: "Insulin is released by beta cells of the pancreatic islets of Langerhans when blood glucose rises. It stimulates cells to absorb glucose and promotes glycogen synthesis.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: biologyId!,
            questionText: "Which feature distinguishes a prokaryotic cell from a eukaryotic cell?",
            options: [
                { label: "A", text: "Presence of ribosomes" },
                { label: "B", text: "Presence of a cell membrane" },
                { label: "C", text: "Absence of a membrane-bound nucleus" },
                { label: "D", text: "Ability to carry out respiration" },
            ],
            correctOptionIndex: 2,
            explanation: "Prokaryotic cells lack a membrane-bound nucleus; their genetic material floats freely in the cytoplasm as a nucleoid region. Eukaryotic cells have a defined nucleus enclosed by a nuclear envelope.",
            difficulty: "medium" as const,
            marks: 1,
        },

        // ─── MATHEMATICS (10 questions) ─────────────────────────────────────
        {
            subjectId: mathematicsId!,
            questionText: "What is the value of the discriminant of the quadratic equation 2x² − 4x + 3 = 0?",
            options: [
                { label: "A", text: "−8" },
                { label: "B", text: "8" },
                { label: "C", text: "40" },
                { label: "D", text: "−40" },
            ],
            correctOptionIndex: 0,
            explanation: "Discriminant = b² − 4ac = (−4)² − 4(2)(3) = 16 − 24 = −8. Since it is negative, the equation has no real roots.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: mathematicsId!,
            questionText: "What is the gradient of the line passing through the points (2, 5) and (6, 13)?",
            options: [
                { label: "A", text: "1" },
                { label: "B", text: "2" },
                { label: "C", text: "3" },
                { label: "D", text: "4" },
            ],
            correctOptionIndex: 1,
            explanation: "Gradient = (y₂ − y₁) / (x₂ − x₁) = (13 − 5) / (6 − 2) = 8 / 4 = 2.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: mathematicsId!,
            questionText: "Simplify: (3x²y³)² ÷ (9x³y²)",
            options: [
                { label: "A", text: "xy⁴" },
                { label: "B", text: "x⁴y" },
                { label: "C", text: "xy" },
                { label: "D", text: "x⁴y⁴" },
            ],
            correctOptionIndex: 0,
            explanation: "(3x²y³)² = 9x⁴y⁶. Then 9x⁴y⁶ ÷ 9x³y² = x^(4−3) · y^(6−2) = xy⁴.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: mathematicsId!,
            questionText: "The nth term of a sequence is given by 3n − 1. What is the 10th term?",
            options: [
                { label: "A", text: "28" },
                { label: "B", text: "29" },
                { label: "C", text: "30" },
                { label: "D", text: "31" },
            ],
            correctOptionIndex: 1,
            explanation: "Substituting n = 10: 3(10) − 1 = 30 − 1 = 29.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: mathematicsId!,
            questionText: "A triangle has sides of length 5 cm, 12 cm and 13 cm. What type of triangle is it?",
            options: [
                { label: "A", text: "Acute-angled triangle" },
                { label: "B", text: "Obtuse-angled triangle" },
                { label: "C", text: "Right-angled triangle" },
                { label: "D", text: "Equilateral triangle" },
            ],
            correctOptionIndex: 2,
            explanation: "Check: 5² + 12² = 25 + 144 = 169 = 13². Since a² + b² = c², by the converse of Pythagoras' theorem, the triangle is right-angled.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: mathematicsId!,
            questionText: "Solve for x: 3(2x − 1) = 4x + 9",
            options: [
                { label: "A", text: "x = 4" },
                { label: "B", text: "x = 5" },
                { label: "C", text: "x = 6" },
                { label: "D", text: "x = 3" },
            ],
            correctOptionIndex: 2,
            explanation: "Expand: 6x − 3 = 4x + 9. Subtract 4x: 2x − 3 = 9. Add 3: 2x = 12. Divide by 2: x = 6.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: mathematicsId!,
            questionText: "What is the area of a circle with diameter 10 cm? (Give your answer in terms of π)",
            options: [
                { label: "A", text: "10π cm²" },
                { label: "B", text: "20π cm²" },
                { label: "C", text: "25π cm²" },
                { label: "D", text: "100π cm²" },
            ],
            correctOptionIndex: 2,
            explanation: "Radius = diameter ÷ 2 = 5 cm. Area = πr² = π(5)² = 25π cm².",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: mathematicsId!,
            questionText: "Factorise completely: 6x² + 7x − 3",
            options: [
                { label: "A", text: "(2x + 3)(3x − 1)" },
                { label: "B", text: "(3x − 1)(2x + 3)" },
                { label: "C", text: "(2x − 1)(3x + 3)" },
                { label: "D", text: "(3x + 1)(2x − 3)" },
            ],
            correctOptionIndex: 0,
            explanation: "Find two numbers that multiply to −18 (6 × −3) and add to 7: those are 9 and −2. Split: 6x² + 9x − 2x − 3 = 3x(2x + 3) − 1(2x + 3) = (3x − 1)(2x + 3).",
            difficulty: "hard" as const,
            marks: 1,
        },
        {
            subjectId: mathematicsId!,
            questionText: "If P(A) = 0.4 and P(B) = 0.3 and A and B are independent events, what is P(A ∩ B)?",
            options: [
                { label: "A", text: "0.7" },
                { label: "B", text: "0.58" },
                { label: "C", text: "0.12" },
                { label: "D", text: "0.1" },
            ],
            correctOptionIndex: 2,
            explanation: "For independent events, P(A ∩ B) = P(A) × P(B) = 0.4 × 0.3 = 0.12.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: mathematicsId!,
            questionText: "What is the value of log₂ 32?",
            options: [
                { label: "A", text: "4" },
                { label: "B", text: "5" },
                { label: "C", text: "6" },
                { label: "D", text: "16" },
            ],
            correctOptionIndex: 1,
            explanation: "log₂ 32 = log₂ 2⁵ = 5, since 2⁵ = 32.",
            difficulty: "easy" as const,
            marks: 1,
        },

        // ─── PHYSICS (10 questions) ──────────────────────────────────────────
        {
            subjectId: physicsId!,
            questionText: "An object is dropped from rest and falls for 3 seconds. What is its velocity just before it hits the ground? (g = 10 m/s²)",
            options: [
                { label: "A", text: "15 m/s" },
                { label: "B", text: "30 m/s" },
                { label: "C", text: "45 m/s" },
                { label: "D", text: "90 m/s" },
            ],
            correctOptionIndex: 1,
            explanation: "v = u + at = 0 + (10)(3) = 30 m/s. (Using g = 10 m/s² downwards, starting from rest.)",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: physicsId!,
            questionText: "What is the SI unit of electrical resistance?",
            options: [
                { label: "A", text: "Volt (V)" },
                { label: "B", text: "Ampere (A)" },
                { label: "C", text: "Watt (W)" },
                { label: "D", text: "Ohm (Ω)" },
            ],
            correctOptionIndex: 3,
            explanation: "Electrical resistance is measured in ohms (Ω), defined by Ohm's law as R = V/I.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: physicsId!,
            questionText: "Two resistors of 6 Ω and 3 Ω are connected in parallel. What is the combined resistance?",
            options: [
                { label: "A", text: "9 Ω" },
                { label: "B", text: "4.5 Ω" },
                { label: "C", text: "2 Ω" },
                { label: "D", text: "1 Ω" },
            ],
            correctOptionIndex: 2,
            explanation: "1/R = 1/R₁ + 1/R₂ = 1/6 + 1/3 = 1/6 + 2/6 = 3/6 = 1/2. Therefore R = 2 Ω.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: physicsId!,
            questionText: "Which of the following best describes the relationship between frequency and wavelength of a wave, if the wave speed is constant?",
            options: [
                { label: "A", text: "They are directly proportional" },
                { label: "B", text: "They are inversely proportional" },
                { label: "C", text: "They are equal" },
                { label: "D", text: "Frequency does not affect wavelength" },
            ],
            correctOptionIndex: 1,
            explanation: "v = fλ. If v is constant, then f = v/λ, meaning frequency and wavelength are inversely proportional.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: physicsId!,
            questionText: "A force of 20 N is applied to an object of mass 4 kg. What is the acceleration produced?",
            options: [
                { label: "A", text: "0.2 m/s²" },
                { label: "B", text: "5 m/s²" },
                { label: "C", text: "80 m/s²" },
                { label: "D", text: "16 m/s²" },
            ],
            correctOptionIndex: 1,
            explanation: "Newton's second law: F = ma, so a = F/m = 20/4 = 5 m/s².",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: physicsId!,
            questionText: "What happens to the pressure of an ideal gas if its volume is halved at constant temperature?",
            options: [
                { label: "A", text: "It halves" },
                { label: "B", text: "It stays the same" },
                { label: "C", text: "It doubles" },
                { label: "D", text: "It quadruples" },
            ],
            correctOptionIndex: 2,
            explanation: "Boyle's Law states PV = constant at fixed temperature. If V is halved, P must double to keep PV constant.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: physicsId!,
            questionText: "Which type of electromagnetic radiation has the highest frequency?",
            options: [
                { label: "A", text: "Radio waves" },
                { label: "B", text: "Visible light" },
                { label: "C", text: "X-rays" },
                { label: "D", text: "Gamma rays" },
            ],
            correctOptionIndex: 3,
            explanation: "Gamma rays have the highest frequency (and therefore the highest energy and shortest wavelength) in the electromagnetic spectrum.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: physicsId!,
            questionText: "An object has a kinetic energy of 200 J and a mass of 4 kg. What is its speed?",
            options: [
                { label: "A", text: "5 m/s" },
                { label: "B", text: "10 m/s" },
                { label: "C", text: "50 m/s" },
                { label: "D", text: "100 m/s" },
            ],
            correctOptionIndex: 1,
            explanation: "KE = ½mv². So v² = 2KE/m = (2 × 200)/4 = 100. Therefore v = √100 = 10 m/s.",
            difficulty: "medium" as const,
            marks: 1,
        },
        {
            subjectId: physicsId!,
            questionText: "What is the charge of a proton?",
            options: [
                { label: "A", text: "Zero" },
                { label: "B", text: "+1.6 × 10⁻¹⁹ C" },
                { label: "C", text: "−1.6 × 10⁻¹⁹ C" },
                { label: "D", text: "+1.6 × 10¹⁹ C" },
            ],
            correctOptionIndex: 1,
            explanation: "A proton carries a positive elementary charge of +1.6 × 10⁻¹⁹ coulombs. Electrons carry an equal but opposite charge.",
            difficulty: "easy" as const,
            marks: 1,
        },
        {
            subjectId: physicsId!,
            questionText: "A wave has a frequency of 50 Hz and a wavelength of 4 m. What is the wave speed?",
            options: [
                { label: "A", text: "12.5 m/s" },
                { label: "B", text: "46 m/s" },
                { label: "C", text: "200 m/s" },
                { label: "D", text: "54 m/s" },
            ],
            correctOptionIndex: 2,
            explanation: "Wave speed v = fλ = 50 Hz × 4 m = 200 m/s.",
            difficulty: "easy" as const,
            marks: 1,
        },
    ];

    console.log(`\n📝 Inserting ${questions.length} MCQ questions...`);

    const withIds = questions.map(q => ({ ...q, id: randomUUID(), source: "manual" as const }));
    const inserted = await db.insert(mcqQuestions).values(withIds).returning({ id: mcqQuestions.id });

    console.log(`✅ Successfully inserted ${inserted.length} questions.`);

    const counts = await db.select({
        subjectId: mcqQuestions.subjectId,
    }).from(mcqQuestions);

    const summary: Record<string, number> = {};
    for (const row of counts) {
        summary[row.subjectId] = (summary[row.subjectId] ?? 0) + 1;
    }

    console.log("\n📊 Question counts per subject:");
    const subjectNames: Record<string, string> = {
        [accountingId!]: "Accounting",
        [biologyId!]: "Biology",
        [mathematicsId!]: "Mathematics",
        [physicsId!]: "Physics",
    };
    for (const [id, count] of Object.entries(summary)) {
        console.log(`   ${subjectNames[id] ?? id}: ${count}`);
    }
}

main().then(() => process.exit(0)).catch(e => { console.error("❌ Seed failed:", e.message); process.exit(1); });
