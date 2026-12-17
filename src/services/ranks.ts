import { requireSupabase } from "../lib/supabase";

export type NoorRank = { id: string; en: string; ar: string; minXp: number; description: string };
export const NOOR_RANKS: NoorRank[] = [
  { id: "beginner", en: "Beginner", ar: "المبتدئ", minXp: 0, description: "Your learning journey begins." },
  { id: "seeker", en: "Seeker of Knowledge", ar: "طالب العلم", minXp: 500, description: "Curiosity becomes a steady practice." },
  { id: "diligent", en: "The Diligent", ar: "المجتهد", minXp: 1500, description: "Consistent learning builds momentum." },
  { id: "excellent", en: "The Excellent", ar: "المتميز", minXp: 3500, description: "Care and quality shape your progress." },
  { id: "wise", en: "The Wise", ar: "الحكيم", minXp: 7000, description: "Knowledge is joined with reflection." },
  { id: "scholar", en: "The Scholar", ar: "العالم", minXp: 12000, description: "A deep and generous learning practice." },
  { id: "elite", en: "The Elite", ar: "النخبة", minXp: 20000, description: "An exceptional commitment to learning." },
];

export function getNoorRank(xp: number): NoorRank {
  return [...NOOR_RANKS].reverse().find((rank) => xp >= rank.minXp) ?? NOOR_RANKS[0];
}

export function getRankProgress(xp: number) {
  const current = getNoorRank(xp);
  const next = NOOR_RANKS[NOOR_RANKS.indexOf(current) + 1];
  if (!next) return { current, next: null, percent: 100, remaining: 0 };
  const percent = Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100);
  return { current, next, percent: Math.max(0, Math.min(100, percent)), remaining: Math.max(0, next.minXp - xp) };
}

export type RankProfile = { lifetimeXp: number; seasonalXp: number };
export async function fetchMyRankProfile(userId: string) {
  const result = await requireSupabase().from("noor_gamification_profiles").select("lifetime_xp, seasonal_xp").eq("user_id", userId).maybeSingle();
  if (result.error) throw result.error;
  return { lifetimeXp: Number(result.data?.lifetime_xp ?? 0), seasonalXp: Number(result.data?.seasonal_xp ?? 0) } satisfies RankProfile;
}

export type LearningXpSource = "quiz" | "lesson" | "challenge" | "seerah" | "names" | "streak";
export async function awardLearningXp(source: LearningXpSource, sourceKey: string, perfect = false) {
  const result = await requireSupabase().rpc("award_noor_learning_xp", { p_source: source, p_source_key: sourceKey, p_perfect: perfect });
  if (result.error) throw result.error;
  return result.data === true;
}
