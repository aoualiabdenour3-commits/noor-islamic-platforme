// Supabase Edge Function: delete the authenticated user's account.
// Deploy with `npx supabase functions deploy delete-account`.
// No service-role key belongs in the frontend or Netlify environment.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const storagePageSize = 100;
const storageRemovalBatchSize = 100;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });

async function listUserStorageObjects(admin: SupabaseClient, userId: string) {
  const pendingFolders = [userId];
  const objectPaths: string[] = [];

  while (pendingFolders.length > 0) {
    const folder = pendingFolders.pop()!;
    let offset = 0;

    while (true) {
      const { data, error } = await admin.storage.from("noor-user-content").list(folder, {
        limit: storagePageSize,
        offset,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) throw error;

      for (const entry of data) {
        const path = `${folder}/${entry.name}`;
        if (entry.id === null) pendingFolders.push(path);
        else objectPaths.push(path);
      }

      if (data.length < storagePageSize) break;
      offset += data.length;
    }
  }

  return objectPaths;
}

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

  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: authData, error: authError } = await caller.auth.getUser();
  if (authError || !authData.user) {
    return json({ error: "Invalid or expired session" }, 401);
  }

  const userId = authData.user.id;

  // Delete the user's private storage objects before deleting the auth account.
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let objectPaths: string[];
  try {
    objectPaths = await listUserStorageObjects(admin, userId);
  } catch {
    return json({ error: "Could not verify account files" }, 500);
  }

  for (let offset = 0; offset < objectPaths.length; offset += storageRemovalBatchSize) {
    const { error: removeError } = await admin.storage
      .from("noor-user-content")
      .remove(objectPaths.slice(offset, offset + storageRemovalBatchSize));
    if (removeError) {
      return json({ error: "Could not remove account files" }, 500);
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    return json({ error: "Could not delete account" }, 500);
  }

  return json({ deleted: true });
});
