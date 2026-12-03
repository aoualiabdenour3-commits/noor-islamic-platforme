import { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp, Clock3, Heart, Lightbulb } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { duas, knowledge, stories } from "../data/content";

type LearnTab = "stories" | "duas" | "knowledge";

export default function LearnPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const [tab, setTab] = useState<LearnTab>(requested === "duas" || requested === "knowledge" ? requested : "stories");
  const [expanded, setExpanded] = useState<string | null>(stories[0].id);

  function selectTab(value: LearnTab) {
    setTab(value);
    setParams(value === "stories" ? {} : { tab: value });
  }

  return (
    <div className="page learn-page">
      <section className="page-heading"><div><span className="eyebrow">تعلّم على وتيرتك</span><h1>تعلم وتأمل</h1><p>تذكيرات موثقة لحياة الإيمان، درس صغير في كل مرة.</p></div><div className="learn-heading-mark">✧</div></section>
      <div className="learn-tabs" role="tablist" aria-label="Learning categories">
        <button role="tab" aria-selected={tab === "stories"} className={tab === "stories" ? "active" : ""} onClick={() => selectTab("stories")}><BookOpen size={16} />قصص</button>
        <button role="tab" aria-selected={tab === "duas"} className={tab === "duas" ? "active" : ""} onClick={() => selectTab("duas")}><Heart size={16} />أدعية يومية</button>
        <button role="tab" aria-selected={tab === "knowledge"} className={tab === "knowledge" ? "active" : ""} onClick={() => selectTab("knowledge")}><Lightbulb size={16} />أساسيات</button>
      </div>
      {tab === "stories" && (
        <section className="story-grid">
          {stories.map((story) => {
            const isExpanded = expanded === story.id;
            return (
              <article className={`story-card ${isExpanded ? "expanded" : ""}`} key={story.id}>
                <button className="story-card-toggle" onClick={() => setExpanded(isExpanded ? null : story.id)} aria-expanded={isExpanded}>
                  <span className="story-icon" aria-hidden="true">{story.icon}</span>
                  <span className="story-card-title"><small>{story.label}</small><strong>{story.title}</strong></span>
                  <span className="read-time"><Clock3 size={13} />{story.minutes} min</span>
                  {isExpanded ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                </button>
                {isExpanded && <div className="story-content"><p className="story-intro">{story.intro}</p><p>{story.content}</p><div className="lesson-box"><strong>A lesson to carry</strong><p>{story.lesson}</p></div><p className="source-note">Quran references: {story.references}</p></div>}
              </article>
            );
          })}
          <p className="content-note">These are brief summaries of Quranic accounts, not full Seerah narratives. References are provided so you can read the original passages.</p>
        </section>
      )}
      {tab === "duas" && (
        <section className="dua-list">{duas.map((dua) => (
          <article className="dua-list-card" key={dua.id}><div className="dua-list-top"><span className="dua-number">{String(duas.indexOf(dua) + 1).padStart(2, "0")}</span><h2>{dua.title}</h2></div><p className="dua-list-arabic" lang="ar" dir="rtl">{dua.arabic}</p><p className="dua-list-meaning">{dua.meaning}</p><span className="source-note">{dua.source}</span></article>
        ))}<p className="content-note">Hadith references use the commonly cited collection numbering. Numbering can vary by edition.</p></section>
      )}
      {tab === "knowledge" && (
        <section className="knowledge-grid">{knowledge.map((item, index) => (
          <article className="knowledge-card" key={item.title}><span className="knowledge-number">{String(index + 1).padStart(2, "0")}</span><h2>{item.title}</h2><p>{item.text}</p><span className="source-note">{item.source}</span></article>
        ))}<p className="content-note">These brief introductions are not a substitute for scholarly guidance. Details of practice may differ across schools of thought.</p></section>
      )}
    </div>
  );
}
