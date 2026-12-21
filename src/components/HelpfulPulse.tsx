import { Check } from "lucide-react";
import { useState } from "react";
import { readStorage, writeStorage } from "../services/storage";
import { submitProfileFeedback } from "../services/backend/feedback";

const faces = ["😣", "😕", "😐", "🙂", "😍"];

export default function HelpfulPulse({ language }: { language: "ar" | "en" }) {
  const [rating, setRating] = useState<number | null>(() => readStorage<number | null>("noor.profile-rating", null));
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const labels = language === "ar" ? ["سيئة", "ضعيفة", "مقبولة", "جيدة", "ممتازة"] : ["Awful", "Meh", "Okay", "Good", "Love it"];
  const [saving, setSaving] = useState(false);
  const submit = async () => { if (rating === null || saving) return; setSaving(true); try { await submitProfileFeedback(rating + 1, note); writeStorage("noor.profile-rating", rating); setSent(true); } finally { setSaving(false); } };
  return <section className="helpful-rating" aria-labelledby="helpful-rating-title">
    <div className="helpful-rating-face" aria-hidden="true">{faces[rating ?? 2]}</div>
    <h2 id="helpful-rating-title">{sent ? (language === "ar" ? "شكرًا، وصلت ملاحظتك" : "Thanks, that helps") : (language === "ar" ? "ما مدى فائدة صفحة ملفك؟" : "Was your profile helpful?")}</h2>
    <p>{sent ? (language === "ar" ? "نقرأ كل ملاحظة لتحسين نور." : "We read every note to improve Noor.") : labels[rating ?? 2]}</p>
    {!sent && <>
      <div className="helpful-rating-scale" role="radiogroup" aria-label={language === "ar" ? "تقييم الصفحة" : "Rate this page"}>
        {faces.map((face, index) => <button key={face} type="button" role="radio" aria-checked={rating === index} className={rating === index ? "selected" : ""} onClick={() => setRating(index)}>{face}<span>{labels[index]}</span></button>)}
      </div>
      {rating !== null && <>
        <textarea value={note} onChange={(event) => setNote(event.target.value.slice(0, 300))} placeholder={language === "ar" ? "ملاحظة اختيارية" : "Optional note"} aria-label={language === "ar" ? "ملاحظة اختيارية" : "Optional note"} />
        <button type="button" className="button button--green helpful-rating-submit" onClick={() => void submit()} disabled={saving}><Check size={16} />{saving ? "…" : (language === "ar" ? "إرسال الملاحظة" : "Send feedback")}</button>
      </>}
    </>}
  </section>;
}
