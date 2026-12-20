import { createClient } from "npm:@supabase/supabase-js@2";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const PUBLIC_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const ALLOWED_ORIGINS = new Set([
  "https://rim-social-mauritania-studio-37a2.vercel.app",
  "https://rim-social-mauritania.vercel.app",
  "https://otla3li-community.onrender.com",
]);
function originAllowed(origin: string): boolean {
  return ALLOWED_ORIGINS.has(origin) ||
    /^https:\/\/rim-social-mauritania-[a-z0-9-]+-studio-37a2\.vercel\.app$/.test(origin);
}
function cors(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function json(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const memory = new Map<string, { started: number; count: number }>();
async function limited(admin: ReturnType<typeof createClient>, key: string, max: number, windowSeconds: number): Promise<boolean> {
  try {
    const { data, error } = await admin.rpc("consume_auth_rate_limit", {
      p_key_hash: await sha256Hex(key), p_max_attempts: max, p_window_seconds: windowSeconds,
    });
    if (!error && typeof data === "boolean") return data === false;
  } catch { /* fall through to memory */ }
  const now = Date.now(), old = memory.get(key);
  if (!old || now - old.started > windowSeconds * 1000) { memory.set(key, { started: now, count: 1 }); return false; }
  old.count += 1;
  return old.count > max;
}
// Recursively remove every object under a prefix. Fail closed instead of deleting
// the auth user when Storage cleanup is incomplete; the user can safely retry.
async function removeTree(admin: ReturnType<typeof createClient>, bucket: string, prefix: string, depth = 0): Promise<void> {
  if (depth > 8) throw new Error("storage cleanup depth limit reached");
  const store = admin.storage.from(bucket);
  for (let page = 0; page < 100; page++) {
    const { data, error } = await store.list(prefix, { limit: 100, offset: 0 });
    if (error) throw new Error("storage listing failed");
    if (!data || data.length === 0) return;
    const files: string[] = [];
    for (const item of data) {
      if (item.id) files.push(prefix + "/" + item.name);
      else await removeTree(admin, bucket, prefix + "/" + item.name, depth + 1);
    }
    if (files.length) {
      const { error: removeError } = await store.remove(files);
      if (removeError) throw new Error("storage removal failed");
    }
    if (data.length < 100 && files.length === data.length) return;
  }
  throw new Error("storage cleanup page limit reached");
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return new Response("Forbidden", { status: 403 });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "طريقة الطلب غير مدعومة." }, 405, origin);
  if (!SUPABASE_URL || !SERVICE_KEY || !PUBLIC_KEY) return json({ error: "الخدمة غير مكتملة الإعداد." }, 503, origin);

  let payload: Record<string, unknown>;
  try { payload = await req.json(); } catch { return json({ error: "بيانات الطلب غير صالحة." }, 400, origin); }
  const password = String(payload.password ?? "");
  const confirm = String(payload.confirm ?? "");
  if (!password) return json({ error: "أدخل كلمة المرور لتأكيد الحذف." }, 400, origin);
  if (confirm !== "DELETE") return json({ error: "لم يتم تأكيد الحذف." }, 400, origin);

  const accessToken = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!accessToken) return json({ error: "انتهت جلسة الدخول. سجّل الدخول من جديد." }, 401, origin);

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const publicClient = createClient(SUPABASE_URL, PUBLIC_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: sessionData, error: sessionError } = await admin.auth.getUser(accessToken);
  const user = sessionData?.user;
  if (sessionError || !user) return json({ error: "جلسة الدخول غير صالحة. سجّل الدخول من جديد." }, 401, origin);

  if (await limited(admin, "delete_account:user:" + user.id, 4, 900)) {
    return json({ error: "محاولات كثيرة. حاول لاحقاً." }, 429, origin);
  }
  const email = user.email;
  if (!email) return json({ error: "تعذر التحقق من الحساب." }, 401, origin);
  const { error: passwordError } = await publicClient.auth.signInWithPassword({ email, password });
  if (passwordError) return json({ error: "كلمة المرور غير صحيحة." }, 401, origin);

  const userId = user.id;
  try {
    // 0) v141: انقل ملكية المجموعات والمحادثات الجماعية إلى أعضائها الآخرين قبل أي حذف، فلا تُمحى رسائل غير صاحب الحساب.
    //    ما يبقى مملوكاً للمستخدم بعد ذلك هو ما لا عضو آخر فيه فقط، وتنظيفه كما كان.
    const { error: transferError } = await admin.rpc("rim_transfer_owned_groups_v141", { p_user_id: userId });
    if (transferError) throw new Error("account ownership transfer failed");

    // 1) Read every required list before changing Storage or database rows.
    const [groupsResult, conversationsResult, membershipsResult] = await Promise.all([
      admin.from("groups").select("id").eq("created_by", userId),
      admin.from("conversations").select("id").eq("created_by", userId),
      admin.from("conversation_members").select("conversation_id").eq("user_id", userId),
    ]);
    if (groupsResult.error || conversationsResult.error || membershipsResult.error) {
      throw new Error("account cleanup lookup failed");
    }
    const groups = groupsResult.data ?? [];
    const conversations = conversationsResult.data ?? [];
    const memberships = membershipsResult.data ?? [];

    // 2) Remove all files first. Any incomplete cleanup aborts before deleting account rows.
    for (const group of groups) await removeTree(admin, "rim-group-media", String(group.id));
    for (const conversation of conversations) await removeTree(admin, "rim-chat", String(conversation.id));
    for (const membership of memberships) {
      await removeTree(admin, "rim-chat", String(membership.conversation_id) + "/" + userId);
    }
    for (const bucket of ["rim-avatars", "rim-posts", "rim-products", "rim-documents"]) {
      await removeTree(admin, bucket, userId);
    }

    // 3) Remove rows only after all storage prefixes have been cleaned successfully.
    const { error: groupDeleteError } = await admin.from("groups").delete().eq("created_by", userId);
    if (groupDeleteError) throw new Error("groups");
    const { error: conversationDeleteError } = await admin.from("conversations").delete().eq("created_by", userId);
    if (conversationDeleteError) throw new Error("conversations");

    // 4) Delete the auth user: profiles and everything referencing it cascade.
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) throw new Error("auth");
    return json({ ok: true }, 200, origin);
  } catch (_e) {
    return json({ error: "تعذر حذف الحساب كاملاً. تواصل معنا ليتم الحذف يدوياً." }, 500, origin);
  }
});