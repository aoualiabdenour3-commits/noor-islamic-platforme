import { requireSupabase } from "../../lib/supabase";
export async function submitProfileFeedback(rating: number, note: string) {
  const result = await requireSupabase().rpc("submit_profile_feedback", { p_rating: rating, p_note: note.slice(0, 300) });
  if (result.error) throw result.error;
}
