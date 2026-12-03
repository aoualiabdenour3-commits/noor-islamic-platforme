import { useEffect, useMemo, useState } from "react";
import { Check, Circle, Clock3, Droplets, MoonStar, Sun } from "lucide-react";
import { demonstrationTimes, prayers } from "../data/content";
import { getTodayPrayerMarks, useApp } from "../contexts/AppContext";

const wuduSteps = [
  "انوِ التطهر وابدأ بقول بسم الله.",
  "اغسل اليدين حتى الرسغين ثلاثًا.",
  "تمضمض واستنشق، ثم اغسل الوجه ثلاثًا.",
  "اغسل كل ذراع حتى المرفق، بدءًا باليمنى.",
  "امسح الرأس والأذنين بيدين مبلولتين.",
  "اغسل كل قدم حتى الكعبين، بدءًا باليمنى.",
];
const salahSteps = [
  "قف مستقبل القبلة، وانوِ الصلاة في قلبك، وابدأ بتكبيرة الإحرام.",
  "اقرأ الفاتحة قائمًا، ويمكنك تلاوة آيات أخرى.",
  "اركع واطمئن، ثم ارفع ورَكّع سجدتين مع جلسة قصيرة بينهما.",
  "كرر الركعات المطلوبة للصلاة، ثم اجلس للتشهد وسلم.",
];

const arabicPrayers: Record<(typeof prayers)[number], string> = {
  Fajr: "الفجر",
  Dhuhr: "الظهر",
  Asr: "العصر",
  Maghrib: "المغرب",
  Isha: "العشاء",
};

function nextPrayerInfo(now: Date) {
  const candidates = prayers.map((name) => {
    const [hour, minute] = demonstrationTimes[name].split(":").map(Number);
    const time = new Date(now);
    time.setHours(hour, minute, 0, 0);
    return { name, time };
  });
  return candidates.find((candidate) => candidate.time > now) ?? {
    name: prayers[0],
    time: new Date(new Date(now).setDate(now.getDate() + 1)),
  };
}

function countdown(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const hours = String(Math.floor(seconds / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const remainder = String(seconds % 60).padStart(2, "0");
  return `${hours}:${minutes}:${remainder}`;
}

export default function PrayerPage() {
  const { prayerMarks, togglePrayer } = useApp();
  const [now, setNow] = useState(() => new Date());
  const [learningTab, setLearningTab] = useState<"wudu" | "salah">("wudu");
  const completed = getTodayPrayerMarks(prayerMarks);
  const nextPrayer = useMemo(() => nextPrayerInfo(now), [now]);
  const remaining = nextPrayer.time.getTime() - now.getTime();
  const date = new Intl.DateTimeFormat("ar", { weekday: "long", month: "long", day: "numeric" }).format(now);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="page prayer-page">
      <section className="page-heading"><div><span className="eyebrow">لحظة للوقوف</span><h1>الصلاة</h1><p>افرغ لحظتك لما يعيدك إلى ما يهم حقًا.</p></div><div className="prayer-heading-mark"><MoonStar size={27} /></div></section>
      <section className="next-prayer-card">
        <div className="next-prayer-top"><span className="eyebrow">الصلاة القادمة · جدول تجريبي</span><span className="demo-pill demo-pill--light">غير محدد لموقعك</span></div>
        <div className="next-prayer-main"><div><h2>{arabicPrayers[nextPrayer.name]}</h2><p>{date} <span>·</span> {demonstrationTimes[nextPrayer.name]}</p></div><div className="countdown-wrap"><span>الوقت المتبقي</span><strong>{countdown(remaining)}</strong></div></div>
        <div className="next-prayer-decoration" aria-hidden="true">☾</div>
      </section>
      <section className="prayer-times-section">
        <div className="section-card-heading"><div><span className="eyebrow">صلوات اليوم</span><h2>الصلوات الخمس</h2></div><span className="demo-pill">أوقات تجريبية</span></div>
        <div className="prayer-list">{prayers.map((name, index) => {
          const isComplete = completed.includes(name);
          const isNext = name === nextPrayer.name;
          return (
            <div className={`prayer-row ${isNext ? "prayer-row--next" : ""}`} key={name}>
              <span className={`prayer-symbol prayer-symbol--${index}`}><Sun size={17} /></span>
              <span className="prayer-name"><strong>{arabicPrayers[name]}</strong>{isNext && <small>قادمة</small>}</span>
              <span className="prayer-time">{demonstrationTimes[name]}</span>
              <button className={`prayer-check ${isComplete ? "complete" : ""}`} onClick={() => togglePrayer(name)} aria-label={isComplete ? `إلغاء إتمام ${arabicPrayers[name]}` : `إتمام ${arabicPrayers[name]}`}>
                {isComplete ? <Check size={16} /> : <Circle size={17} />}
              </button>
            </div>
          );
        })}</div>
        <p className="disclaimer"><Clock3 size={14} /> هذه أوقات تجريبية فقط، وليست محسوبة لموقعك، ولا ينبغي الاعتماد عليها لتحديد مواقيت الصلاة.</p>
      </section>
      <section className="learning-guide">
        <div className="guide-intro"><span className="eyebrow">تعلم الأساسيات</span><h2>إرشاد بسيط لممارستك.</h2><p>مقدمة خطوة بخطوة. للمزيد من الأحكام التفصيلية، ارجع إلى عالم موثوق.</p><div className="guide-tabs"><button className={learningTab === "wudu" ? "active" : ""} onClick={() => setLearningTab("wudu")}><Droplets size={15} /> الوضوء</button><button className={learningTab === "salah" ? "active" : ""} onClick={() => setLearningTab("salah")}><MoonStar size={15} /> الصلاة</button></div></div>
        <div className="guide-steps">{(learningTab === "wudu" ? wuduSteps : salahSteps).map((step, index) => (
          <div className="guide-step" key={step}><span>{String(index + 1).padStart(2, "0")}</span><p>{step}</p></div>
        ))}<p className="source-note">{learningTab === "wudu" ? "Quran 5:6 · Details of practice may differ by school of thought." : "Sahih al-Bukhari 631 · See also Quran 2:43 and 4:103."}</p></div>
      </section>
    </div>
  );
}
