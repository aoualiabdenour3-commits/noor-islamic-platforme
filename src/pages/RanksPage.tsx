import { useEffect, useState } from "react";
import { Award, ChevronRight, Lock, Trophy } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "../contexts/AuthContext";
import { getRankProgress, NOOR_RANKS, fetchMyRankProfile } from "../services/ranks";
import { Link } from "react-router-dom";

export default function RanksPage() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const [xp, setXp] = useState(0);
  const [seasonalXp, setSeasonalXp] = useState(0);
  const [loading, setLoading] = useState(Boolean(user));
  useEffect(() => {
    if (!user) return;
    setLoading(true);
    fetchMyRankProfile(user.id).then((profile) => { setXp(profile.lifetimeXp); setSeasonalXp(profile.seasonalXp); }).catch(() => {}).finally(() => setLoading(false));
  }, [user]);
  const progress = getRankProgress(xp);
  const title = language === "ar" ? progress.current.ar : progress.current.en;
  return <div className="page ranks-page">
    <section className="page-heading"><div><span className="eyebrow">{language === "ar" ? "مراتب النور" : "NOOR RANKS"}</span><h1>{language === "ar" ? "تعلّم، تقدّم، وارتقِ" : "Learn, progress, and rise"}</h1><p>{language === "ar" ? "مراتب تعليمية تقيس التزامك بالتعلّم، لا عبادتك أو إيمانك." : "Educational ranks measure learning engagement—not worship or faith."}</p></div></section>
    {!user && <section className="ranks-login-note"><Trophy size={22}/><span>{language === "ar" ? "سجّل الدخول لحفظ نقاطك التعليمية والمشاركة اختيارياً." : "Sign in to save your learning XP and optionally join the leaderboard."}</span><Link className="button button--outline" to="/auth">{language === "ar" ? "تسجيل الدخول" : "Sign in"}</Link></section>}
    <section className="rank-hero"><div className="rank-emblem"><Award size={48}/></div><div><span className="eyebrow">{language === "ar" ? "مرتبتك الحالية" : "CURRENT RANK"}</span><h2>{title}</h2><p>{language === "ar" ? progress.current.description : progress.current.description}</p></div><strong className="rank-xp">{loading ? "—" : xp.toLocaleString()} XP</strong></section>
    <section className="rank-progress-card"><div className="section-card-heading"><div><span className="eyebrow">{language === "ar" ? "التقدم" : "PROGRESS"}</span><h2>{progress.next ? `${language === "ar" ? "التالي" : "Next"}: ${language === "ar" ? progress.next.ar : progress.next.en}` : (language === "ar" ? "أعلى مرتبة" : "Highest rank")}</h2></div><span>{progress.next ? `${progress.remaining.toLocaleString()} XP` : "100%"}</span></div><div className="rank-progress-track"><span style={{width: `${progress.percent}%`}} /></div><small>{language === "ar" ? `${progress.percent}% نحو المرتبة التالية · نقاط الموسم: ${seasonalXp}` : `${progress.percent}% to the next rank · Season XP: ${seasonalXp}`}</small></section>
    <section className="rank-list"><div className="section-card-heading"><div><span className="eyebrow">{language === "ar" ? "سُلّم المراتب" : "RANK LADDER"}</span><h2>{language === "ar" ? "مراتب التعلّم" : "Learning ranks"}</h2></div></div>{NOOR_RANKS.map((rank) => { const unlocked = xp >= rank.minXp; return <article className={`rank-row ${rank.id === progress.current.id ? "active" : ""}`} key={rank.id}><span className={`rank-row-icon ${unlocked ? "unlocked" : ""}`}>{unlocked ? <Award size={20}/> : <Lock size={18}/>}</span><span><strong>{language === "ar" ? rank.ar : rank.en}</strong><small>{rank.minXp.toLocaleString()} XP · {rank.description}</small></span>{rank.id === progress.current.id && <ChevronRight size={18}/>}</article>;})}</section>
  </div>;
}
