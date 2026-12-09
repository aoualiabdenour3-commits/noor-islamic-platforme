import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { createWelcomeEmail } from "../_shared/welcome-email-template.ts";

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
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const sender = Deno.env.get("WELCOME_EMAIL_FROM");
  const appUrl = Deno.env.get("WELCOME_EMAIL_APP_URL");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !resendApiKey || !sender || !appUrl) {
    console.error("Welcome email function is missing required server configuration");
    return json({ error: "Welcome email service is not configured" }, 500);
  }

  let validAppUrl: URL;
  try {
    validAppUrl = new URL(appUrl);
  } catch {
    return json({ error: "Welcome email app URL is invalid" }, 500);
  }
  if (validAppUrl.protocol !== "https:" && validAppUrl.hostname !== "localhost") {
    return json({ error: "Welcome email app URL must use HTTPS" }, 500);
  }

  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await caller.auth.getUser();
  const user = authData.user;
  if (authError || !user) {
    return json({ error: "Invalid or expired session" }, 401);
  }
  if (!user.email) {
    return json({ error: "The account has no email address" }, 400);
  }

  const createdAt = Date.parse(user.created_at);
  const maxAccountAgeMs = 24 * 60 * 60 * 1000;
  if (!Number.isFinite(createdAt) || Date.now() - createdAt > maxAccountAgeMs) {
    return json({ error: "Welcome emails are only available for newly created accounts" }, 403);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: claimed, error: claimError } = await admin.rpc("claim_welcome_email", {
    p_user_id: user.id,
  });
  if (claimError) {
    console.error("Could not claim welcome email delivery", claimError.message);
    return json({ error: "Could not prepare welcome email" }, 500);
  }
  if (!claimed) {
    return json({ sent: false, alreadySent: true });
  }

  const language = user.user_metadata?.preferred_language === "ar" ? "ar" : "en";
  const displayName =
    typeof user.user_metadata?.display_name === "string" ? user.user_metadata.display_name : null;
  const email = createWelcomeEmail(displayName, language, validAppUrl.toString());

  let providerResponse: Response;
  try {
    providerResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `noor-welcome-${user.id}`,
      },
      body: JSON.stringify({
        from: sender,
        to: [user.email],
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
    });
  } catch (error) {
    console.error("Welcome email provider request failed", error);
    await admin
      .from("welcome_email_deliveries")
      .update({ status: "failed", last_error: "Provider request failed" })
      .eq("user_id", user.id);
    return json({ error: "Welcome email could not be sent" }, 502);
  }

  const providerResult = await providerResponse.json().catch(() => null);
  if (!providerResponse.ok) {
    console.error("Welcome email provider rejected the request", providerResponse.status);
    await admin
      .from("welcome_email_deliveries")
      .update({
        status: "failed",
        last_error: `Resend returned HTTP ${providerResponse.status}`,
      })
      .eq("user_id", user.id);
    return json({ error: "Welcome email could not be sent" }, 502);
  }

  const providerMessageId = typeof providerResult?.id === "string" ? providerResult.id : null;
  const { error: completeError } = await admin
    .from("welcome_email_deliveries")
    .update({
      status: "sent",
      sent_at: new Date().toISOString(),
      provider_message_id: providerMessageId,
      last_error: null,
    })
    .eq("user_id", user.id);
  if (completeError) {
    console.error("Welcome email was sent but delivery status could not be saved", completeError);
    return json({ error: "Email was sent but delivery status could not be recorded" }, 500);
  }

  return json({ sent: true });
});
