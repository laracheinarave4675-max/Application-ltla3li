import { createClient } from "npm:@supabase/supabase-js@2";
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
const COMMON_PASSWORDS = new Set([
  "1234567890", "12345678910", "0123456789", "0987654321", "1111111111", "0000000000",
  "password", "password1", "password12", "password123", "passw0rd123", "qwertyuiop", "qwerty1234", "qwerty12345",
  "azertyuiop", "azerty1234", "iloveyou12", "iloveyou123", "abc1234567", "abcdefghij", "admin12345", "admin123456",
  "welcome123", "letmein123", "monkey1234", "dragon1234", "football12", "football123", "mauritanie", "mauritania",
  "mauritania1", "mauritanie1", "nouakchott", "nouakchott1", "otlaaly123", "otlaaly1234", "atlaaly123",
]);
function weakPassword(password: string, phone: string, username: string): boolean {
  const p = password.toLowerCase();
  if (COMMON_PASSWORDS.has(p)) return true;
  if (/^(.)\1+$/.test(p)) return true;
  if (/^\d+$/.test(p)) {
    const asc = "01234567890123456789", desc = "98765432109876543210";
    if (asc.includes(p) || desc.includes(p)) return true;
  }
  const digitsOfPhone = phone.replace(/\D/g, "");
  if (digitsOfPhone && (p.includes(digitsOfPhone) || p.includes(digitsOfPhone.slice(-8)))) return true;
  if (username && username.length >= 4 && p === username.toLowerCase()) return true;
  return false;
}
function normalizePhone(value: unknown): string {
  let raw = String(value ?? "").trim().replace(/[\s().-]/g, "");
  if (/^\d{8}$/.test(raw)) raw = "+222" + raw;
  else if (raw.startsWith("00222")) raw = "+" + raw.slice(2);
  else if (raw.startsWith("222")) raw = "+" + raw;
  return /^\+[1-9]\d{7,14}$/.test(raw) ? raw : "";
}
function respond(origin: string, status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Vary": "Origin",
    },
  });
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
// Database-backed limiter (persists across restarts). Falls back to memory if the RPC fails.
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
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return new Response("Forbidden", { status: 403 });
  if (req.method === "OPTIONS") return respond(origin, 200, { ok: true });
  if (req.method !== "POST") return respond(origin, 405, { error: "طريقة الطلب غير مدعومة." });
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return respond(origin, 503, { error: "خدمة التسجيل غير متاحة." });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  // Guard request bursts (20 per 10 minutes); successful-format signup attempts
  // are separately capped at five per IP per hour immediately before account creation.
  if (await limited(admin, "register:ip:" + ip, 20, 600)) {
    return respond(origin, 429, { error: "محاولات كثيرة. حاول بعد قليل." });
  }
  try {
    const p = await req.json();
    const username = String(p.username ?? "").trim();
    const phone = normalizePhone(p.phone);
    const password = String(p.password ?? "");
    const displayName = String(p.display_name ?? "").trim();
    const city = String(p.city ?? "نواكشوط").trim().slice(0, 60) || "نواكشوط";
    const birthDate = String(p.birth_date ?? "").trim();
    const gender = String(p.gender ?? "prefer_not_to_say").trim();
    const validGenders = new Set(["male", "female", "other", "prefer_not_to_say"]);
    const parsedBirthDate = new Date(birthDate + "T00:00:00.000Z");
    let age = -1;
    if (birthDate.length === 10 && birthDate[4] === "-" && birthDate[7] === "-" && !Number.isNaN(parsedBirthDate.getTime()) && parsedBirthDate.toISOString().slice(0, 10) === birthDate) {
      const today = new Date();
      age = today.getUTCFullYear() - parsedBirthDate.getUTCFullYear();
      if (today.getUTCMonth() < parsedBirthDate.getUTCMonth() || (today.getUTCMonth() === parsedBirthDate.getUTCMonth() && today.getUTCDate() < parsedBirthDate.getUTCDate())) age--;
    }
    if (!username) return respond(origin, 400, { error: "أدخل اسم المستخدم." });
    if (!phone) return respond(origin, 400, { error: "أدخل رقم هاتف صحيحاً." });
    if (password.length < 10 || password.length > 72) return respond(origin, 400, { error: "يجب أن تتكون كلمة المرور من 10 أحرف على الأقل." });
    if (weakPassword(password, phone, username)) return respond(origin, 400, { error: "كلمة المرور ضعيفة أو شائعة. اختر كلمة مرور أصعب في التخمين." });
    if (!displayName || displayName.length > 48) return respond(origin, 400, { error: "أدخل الاسم الظاهر." });
    if (age < 13 || age > 120) return respond(origin, 400, { error: "تاريخ الميلاد غير صالح أو لا يستوفي الحد الأدنى للعمر." });
    if (!validGenders.has(gender)) return respond(origin, 400, { error: "قيمة النوع غير صالحة." });

    const { data: owner, error: lookupError } = await admin
      .from("account_private").select("user_id").eq("phone_e164", phone).maybeSingle();
    if (lookupError) return respond(origin, 503, { error: "تعذر التحقق من رقم الهاتف." });
    if (owner) return respond(origin, 409, { error: "رقم الهاتف مرتبط بحساب آخر." });

    // Only count a new-account attempt after its fields and phone uniqueness are valid.
    if (await limited(admin, "register:signup:ip:" + ip, 5, 3600)) {
      return respond(origin, 429, { error: "تم بلوغ حد إنشاء الحسابات لهذا الاتصال. حاول لاحقاً." });
    }

    const email = "r-" + crypto.randomUUID() + "@login.rim.invalid";
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username, display_name: displayName, city },
    });
    if (createError || !created.user) {
      return respond(origin, 400, { error: "تعذر إنشاء الحساب. تحقق من البيانات وحاول مجدداً." });
    }

    const userId = created.user.id;
    const { error: profileError } = await admin.from("profiles").upsert({
      id: userId,
      username,
      display_name: displayName,
      city,
    }, { onConflict: "id" });
    if (profileError) {
      await admin.auth.admin.deleteUser(userId);
      return respond(origin, 500, { error: "تعذر حفظ الملف الشخصي." });
    }

    const { error: privateError } = await admin.from("account_private").insert({
      user_id: userId,
      phone_e164: phone,
    });
    if (privateError) {
      await admin.auth.admin.deleteUser(userId);
      if (privateError.code === "23505") {
        return respond(origin, 409, { error: "رقم الهاتف مرتبط بحساب آخر." });
      }
      return respond(origin, 500, { error: "تعذر حفظ رقم الهاتف الخاص." });
    }

    const { error: detailsError } = await admin.from("profile_private_details").upsert({
      user_id: userId,
      birth_date: birthDate,
      gender,
      city,
    }, { onConflict: "user_id" });
    if (detailsError) {
      await admin.from("account_private").delete().eq("user_id", userId);
      await admin.auth.admin.deleteUser(userId);
      return respond(origin, 500, { error: "تعذر حفظ بيانات التسجيل الخاصة." });
    }
    return respond(origin, 200, { success: true, email });
  } catch {
    return respond(origin, 400, { error: "تعذر معالجة الطلب. تحقق من البيانات." });
  }
});
