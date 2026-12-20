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
function normalizePhone(value: unknown): string {
  let raw = String(value ?? "").trim().replace(/[\s().-]/g, "");
  if (/^\d{8}$/.test(raw)) raw = "+222" + raw;
  else if (raw.startsWith("00222")) raw = "+" + raw.slice(2);
  else if (raw.startsWith("222")) raw = "+" + raw;
  return /^\+[1-9]\d{7,14}$/.test(raw) ? raw : "";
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
const COMMON_PASSWORDS = new Set([
  "1234567890", "12345678910", "0123456789", "0987654321", "1111111111", "0000000000",
  "password", "password1", "password12", "password123", "passw0rd123", "qwertyuiop", "qwerty1234", "qwerty12345",
  "azertyuiop", "azerty1234", "iloveyou12", "iloveyou123", "abc1234567", "abcdefghij", "admin12345", "admin123456",
  "welcome123", "letmein123", "monkey1234", "dragon1234", "football12", "football123", "mauritanie", "mauritania",
  "mauritania1", "mauritanie1", "nouakchott", "nouakchott1", "otlaaly123", "otlaaly1234", "atlaaly123",
]);
function weakPassword(password: string, phone: string): boolean {
  const p = password.toLowerCase();
  if (COMMON_PASSWORDS.has(p)) return true;
  if (/^(.)\1+$/.test(p)) return true;
  if (/^\d+$/.test(p)) {
    const asc = "01234567890123456789", desc = "98765432109876543210";
    if (asc.includes(p) || desc.includes(p)) return true;
  }
  const digits = phone.replace(/\D/g, "");
  if (digits && (p.includes(digits) || p.includes(digits.slice(-8)))) return true;
  return false;
}
// Recovery codes: 10 characters from an unambiguous 31-letter alphabet (about 49 bits), shown as XXXXX-XXXXX.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_COUNT = 8;
function randomCode(): string {
  let out = "";
  const limit = 256 - (256 % ALPHABET.length);
  while (out.length < 10) {
    const buf = new Uint8Array(16);
    crypto.getRandomValues(buf);
    for (const b of buf) {
      if (b < limit && out.length < 10) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out.slice(0, 5) + "-" + out.slice(5);
}
function normalizeCode(value: unknown): string {
  return String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}
const codeHash = (userId: string, code: string) => sha256Hex(userId + ":" + code);

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return new Response("Forbidden", { status: 403 });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "طريقة الطلب غير مدعومة." }, 405, origin);
  if (!SUPABASE_URL || !SERVICE_KEY || !PUBLIC_KEY) return json({ error: "الخدمة غير مكتملة الإعداد." }, 503, origin);

  let payload: Record<string, unknown>;
  try { payload = await req.json(); } catch { return json({ error: "بيانات الطلب غير صالحة." }, 400, origin); }
  const action = String(payload.action ?? "");
  if (action !== "generate" && action !== "status" && action !== "reset") {
    return json({ error: "نوع العملية غير معروف." }, 400, origin);
  }
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const publicClient = createClient(SUPABASE_URL, PUBLIC_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const ip = (req.headers.get("cf-connecting-ip") ?? (req.headers.get("x-forwarded-for") ?? "").split(",")[0]).trim() || "unknown";

  // ---------- reset: public, no session. Phone + recovery code + new password ----------
  if (action === "reset") {
    const GENERIC = "رقم الهاتف أو رمز الاسترداد غير صحيح.";
    if (await limited(admin, "recovery:ip:" + ip, 15, 3600)) {
      return json({ error: "محاولات كثيرة. حاول بعد ساعة." }, 429, origin);
    }
    const phone = normalizePhone(payload.phone);
    const code = normalizeCode(payload.code);
    const newPassword = String(payload.new_password ?? "");
    if (!phone || code.length !== 10) return json({ error: GENERIC }, 400, origin);
    if (await limited(admin, "recovery:phone:" + phone, 5, 3600)) {
      return json({ error: "محاولات كثيرة لهذا الحساب. حاول بعد ساعة." }, 429, origin);
    }
    if (newPassword.length < 10 || newPassword.length > 72) {
      return json({ error: "يجب أن تتكون كلمة المرور الجديدة من 10 أحرف على الأقل." }, 400, origin);
    }
    if (weakPassword(newPassword, phone)) {
      return json({ error: "كلمة المرور ضعيفة أو شائعة. اختر كلمة مرور أصعب في التخمين." }, 400, origin);
    }
    const { data: account } = await admin.from("account_private").select("user_id").eq("phone_e164", phone).maybeSingle();
    if (!account) {
      await codeHash("none", code); // keep timing similar
      return json({ error: GENERIC }, 400, origin);
    }
    const userId = String(account.user_id);
    const hash = await codeHash(userId, code);
    const { data: match } = await admin.from("account_recovery_codes").select("id")
      .eq("user_id", userId).eq("code_hash", hash).is("used_at", null).maybeSingle();
    if (!match) return json({ error: GENERIC }, 400, origin);
    // Burn the code atomically before changing the password (prevents double use).
    const { data: burned } = await admin.from("account_recovery_codes")
      .update({ used_at: new Date().toISOString() }).eq("id", match.id).is("used_at", null).select("id");
    if (!burned || burned.length !== 1) return json({ error: GENERIC }, 400, origin);
    const { error: updateError } = await admin.auth.admin.updateUserById(userId, { password: newPassword });
    if (updateError) {
      await admin.from("account_recovery_codes").update({ used_at: null }).eq("id", match.id);
      return json({ error: "تعذر تغيير كلمة المرور. حاول مجدداً." }, 500, origin);
    }
    // v141: أنهِ كل الجلسات القديمة بعد تغيير كلمة المرور بالاسترداد (قد يكون الحساب مخترقاً).
    try { await admin.rpc("rim_revoke_user_sessions_v141", { p_user_id: userId }); } catch (_e) { /* best effort */ }
    const { count } = await admin.from("account_recovery_codes").select("id", { count: "exact", head: true })
      .eq("user_id", userId).is("used_at", null);
    return json({ ok: true, remaining: count ?? 0 }, 200, origin);
  }

  // ---------- generate / status: need a signed-in session ----------
  const accessToken = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!accessToken) return json({ error: "انتهت جلسة الدخول. سجّل الدخول من جديد." }, 401, origin);
  const { data: sessionData, error: sessionError } = await admin.auth.getUser(accessToken);
  const user = sessionData?.user;
  if (sessionError || !user) return json({ error: "جلسة الدخول غير صالحة. سجّل الدخول من جديد." }, 401, origin);

  if (action === "status") {
    const { count } = await admin.from("account_recovery_codes").select("id", { count: "exact", head: true })
      .eq("user_id", user.id).is("used_at", null);
    return json({ ok: true, remaining: count ?? 0 }, 200, origin);
  }

  // generate
  if (await limited(admin, "recovery_generate:user:" + user.id, 4, 900)) {
    return json({ error: "محاولات كثيرة. حاول لاحقاً." }, 429, origin);
  }
  const password = String(payload.password ?? "");
  if (!password) return json({ error: "أدخل كلمة المرور لإنشاء الرموز." }, 400, origin);
  if (!user.email) return json({ error: "تعذر التحقق من الحساب." }, 401, origin);
  const { error: passwordError } = await publicClient.auth.signInWithPassword({ email: user.email, password });
  if (passwordError) return json({ error: "كلمة المرور غير صحيحة." }, 401, origin);

  const codes: string[] = [];
  while (codes.length < CODE_COUNT) {
    const c = randomCode();
    if (!codes.includes(c)) codes.push(c);
  }
  const rows = [];
  for (const c of codes) rows.push({ user_id: user.id, code_hash: await codeHash(user.id, normalizeCode(c)) });
  // v141: أدرج الرموز الجديدة أولاً ثم احذف القديمة؛ أي فشل مؤقت لا يُفقد المستخدم رموزه كلها.
  const { data: inserted, error: insertError } = await admin.from("account_recovery_codes").insert(rows).select("id");
  if (insertError || !inserted || inserted.length !== rows.length) {
    return json({ error: "تعذر حفظ الرموز. حاول مجدداً." }, 500, origin);
  }
  const keepIds = inserted.map((r: { id: string }) => r.id);
  const { error: pruneError } = await admin.from("account_recovery_codes").delete()
    .eq("user_id", user.id).not("id", "in", "(" + keepIds.join(",") + ")");
  if (pruneError) {
    // تراجع: أزل الرموز الجديدة وأبقِ القديمة صالحة بدل ترك مجموعتين فعّالتين.
    await admin.from("account_recovery_codes").delete().in("id", keepIds);
    return json({ error: "تعذر إنشاء الرموز. حاول مجدداً." }, 500, origin);
  }
  return json({ ok: true, codes }, 200, origin);
});