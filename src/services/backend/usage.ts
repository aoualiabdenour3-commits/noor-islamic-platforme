import { requireSupabase } from "../../lib/supabase";
export async function startUsageSession() { const r=await requireSupabase().rpc("start_noor_usage_session"); return r.error ? null : (r.data as string | null); }
export async function touchUsageSession(id:string) { await requireSupabase().rpc("touch_noor_usage_session",{p_id:id}); }
export async function endUsageSession(id:string) { await requireSupabase().rpc("end_noor_usage_session",{p_id:id}); }
