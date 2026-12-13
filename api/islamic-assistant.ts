type ChatMessage = { role: "user" | "assistant"; content: string };
type Source = { title: string; text: string; url: string; attribution: string };
type RequestLike = {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
};
type ResponseLike = {
  status: (code: number) => ResponseLike;
  json: (value: unknown) => void;
  setHeader?: (name: string, value: string) => void;
};

const requestTimes = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 8;
const MAX_MESSAGES = 10;
const MAX_MESSAGE_LENGTH = 1000;
const MAX_BODY_LENGTH = 10_000;

function headerValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function responseText(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const response = data as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: unknown }> };
      finishReason?: string;
    }>;
  };
  return (response.candidates?.[0]?.content?.parts ?? [])
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

async function geminiText(apiKey: string, contents: unknown, system: string, maxOutputTokens: number) {
  const upstream = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GEMINI_MODEL || "gemini-3.8-flash")}:generateContent`,
    {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { maxOutputTokens, temperature: 0.1 },
      }),
      signal: AbortSignal.timeout(30_000),
    },
  );
  const data: unknown = await upstream.json();
  if (!upstream.ok) throw new Error("Assistant provider request failed");
  return responseText(data);
}

async function findHadeethSources(question: string, language: string): Promise<Source[]> {
  try {
    const url = new URL("https://hadeethenc.com/api/v1/hadeeths/search/");
    url.searchParams.set("phrase", question.slice(0, 180));
    url.searchParams.set("language", language === "Arabic" ? "ar" : "en");
    const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    const rows = Array.isArray(payload)
      ? payload
      : payload && typeof payload === "object" && Array.isArray((payload as { data?: unknown }).data)
        ? (payload as { data: unknown[] }).data
        : [];
    return rows.slice(0, 3).flatMap((row): Source[] => {
      if (!row || typeof row !== "object") return [];
      const item = row as Record<string, unknown>;
      const id = item.id ?? item.hadeeth_id;
      const title = typeof item.title === "string" ? item.title : "Prophetic Hadith";
      const text = typeof item.hadeeth === "string" ? item.hadeeth : typeof item.hadith_text === "string" ? item.hadith_text : "";
      const attribution = typeof item.attribution === "string" ? item.attribution : "HadeethEnc.com";
      const externalUrl = typeof item.url === "string" && item.url.startsWith("https://hadeethenc.com/")
        ? item.url
        : `https://hadeethenc.com/${language === "Arabic" ? "ar" : "en"}/browse/hadith/${encodeURIComponent(String(id ?? ""))}`;
      return id !== undefined && text.trim()
        ? [{ title, text, url: externalUrl, attribution }]
        : [];
    });
  } catch {
    return [];
  }
}

export default async function handler(req: RequestLike, res: ResponseLike) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const host = headerValue(req.headers["x-forwarded-host"]) ?? headerValue(req.headers.host);
  const origin = headerValue(req.headers.origin);
  try {
    if (!host || !origin || new URL(origin).host.toLowerCase() !== host.toLowerCase()) {
      return res.status(403).json({ error: "Request origin not allowed" });
    }
  } catch {
    return res.status(403).json({ error: "Request origin not allowed" });
  }

  if (typeof req.body === "string" && req.body.length > MAX_BODY_LENGTH) {
    return res.status(413).json({ error: "Request is too large" });
  }
  const body = typeof req.body === "string" ? safeParse(req.body) : req.body;
  if (!body || typeof body !== "object") return res.status(400).json({ error: "Invalid request" });

  const payload = body as { language?: unknown; messages?: unknown };
  const messages = payload.messages;
  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages.length > MAX_MESSAGES ||
    !messages.every(
      (message): message is ChatMessage =>
        Boolean(message) &&
        typeof message === "object" &&
        ((message as ChatMessage).role === "user" ||
          (message as ChatMessage).role === "assistant") &&
        typeof (message as ChatMessage).content === "string" &&
        (message as ChatMessage).content.trim().length > 0 &&
        (message as ChatMessage).content.length <= MAX_MESSAGE_LENGTH,
    ) ||
    messages[messages.length - 1]?.role !== "user"
  ) {
    return res.status(400).json({ error: "Please send a valid question" });
  }

  const userIp =
    headerValue(req.headers["x-forwarded-for"])?.split(",")[0]?.trim() ??
    req.socket?.remoteAddress ??
    "unknown";
  const now = Date.now();
  const recent = (requestTimes.get(userIp) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    return res.status(429).json({ error: "Please wait before asking another question" });
  }
  recent.push(now);
  requestTimes.set(userIp, recent);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: "Assistant is not configured" });

  const language = payload.language === "ar" ? "Arabic" : "English";

  try {
    const latestQuestion = messages[messages.length - 1].content;
    const classification = await geminiText(
      apiKey,
      messages.slice(-4).map((message) => ({ role: message.role === "assistant" ? "model" : "user", parts: [{ text: message.content }] })).concat([{ role: "user", parts: [{ text: `Classify the latest user request. Use ISLAMIC for questions about Islam, the Quran, hadith, prayer, worship, Muslim history, ethics, spiritual concerns, or everyday life when an Islamic perspective is relevant. Greetings and follow-ups in an Islamic conversation are ISLAMIC. Use OTHER only for clearly unrelated requests (for example, unrelated coding, math, or general trivia). Output exactly ISLAMIC or OTHER. Latest request: ${latestQuestion}` }] }]),
      "You are a strict topic classifier. Do not answer the user. Output exactly one label: ISLAMIC or OTHER.",
      8,
    );
    const topicLabel = classification.trim().toUpperCase().replace(/[^A-Z]/g, " ").split(/\s+/)[0];
    if (topicLabel === "OTHER") {
      const refusal = language === "Arabic"
        ? "أنا مساعد نور للأسئلة الإسلامية فقط. يمكنني المساعدة في القرآن والحديث والعبادة والتاريخ والأخلاق والحياة الإسلامية."
        : "I’m Noor, an assistant for Islamic topics only. I can help with questions about the Quran, hadith, worship, Islamic history, ethics, and Muslim life.";
      return res.status(200).json({ answer: refusal, sources: [] });
    }

    const sources = await findHadeethSources(latestQuestion, language);
    const sourceContext = sources.length
      ? `Verified source results from HadeethEnc (quote only verbatim if quoting; do not alter the supplied text or grade):\n${sources.map((source, index) => `[${index + 1}] ${source.title}\n${source.text}\nAttribution: ${source.attribution}\nURL: ${source.url}`).join("\n\n")}`
      : "No matching hadith record was retrieved from HadeethEnc. Do not imply that any hadith was checked in that source.";
    const instructions = `You are Noor Assistant, a respectful assistant focused on Islamic matters. Reply in ${language}. Answer every clearly Islamic question directly with useful, clear, calm general education; do not replace an Islamic answer with a scope statement. If the request is clearly unrelated to Islam, politely refuse and briefly restate your scope. If it is borderline or ambiguous, answer the Islamic angle when possible or ask a concise clarifying question. Use the provided source results as the only verified retrieved hadith evidence; any cited or quoted record must match its supplied text and URL. Do not infer authenticity or a grade. Do not claim you searched Sunnah.com or Dorar.net. You may cite a Quran passage only if confident of its surah and verse; link Quran references using https://tanzil.net/#SURAH:VERSE. Never invent, guess, or misattribute a quotation or reference. Distinguish scripture, hadith, and explanation. Note recognized differences of opinion where relevant. Do not issue binding fatwas or present yourself as a scholar; for personal rulings, direct the user to a qualified scholar they trust. Avoid sectarian language. Keep concise.\n\n${sourceContext}`;
    const answer = await geminiText(apiKey, messages.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    })), instructions, 900);
    if (!answer) return res.status(502).json({ error: "Assistant returned an empty response" });
    return res.status(200).json({ answer, sources });
  } catch {
    return res.status(502).json({ error: "Assistant provider is unavailable" });
  }
}

function safeParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
