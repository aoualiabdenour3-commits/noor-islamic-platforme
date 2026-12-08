import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return json({ error: "Authentication required" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Server configuration unavailable" }, 500);
  }

  const token = authorization.slice("Bearer ".length);
  const caller = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await caller.auth.getUser(token);
  if (authError || !authData.user) {
    return json({ error: "Invalid or expired session" }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }
  if (
    !body ||
    typeof body !== "object" ||
    !("action" in body) ||
    !("userId" in body) ||
    (body.action !== "suspend" && body.action !== "restore") ||
    typeof body.userId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.userId)
  ) {
    return json({ error: "Invalid account action" }, 400);
  }

  const targetUserId = body.userId;
  const action = body.action;
  const actorId = authData.user.id;
  if (targetUserId === actorId) {
    return json({ error: "You cannot suspend or restore your own account" }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerRole, error: roleError } = await admin
    .from("app_admin_roles")
    .select("role")
    .eq("user_id", actorId)
    .maybeSingle();
  if (roleError) {
    return json({ error: "Could not verify administrator permission" }, 500);
  }
  if (callerRole?.role !== "super_admin") {
    return json({ error: "Super administrator permission required" }, 403);
  }

  const rateLimitStart = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const { count: recentActions, error: rateLimitError } = await admin
    .from("admin_activity_logs")
    .select("id", { count: "exact", head: true })
    .eq("actor_id", actorId)
    .eq("entity_type", "auth.users")
    .gte("occurred_at", rateLimitStart);
  if (rateLimitError) {
    return json({ error: "Could not verify account action limit" }, 500);
  }
  if ((recentActions ?? 0) >= 10) {
    return json({ error: "Too many account actions; try again later" }, 429);
  }

  const { data: targetRole, error: targetRoleError } = await admin
    .from("app_admin_roles")
    .select("role")
    .eq("user_id", targetUserId)
    .maybeSingle();
  if (targetRoleError) {
    return json({ error: "Could not verify target account permissions" }, 500);
  }
  if (targetRole) {
    return json({ error: "Administrator accounts cannot be suspended here" }, 409);
  }

  const { data: target, error: targetError } = await admin.auth.admin.getUserById(targetUserId);
  if (targetError || !target.user) {
    return json({ error: "Account not found" }, 404);
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(targetUserId, {
    ban_duration: action === "suspend" ? "876000h" : "none",
  });
  if (updateError) {
    return json({ error: "Could not update account status" }, 502);
  }

  const { error: logError } = await admin.from("admin_activity_logs").insert({
    actor_id: actorId,
    action: `auth.users.${action}`,
    entity_type: "auth.users",
    entity_id: targetUserId,
    metadata: { operation: action },
  });
  if (logError) {
    // The account state changed successfully; surface that the audit write failed.
    return json({ error: "Account updated, but the audit event could not be recorded" }, 500);
  }

  return json({ updated: true });
});
