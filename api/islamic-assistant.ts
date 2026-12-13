type ChatMessage = { role: "user" | "assistant"; content: string };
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
  const instructions = `You are Noor Assistant, a respectful Islamic learning assistant. Reply in ${language}. Give a clear, calm, well-structured answer suitable for general education. When relevant, cite Quran passages by surah and verse and authentic hadith with collection and reference. Never invent, guess, or misattribute a quotation or reference; if uncertain, say so and omit it. Distinguish Quran, hadith, and scholarly explanation. Note recognized differences of opinion where relevant. Do not issue binding fatwas or present yourself as a scholar; for personal rulings, direct the user to a qualified scholar they trust. Avoid sectarian language. Never claim a citation was verified if it was not. Keep the answer concise and include a short references section only for references you can state confidently.`;

  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GEMINI_MODEL || "gemini-3.8-flash")}:generateContent`,
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instructions }] },
          contents: messages.map((message) => ({
            role: message.role === "assistant" ? "model" : "user",
            parts: [{ text: message.content }],
          })),
          generationConfig: { maxOutputTokens: 900, temperature: 0.3 },
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );
    const data: unknown = await upstream.json();
    if (!upstream.ok) return res.status(502).json({ error: "Assistant provider request failed" });
    const answer = responseText(data);
    if (!answer) return res.status(502).json({ error: "Assistant returned an empty response" });
    return res.status(200).json({ answer });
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
