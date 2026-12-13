import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  HeartHandshake,
  MessageCircleHeart,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "../i18n/LanguageContext";

type AssistantSource = { title: string; text: string; url: string; attribution: string };
type ChatMessage = { role: "user" | "assistant"; content: string; sources?: AssistantSource[] };

export default function IslamicAssistantPage() {
  const { language, t } = useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  async function ask(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || busy) {
      if (!trimmed) setError(t("assistantEmpty"));
      return;
    }

    const updated = [...messages, { role: "user" as const, content: trimmed }];
    setMessages(updated);
    setQuestion("");
    setError("");
    setBusy(true);

    try {
      const response = await fetch("/api/islamic-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          messages: updated
            .slice(-10)
            .filter((message, index) => !(index === 0 && message.role === "assistant")),
        }),
      });
      const data = (await response.json()) as { answer?: unknown; sources?: AssistantSource[] };
      if (!response.ok || typeof data.answer !== "string" || !data.answer.trim()) {
        throw new Error("Assistant request failed");
      }
      setMessages((current) => [...current, { role: "assistant", content: data.answer as string, sources: data.sources ?? [] }]);
    } catch {
      setMessages(messages);
      setQuestion(trimmed);
      setError(t("assistantError"));
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void ask(question);
    }
  }

  const suggestions = [t("assistantPrompt1"), t("assistantPrompt2"), t("assistantPrompt3")];

  return (
    <main className="assistant-page" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
      <header className="assistant-page-heading">
        <div className="assistant-heading-icon assistant-orb">
          <MessageCircleHeart size={23} />
        </div>
        <div>
          <span className="eyebrow">{t("assistantName")}</span>
          <h1>{t("assistantTitle")}</h1>
          <p>{t("assistantSubtitle")}</p>
        </div>
        {messages.length > 0 && (
          <button
            className="assistant-reset"
            type="button"
            onClick={() => {
              setMessages([]);
              setError("");
              setQuestion("");
            }}
            aria-label={t("assistantClear")}
            title={t("assistantClear")}
          >
            <RotateCcw size={17} /> <span>{t("assistantClear")}</span>
          </button>
        )}
      </header>

      <section className="assistant-chat" aria-label={t("assistantTitle")}>
        <div className="assistant-messages" aria-live="polite" aria-busy={busy}>
          {messages.length === 0 ? (
            <div className="assistant-welcome">
              <div className="assistant-welcome-mark assistant-orb">
                <Sparkles size={23} />
              </div>
              <h2>{t("assistantWelcome")}</h2>
              <div className="assistant-suggestions" aria-label={t("assistantSubtitle")}>
                {suggestions.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => void ask(suggestion)}>
                    {suggestion}
                    <ArrowRight size={15} />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => (
              <article
                className={`assistant-message ${message.role}`}
                key={`${index}-${message.role}`}
              >
                <span className="assistant-message-author">
                  {message.role === "user" ? t("assistantYou") : t("assistantName")}
                </span>
                <p>{message.content}</p>
                {message.role === "assistant" && message.sources && message.sources.length > 0 && (
                  <div className="assistant-source-list">
                    <span>{language === "ar" ? "مصادر تم استرجاعها" : "Retrieved source references"}</span>
                    {message.sources.map((source) => (
                      <a href={source.url} target="_blank" rel="noreferrer" key={source.url}>
                        <strong>{source.title}</strong>
                        <span>{source.text}</span>
                        <small>{source.attribution} · {language === "ar" ? "النص الأصلي" : "Original source text"}</small>
                      </a>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
          {busy && (
            <div className="assistant-message assistant-loading" role="status">
              <span className="assistant-message-author">{t("assistantName")}</span>
              <p>
                <span className="assistant-loading-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                {t("assistantSending")}
              </p>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {error && (
          <p className="assistant-error" role="alert">
            {error}
          </p>
        )}
        <form className="assistant-composer" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="assistant-question">
            {t("assistantInputLabel")}
          </label>
          <textarea
            id="assistant-question"
            ref={inputRef}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("assistantInputPlaceholder")}
            rows={2}
            maxLength={1000}
            disabled={busy}
          />
          <button type="submit" disabled={busy || !question.trim()} aria-label={t("assistantSend")}>
            <Send size={18} /> <span>{t("assistantSend")}</span>
          </button>
        </form>
        <p className="assistant-disclaimer">{t("assistantDisclaimer")}</p>
        <nav className="assistant-reference-links" aria-label={language === "ar" ? "المصادر الإسلامية" : "Islamic sources"}>
          <span>{language === "ar" ? "مصادر موثوقة" : "Source libraries"}</span>
          <a href="https://sunnah.com/" target="_blank" rel="noreferrer">Sunnah.com</a>
          <a href="https://dorar.net/" target="_blank" rel="noreferrer">Dorar.net</a>
          <a href="https://hadeethenc.com/en/home" target="_blank" rel="noreferrer">HadeethEnc</a>
          <a href="https://tanzil.net/#92:15" target="_blank" rel="noreferrer">Tanzil · 92:15</a>
        </nav>
        <p className="assistant-privacy">
          {t("assistantPrivacyNotice")} <Link to="/privacy">{t("landingPrivacy")}</Link>
        </p>
      </section>

      <aside className="assistant-support-card">
        <span>
          <HeartHandshake size={19} />
        </span>
        <p>{t("supportDescription")}</p>
        <Link to="/support">
          {t("supportNav")} <ArrowRight size={15} />
        </Link>
      </aside>
    </main>
  );
}
