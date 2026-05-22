/**
 * MCQ AI Service — Solver + Generator
 * 
 * Pluggable AI layer for:
 * 1. Solving MCQs with explanations (RAG-style)
 * 2. Generating new MCQ questions from topic + difficulty
 * 3. Providing per-question feedback after student answers
 * 
 * Supports DeepSeek (default), Google Gemini, or OpenAI.
 */

// ============================================================================
// AI Provider Abstraction
// ============================================================================

interface AIProvider {
    generateText(prompt: string, systemPrompt?: string): Promise<string>;
    generateTextFromImage(prompt: string, imageBuffer: Buffer, mimeType: string, systemPrompt?: string): Promise<string>;
}

class GeminiProvider implements AIProvider {
    private apiKey: string;
    private model: string;

    constructor(apiKey: string, model = "gemini-2.0-flash") {
        this.apiKey = apiKey;
        this.model = model;
    }

    async generateText(prompt: string, systemPrompt?: string): Promise<string> {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
        const contents: any[] = [];
        if (systemPrompt) {
            contents.push({ role: "user", parts: [{ text: systemPrompt }] });
            contents.push({ role: "model", parts: [{ text: "Understood. I will follow these instructions." }] });
        }
        contents.push({ role: "user", parts: [{ text: prompt }] });

        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents,
                generationConfig: { temperature: 0.7, maxOutputTokens: 4096, topP: 0.9 },
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Gemini API error (${response.status}): ${errorText}`);
        }

        const data = await response.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    }

    async generateTextFromImage(prompt: string, imageBuffer: Buffer, mimeType: string, systemPrompt?: string): Promise<string> {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
        const contents: any[] = [
            {
                role: "user",
                parts: [
                    { text: systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt },
                    { inline_data: { mime_type: mimeType, data: imageBuffer.toString("base64") } },
                ],
            },
        ];

        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents,
                generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Gemini Vision API error (${response.status}): ${errorText}`);
        }

        const data = await response.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    }
}

class OpenAIProvider implements AIProvider {
    private apiKey: string;
    private model: string;

    constructor(apiKey: string, model = process.env.OPENAI_MODEL || "gpt-4.1-mini") {
        this.apiKey = apiKey;
        this.model = model;
    }

    private getBaseUrl(): string {
        const raw = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
        // Remove any trailing slash and whitespace
        return raw.trim().replace(/\/+$/,"");
    }

    async generateText(prompt: string, systemPrompt?: string): Promise<string> {
        const messages: any[] = [];
        if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
        messages.push({ role: "user", content: prompt });

        const url = this.getBaseUrl().includes('azure.com')
            ? `${this.getBaseUrl()}/openai/deployments/${this.model}/chat/completions?api-version=2023-05-15`
            : `${this.getBaseUrl()}/chat/completions`;
        console.log('Attempting request to URL:', url);
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(this.getBaseUrl().includes("azure.com")
                    ? { "api-key": this.apiKey }
                    : { "Authorization": `Bearer ${this.apiKey}` })
            },
            body: JSON.stringify({
                model: this.model,
                messages,
                temperature: 0.7,
                max_tokens: 4096,
                store: true,
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`OpenAI API error (${response.status}): ${errorText}`);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || "";
    }

    async generateTextFromImage(prompt: string, imageBuffer: Buffer, mimeType: string, systemPrompt?: string): Promise<string> {
        const messages: any[] = [];
        if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
        messages.push({
            role: "user",
            content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: `data:${mimeType};base64,${imageBuffer.toString("base64")}` } },
            ],
        });

        const url = this.getBaseUrl().includes('azure.com')
            ? `${this.getBaseUrl()}/openai/deployments/${this.model}/chat/completions?api-version=2023-05-15`
            : `${this.getBaseUrl()}/chat/completions`;

        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(this.getBaseUrl().includes("azure.com") 
                    ? { "api-key": this.apiKey } 
                    : { "Authorization": `Bearer ${this.apiKey}` }),
            },
            body: JSON.stringify({
                model: this.model,
                messages,
                temperature: 0.4,
                max_tokens: 4096,
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`OpenAI Vision API error (${response.status}): ${errorText}`);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || "";
    }
}

class DeepSeekProvider implements AIProvider {
    private apiKey: string;
    private model: string;

    constructor(apiKey: string, model = "deepseek-chat") {
        this.apiKey = apiKey;
        this.model = model;
    }

    async generateText(prompt: string, systemPrompt?: string): Promise<string> {
        const messages: any[] = [];
        if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
        messages.push({ role: "user", content: prompt });

        const response = await fetch("https://api.deepseek.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${this.apiKey}`,
            },
            body: JSON.stringify({
                model: this.model,
                messages,
                temperature: 0.1,
                max_tokens: 4096,
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`DeepSeek API error (${response.status}): ${errorText}`);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || "";
    }

    async generateTextFromImage(_prompt: string, _imageBuffer: Buffer, _mimeType: string, _systemPrompt?: string): Promise<string> {
        throw new Error("DeepSeek does not currently support a native vision API. Please use Gemini or OpenAI for image extraction.");
    }
}

class KimiProvider implements AIProvider {
    private apiKey: string;
    private model: string;

    constructor(apiKey: string, model = "moonshot-v1-8k") {
        this.apiKey = apiKey;
        this.model = model;
    }

    async generateText(prompt: string, systemPrompt?: string): Promise<string> {
        const messages: any[] = [];
        if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
        messages.push({ role: "user", content: prompt });

        const response = await fetch("https://api.moonshot.cn/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${this.apiKey}`,
            },
            body: JSON.stringify({
                model: this.model,
                messages,
                temperature: 0.7,
                max_tokens: 4096,
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Kimi API error (${response.status}): ${errorText}`);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || "";
    }

    async generateTextFromImage(_prompt: string, _imageBuffer: Buffer, _mimeType: string, _systemPrompt?: string): Promise<string> {
        // Moonshot doesn't have a native vision API yet in the same endpoint
        throw new Error("Kimi does not currently support a native vision API. Please use Gemini or OpenAI for image extraction.");
    }
}

// ============================================================================
// Initialize Provider
// ============================================================================

function getAIProvider(): AIProvider | null {
    const kimiKey = process.env.KIMI_API_KEY;
    const deepseekKey = process.env.DEEPSEEK_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    if (openaiKey) return new OpenAIProvider(openaiKey);
    if (kimiKey) return new KimiProvider(kimiKey);
    if (deepseekKey) return new DeepSeekProvider(deepseekKey);
    if (geminiKey) return new GeminiProvider(geminiKey);

    return null;
}

let _provider: AIProvider | null | undefined;
function provider(): AIProvider {
    if (_provider === undefined) {
        _provider = getAIProvider();
    }
    if (!_provider) {
        throw new Error("No AI provider configured. Set KIMI_API_KEY, DEEPSEEK_API_KEY, GEMINI_API_KEY or OPENAI_API_KEY in .env");
    }
    return _provider;
}

export function isAIConfigured(): boolean {
    return !!(process.env.KIMI_API_KEY || process.env.DEEPSEEK_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
}

// ============================================================================
// MCQ SOLVER — Solve a question with step-by-step explanation
// ============================================================================

interface SolveResult {
    selectedOptionIndex: number;
    explanation: string;
    confidence: number; // 0-100
    reasoning: string[];
}

const SOLVER_SYSTEM_PROMPT = `You are an expert exam tutor specializing in IGCSE, A-Level, and IB curricula.
When given an MCQ question, you must:
1. Analyze the question carefully
2. Consider each option
3. Provide step-by-step reasoning
4. Select the correct answer
5. Explain why the correct answer is right AND why others are wrong

Respond ONLY in this exact JSON format (no markdown, no code fences):
{
  "selectedOptionIndex": <number 0-3>,
  "explanation": "<clear explanation for students>",
  "confidence": <number 0-100>,
  "reasoning": ["<step 1>", "<step 2>", "..."]
}`;

export async function solveMcq(
    questionText: string,
    options: { label: string; text: string }[],
    context?: { subject?: string; topic?: string; board?: string },
): Promise<SolveResult> {
    const optionsStr = options.map((o, i) => `${o.label}. ${o.text}`).join("\n");
    const contextStr = context
        ? `\nContext: Subject: ${context.subject || "N/A"}, Topic: ${context.topic || "N/A"}, Board: ${context.board || "N/A"}`
        : "";

    const prompt = `Solve this MCQ question:
${contextStr}

Question: ${questionText}

Options:
${optionsStr}

Provide your answer in the specified JSON format.`;

    const raw = await provider().generateText(prompt, SOLVER_SYSTEM_PROMPT);

    try {
        // Extract JSON from response (handle markdown code fences if present)
        const jsonStr = raw.replace(/```json?\s*/g, "").replace(/```/g, "").trim();
        return JSON.parse(jsonStr);
    } catch (e) {
        console.error("Failed to parse solver response:", raw);
        throw new Error("AI solver returned invalid response format");
    }
}

// ============================================================================
// MCQ GENERATOR — Generate new questions from parameters
// ============================================================================

interface GenerateOptions {
    subject: string;
    topic: string;
    difficulty: "easy" | "medium" | "hard";
    count: number;
    board?: string;
    bloomsLevel?: string;
    style?: string; // e.g., "CAIE May/June style"
    existingQuestions?: string[]; // question texts to avoid duplication
}

interface GeneratedQuestion {
    questionText: string;
    options: { label: string; text: string }[];
    correctOptionIndex: number;
    explanation: string;
    difficulty: string;
    bloomsLevel: string;
    tags: string[];
}

const GENERATOR_SYSTEM_PROMPT = `You are an expert exam question writer for IGCSE, A-Level, and IB curricula.
Generate high-quality, exam-style MCQ questions that:
1. Are factually accurate and curriculum-aligned
2. Have plausible distractors (incorrect options)
3. Test specific learning objectives
4. Include clear, educational explanations
5. Vary in cognitive complexity (Bloom's taxonomy)

CRITICAL: Each question must have exactly 4 options (A, B, C, D).

Respond ONLY in this exact JSON format (no markdown, no code fences):
{
  "questions": [
    {
      "questionText": "<question>",
      "options": [
        {"label": "A", "text": "<option A>"},
        {"label": "B", "text": "<option B>"},
        {"label": "C", "text": "<option C>"},
        {"label": "D", "text": "<option D>"}
      ],
      "correctOptionIndex": <number 0-3>,
      "explanation": "<detailed explanation>",
      "difficulty": "<easy|medium|hard>",
      "bloomsLevel": "<remember|understand|apply|analyze|evaluate|create>",
      "tags": ["<tag1>", "<tag2>"]
    }
  ]
}`;

export async function generateMcqs(options: GenerateOptions): Promise<GeneratedQuestion[]> {
    const existingNotice = options.existingQuestions?.length
        ? `\nAvoid generating questions similar to these:\n${options.existingQuestions.slice(0, 5).map(q => `- ${q}`).join("\n")}`
        : "";

    const prompt = `Generate ${options.count} ${options.difficulty} difficulty MCQ question(s) for:
Subject: ${options.subject}
Topic: ${options.topic}
${options.board ? `Board/Curriculum: ${options.board}` : ""}
${options.bloomsLevel ? `Bloom's Level: ${options.bloomsLevel}` : ""}
${options.style ? `Style: ${options.style}` : ""}
${existingNotice}

Provide your response in the specified JSON format.`;

    const raw = await provider().generateText(prompt, GENERATOR_SYSTEM_PROMPT);

    try {
        const jsonStr = raw.replace(/```json?\s*/g, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(jsonStr);
        return parsed.questions || [];
    } catch (e) {
        console.error("Failed to parse generator response:", raw);
        throw new Error("AI generator returned invalid response format");
    }
}

// ============================================================================
// QUESTION FEEDBACK — Per-question AI feedback after student answers
// ============================================================================

interface FeedbackResult {
    isCorrect: boolean;
    feedback: string;
    hint?: string;
    relatedConcept?: string;
}

const FEEDBACK_SYSTEM_PROMPT = `You are a supportive, encouraging exam tutor.
When a student answers an MCQ question, provide:
1. Whether they got it right or wrong
2. A concise, educational explanation
3. If wrong: a hint for next time
4. A related concept they should review

Be encouraging but honest. Keep feedback under 150 words.

Respond ONLY in JSON (no markdown, no code fences):
{
  "isCorrect": <boolean>,
  "feedback": "<educational feedback>",
  "hint": "<hint if wrong, null if correct>",
  "relatedConcept": "<concept to review>"
}`;

export async function getQuestionFeedback(
    questionText: string,
    options: { label: string; text: string }[],
    correctIndex: number,
    selectedIndex: number,
    context?: { subject?: string; topic?: string },
): Promise<FeedbackResult> {
    const optionsStr = options.map((o, i) => `${o.label}. ${o.text}`).join("\n");
    const isCorrect = selectedIndex === correctIndex;

    const prompt = `A student just answered this MCQ:

Question: ${questionText}
${context?.subject ? `Subject: ${context.subject}` : ""}
${context?.topic ? `Topic: ${context.topic}` : ""}

Options:
${optionsStr}

Correct answer: ${options[correctIndex]?.label}
Student selected: ${options[selectedIndex]?.label} (${isCorrect ? "CORRECT" : "INCORRECT"})

Provide feedback.`;

    const raw = await provider().generateText(prompt, FEEDBACK_SYSTEM_PROMPT);

    try {
        const jsonStr = raw.replace(/```json?\s*/g, "").replace(/```/g, "").trim();
        return JSON.parse(jsonStr);
    } catch (e) {
        // Fallback: basic feedback without AI
        return {
            isCorrect,
            feedback: isCorrect
                ? "Correct! Well done."
                : `Incorrect. The correct answer is ${options[correctIndex]?.label}. ${options[correctIndex]?.text}`,
        };
    }
}

// ============================================================================
// MCQ EXTRACTION FROM IMAGE
// ============================================================================

const IMAGE_EXTRACT_SYSTEM_PROMPT = `You are an expert exam question extractor.
When given an image of one or more MCQ questions, you must:
1. Extract ALL question texts accurately
2. Identify all options (A, B, C, D) for each question
3. Determine the correct answer for each
4. Provide a clear explanation for each

Respond ONLY in this exact JSON format:
{
  "questions": [
    {
      "questionText": "<extracted question>",
      "options": [
        {"label": "A", "text": "<option A>"},
        {"label": "B", "text": "<option B>"},
        {"label": "C", "text": "<option C>"},
        {"label": "D", "text": "<option D>"}
      ],
      "correctOptionIndex": <number 0-3>,
      "explanation": "<detailed explanation>",
      "difficulty": "medium",
      "bloomsLevel": "apply",
      "tags": ["extracted"]
    }
  ]
}`;

export async function extractMcqFromImage(
    imageBuffer: Buffer,
    mimeType: string,
): Promise<GeneratedQuestion[]> {
    const prompt = "Extract all MCQs from this image. Ensure all options are captured and the correct answers are identified.";
    const raw = await provider().generateTextFromImage(prompt, imageBuffer, mimeType, IMAGE_EXTRACT_SYSTEM_PROMPT);

    try {
        const jsonStr = raw.replace(/```json?\s*/g, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(jsonStr);
        // Support both legacy single-question format and new array format
        const extracted = parsed.questions ? parsed.questions : (Array.isArray(parsed) ? parsed : [parsed]);
        // Ensure each question contains required fields and options array
        const sanitized = extracted.map((q: any) => ({
            questionText: q.questionText || q.question || "",
            options: Array.isArray(q.options) ? q.options : [],
            correctOptionIndex: q.correctOptionIndex ?? -1,
            explanation: q.explanation ?? "",
            difficulty: q.difficulty ?? "medium",
            bloomsLevel: q.bloomsLevel ?? "apply",
            tags: q.tags ?? []
        }));
        return sanitized;
    } catch (e) {
        console.error("Failed to parse image extraction response:", raw);
        return [];
    }
}
