import { ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";
import { readStorage, writeStorage } from "../services/storage";

type Vote = "helpful" | "not-helpful" | null;

export default function HelpfulPulse({ language }: { language: "ar" | "en" }) {
  const [vote, setVote] = useState<Vote>(() => readStorage<Vote>("noor.profile-feedback", null));
  const choose = (next: Exclude<Vote, null>) => {
    setVote(next);
    writeStorage("noor.profile-feedback", next);
  };
  return (
    <section className="helpful-pulse" aria-labelledby="helpful-pulse-title">
      <div>
        <span className="eyebrow">{language === "ar" ? "رأيك يهمنا" : "YOUR FEEDBACK"}</span>
        <h2 id="helpful-pulse-title">{language === "ar" ? "هل كانت صفحة ملفك مفيدة؟" : "Was your profile helpful?"}</h2>
        <p>{language === "ar" ? "اختر إجابة واحدة لتحسين تجربة نور." : "Choose one response to help us improve Noor."}</p>
      </div>
      <div className="helpful-pulse-actions" role="group" aria-label={language === "ar" ? "تقييم الصفحة" : "Rate this page"}>
        <button type="button" className={`helpful-pulse-button${vote === "helpful" ? " selected" : ""}`} aria-pressed={vote === "helpful"} onClick={() => choose("helpful")}>
          <ThumbsUp size={18} /> {language === "ar" ? "نعم، مفيدة" : "Yes, helpful"}
        </button>
        <button type="button" className={`helpful-pulse-button${vote === "not-helpful" ? " selected" : ""}`} aria-pressed={vote === "not-helpful"} onClick={() => choose("not-helpful")}>
          <ThumbsDown size={18} /> {language === "ar" ? "تحتاج تحسيناً" : "Needs improvement"}
        </button>
      </div>
      {vote && <p className="helpful-pulse-thanks" role="status">{language === "ar" ? "شكرًا لملاحظتك." : "Thanks for your feedback."}</p>}
    </section>
  );
}
