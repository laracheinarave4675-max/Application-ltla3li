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
const attempts = new Map<string, { started: number; count: number }>();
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
function normalizePhone(value: unknown): string {
  let raw = String(value ?? "").trim().replace(/[\s().-]/g, "");
  if (/^\d{8}$/.test(raw)) raw = "+222" + raw;
  else if (raw.startsWith("00222")) raw = "+" + raw.slice(2);
  else if (raw.startsWith("222")) raw = "+" + raw;
  return /^\+[1-9]\d{7,14}$/.test(raw) ? raw : "";
}
function memoryLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now(), old = attempts.get(key);
  if (!old || now - old.started > windowMs) {
    attempts.set(key, { started: now, count: 1 });
    return false;
  }
  old.count += 1;
  return old.count > max;
}
async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
// Persistent limiter backed by the database (survives restarts). Falls back to memory if the RPC fails.
// Returns true when the request must be rejected.
async function limited(admin: ReturnType<typeof createClient>, key: string, max: number, windowSeconds: number): Promise<boolean> {
  try {
    const { data, error } = await admin.rpc("consume_auth_rate_limit", {
      p_key_hash: await sha256Hex(key),
      p_max_attempts: max,
      p_window_seconds: windowSeconds,
    });
    if (error || typeof data !== "boolean") return memoryLimited(key, max, windowSeconds * 1000);
    return data === false;
  } catch {
    return memoryLimited(key, max, windowSeconds * 1000);
  }
}
function clientIp(req: Request): string {
  return (req.headers.get("cf-connecting-ip") ?? (req.headers.get("x-forwarded-for") ?? "").split(",")[0]).trim() || "unknown";
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return new Response("Forbidden", { status: 403 });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "الطريقة غير مدعومة." }, 405, origin);
  if (!SUPABASE_URL || !SERVICE_KEY || !PUBLIC_KEY) {
    return json({ error: "خدمة الحسابات غير مكتملة الإعداد." }, 503, origin);
  }
  let payload: Record<string, unknown>;
  try { payload = await req.json(); }
  catch { return json({ error: "بيانات الطلب غير صالحة." }, 400, origin); }

  const action = String(payload.action ?? "");
  if (action !== "signin" && action !== "change_phone") {
    return json({ error: "نوع العملية غير معروف." }, 400, origin);
  }
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const publicClient = createClient(SUPABASE_URL, PUBLIC_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const ip = clientIp(req);

  if (action === "signin") {
    // Per-IP: 40 attempts / 10 min. Per-phone: 8 attempts / 15 min (slows password guessing on one account).
    if (await limited(admin, "signin:ip:" + ip, 40, 600)) {
      return json({ error: "محاولات كثيرة خلال وقت قصير. انتظر قليلاً ثم حاول مجدداً." }, 429, origin);
    }
    const phone = normalizePhone(payload.phone);
    const password = String(payload.password ?? "");
    if (!phone || !password) return json({ error: "أدخل كلمة المرور ورقم الهاتف." }, 400, origin);
    if (await limited(admin, "signin:phone:" + phone, 8, 900)) {
      return json({ error: "محاولات كثيرة لهذا الحساب. حاول مجدداً بعد 15 دقيقة." }, 429, origin);
    }
    const { data: account, error: lookupError } = await admin
      .from("account_private").select("user_id").eq("phone_e164", phone).maybeSingle();
    if (lookupError || !account) return json({ error: "بيانات الدخول غير صحيحة." }, 401, origin);
    const { data: accountAuth, error: authLookupError } = await admin.auth.admin.getUserById(account.user_id);
    const email = accountAuth?.user?.email;
    if (authLookupError || !email) return json({ error: "بيانات الدخول غير صحيحة." }, 401, origin);
    const { data: session, error: signInError } = await publicClient.auth.signInWithPassword({ email, password });
    if (signInError || !session.session) return json({ error: "بيانات الدخول غير صحيحة." }, 401, origin);
    return json({ ok: true, session: {
      access_token: session.session.access_token,
      refresh_token: session.session.refresh_token,
    } }, 200, origin);
  }

  if (await limited(admin, "change_phone:ip:" + ip, 10, 900)) {
    return json({ error: "محاولات تغيير كثيرة. حاول لاحقاً." }, 429, origin);
  }
  const authHeader = req.headers.get("authorization") ?? "";
  const accessToken = authHeader.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const newPhone = normalizePhone(payload.phone);
  const currentPassword = String(payload.password ?? "");
  if (!accessToken) return json({ error: "انتهت جلسة الدخول. سجّل الدخول من جديد." }, 401, origin);
  if (!newPhone || !currentPassword) {
    return json({ error: "أدخل رقم الهاتف الجديد وكلمة المرور الحالية." }, 400, origin);
  }
  const sessionClient = createClient(SUPABASE_URL, PUBLIC_KEY, {
    global: { headers: { Authorization: "Bearer " + accessToken } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: sessionData, error: sessionError } = await sessionClient.auth.getUser(accessToken);
  const sessionUser = sessionData?.user;
  if (sessionError || !sessionUser) return json({ error: "جلسة الدخول غير صالحة. سجّل الدخول من جديد." }, 401, origin);
  if (await limited(admin, "change_phone:user:" + sessionUser.id, 5, 900)) {
    return json({ error: "محاولات تغيير كثيرة. حاول لاحقاً." }, 429, origin);
  }
  const { data: authData, error: authLookupError } = await admin.auth.admin.getUserById(sessionUser.id);
  const email = authData?.user?.email;
  if (authLookupError || !email) return json({ error: "تعذر التحقق من الحساب." }, 401, origin);
  const { error: passwordError } = await publicClient.auth.signInWithPassword({ email, password: currentPassword });
  if (passwordError) return json({ error: "كلمة المرور الحالية غير صحيحة." }, 401, origin);

  const { data: phoneOwner, error: phoneLookupError } = await admin
    .from("account_private").select("user_id").eq("phone_e164", newPhone).maybeSingle();
  if (phoneLookupError) return json({ error: "تعذر التحقق من رقم الهاتف حالياً." }, 503, origin);
  if (phoneOwner && phoneOwner.user_id !== sessionUser.id) {
    return json({ error: "رقم الهاتف مرتبط بحساب آخر ولا يمكن تكراره." }, 409, origin);
  }
  const { error: updateError } = await admin.from("account_private").upsert({
    user_id: sessionUser.id,
    phone_e164: newPhone,
  }, { onConflict: "user_id" });
  if (updateError) {
    if (updateError.code === "23505") {
      return json({ error: "رقم الهاتف مرتبط بحساب آخر ولا يمكن تكراره." }, 409, origin);
    }
    return json({ error: "تعذر تحديث رقم الهاتف. حاول مجدداً." }, 500, origin);
  }
  return json({ ok: true, phone: newPhone }, 200, origin);
});