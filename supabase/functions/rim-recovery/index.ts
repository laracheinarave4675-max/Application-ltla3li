import { createClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const ORIGINS = new Set([
  "https://rim-social-mauritania-studio-37a2.vercel.app",
  "https://rim-social-mauritania.vercel.app",
]);
const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const reply = (body: unknown, status: number, origin: string) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const hash = async (value: string) => {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((x) => x.toString(16).padStart(2, "0")).join("");
};
const normalizePhone = (value: string) => {
  const compact = value.replace(/[\s()-]/g, "");
  if (!/^\+222\d{8}$/.test(compact)) throw new Error("أدخل رقم موريتاني صحيحاً يبدأ بـ +222.");
  return compact;
};
const randomCode = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const hex = [...bytes].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();
  return hex.slice(0, 8) + "-" + hex.slice(8);
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (!ORIGINS.has(origin)) return new Response("Forbidden", { status: 403 });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return reply({ error: "طريقة الطلب غير مدعومة." }, 405, origin);
  if (!URL || !SERVICE || !ANON) return reply({ error: "الخدمة غير مكتملة الإعداد." }, 503, origin);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "بيانات الطلب غير صالحة." }, 400, origin); }

  const admin = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
  const action = String(body.action ?? "");

  if (action === "status" || action === "generate") {
    const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
    if (!token) return reply({ error: "سجّل الدخول أولاً." }, 401, origin);
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user) return reply({ error: "جلسة الدخول غير صالحة." }, 401, origin);
    const userId = auth.user.id;
    if (action === "status") {
      const { count, error } = await admin.from("account_recovery_codes").select("id", { count: "exact", head: true }).eq("user_id", userId).is("used_at", null).gt("expires_at", new Date().toISOString());
      if (error) return reply({ error: "تعذر تحميل حالة رموز الاسترداد." }, 500, origin);
      return reply({ ok: true, remaining: count ?? 0 }, 200, origin);
    }
    const phoneResult = await admin.from("account_private").select("phone_e164").eq("user_id", userId).maybeSingle();
    if (phoneResult.error || !phoneResult.data?.phone_e164) return reply({ error: "لا يوجد رقم هاتف محفوظ لهذا الحساب." }, 400, origin);
    const limited = await admin.rpc("consume_auth_rate_limit", { p_key_hash: await hash("recovery-generate:" + userId), p_max_attempts: 3, p_window_seconds: 3600 });
    if (limited.error || limited.data !== true) return reply({ error: "تم تجاوز عدد مرات إصدار الرموز. حاول لاحقاً." }, 429, origin);

    const codes = Array.from({ length: 8 }, randomCode);
    const rows = await Promise.all(codes.map(async (code) => ({ user_id: userId, code_hash: await hash(userId + ":" + code), expires_at: new Date(Date.now() + 180 * 86400000).toISOString() })));
    const { error: deleteError } = await admin.from("account_recovery_codes").delete().eq("user_id", userId);
    if (deleteError) return reply({ error: "تعذر تحديث رموز الاسترداد." }, 500, origin);
    const { error: insertError } = await admin.from("account_recovery_codes").insert(rows);
    if (insertError) return reply({ error: "تعذر حفظ رموز الاسترداد." }, 500, origin);
    return reply({ ok: true, codes }, 200, origin);
  }

  if (action === "reset") {
    let phone: string;
    try { phone = normalizePhone(String(body.phone ?? "")); } catch (error) { return reply({ error: error instanceof Error ? error.message : "رقم الهاتف غير صالح." }, 400, origin); }
    const code = String(body.code ?? "").trim().toUpperCase();
    const password = String(body.new_password ?? "");
    if (!/^[A-F0-9]{8}-[A-F0-9]{8}$/.test(code)) return reply({ error: "رمز الاسترداد غير صالح." }, 400, origin);
    if (password.length < 10 || password.length > 72) return reply({ error: "كلمة المرور يجب أن تكون بين 10 و72 حرفاً." }, 400, origin);
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const limited = await admin.rpc("consume_auth_rate_limit", { p_key_hash: await hash("recovery-reset:" + ip + ":" + phone), p_max_attempts: 5, p_window_seconds: 3600 });
    if (limited.error || limited.data !== true) return reply({ error: "محاولات كثيرة. حاول لاحقاً." }, 429, origin);
    const { data: account, error: accountError } = await admin.from("account_private").select("user_id").eq("phone_e164", phone).maybeSingle();
    if (accountError || !account?.user_id) return reply({ error: "رقم الهاتف أو رمز الاسترداد غير صحيح." }, 400, origin);
    const codeHash = await hash(String(account.user_id) + ":" + code);
    const { data: consumed, error: consumeError } = await admin.rpc("consume_account_recovery_code", { p_user_id: account.user_id, p_code_hash: codeHash });
    if (consumeError || consumed !== true) return reply({ error: "رقم الهاتف أو رمز الاسترداد غير صحيح، أو سبق استخدام الرمز." }, 400, origin);
    const { error: updateError } = await admin.auth.admin.updateUserById(account.user_id, { password });
    if (updateError) return reply({ error: "تم استهلاك الرمز لكن تعذر تحديث كلمة المرور. تواصل مع الدعم." }, 500, origin);
    return reply({ ok: true }, 200, origin);
  }
  return reply({ error: "العملية غير مدعومة." }, 400, origin);
});
