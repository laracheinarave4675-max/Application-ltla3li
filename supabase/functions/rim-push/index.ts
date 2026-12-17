// اطلعلي v121 — إرسال الإشعارات الفورية (Web Push).
// وضعان: webhook داخلي موثّق بسر مشترك، واختبار ذاتي لمستخدم مسجّل عبر JWT.
// لا يُرسل محتوى الرسائل نفسها.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY");
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY");
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "https://otla3li-community.onrender.com";
const WEBHOOK_SECRET = Deno.env.get("PUSH_WEBHOOK_SECRET");
const APP_ORIGIN = "https://otla3li-community.onrender.com";
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
};

const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function describe(kind: string, actor: string, entity: string | null) {
  const open = (k: string) => `/?rimNotif=${encodeURIComponent(k)}${entity && UUID.test(entity) ? `&e=${entity}` : ""}`;
  switch (kind) {
    case "message": return { title: actor, body: "أرسل لك رسالة جديدة", url: open("message"), tag: `msg-${entity ?? ""}` };
    case "like": return { title: "إعجاب جديد", body: `${actor} أعجب بمنشورك`, url: open("like"), tag: `like-${entity ?? ""}` };
    case "comment": return { title: "تعليق جديد", body: `${actor} علّق على منشورك`, url: open("comment"), tag: `comment-${entity ?? ""}` };
    case "friend_request": return { title: "طلب صداقة", body: `${actor} أرسل لك طلب صداقة`, url: open("friend_request"), tag: "friend-request" };
    case "friend_accepted": return { title: "صداقة جديدة", body: `${actor} قبل طلب صداقتك`, url: open("friend_accepted"), tag: "friend-accepted" };
    case "follow": return { title: "متابع جديد", body: `${actor} بدأ بمتابعتك`, url: open("follow"), tag: "follow" };
    case "group_invite": return { title: "دعوة إلى مجموعة", body: `${actor} دعاك للانضمام إلى مجموعة`, url: open("group_invite"), tag: "group-invite" };
    case "group_join_request": return { title: "طلب انضمام", body: `${actor} طلب الانضمام إلى مجموعتك`, url: open("group_join_request"), tag: "group-join" };
    case "group_announcement": return { title: "إعلان في مجموعة", body: `${actor} نشر إعلاناً`, url: open("group_announcement"), tag: "group-ann" };
    case "group_mention": return { title: "إشارة في مجموعة", body: `${actor} أشار إليك`, url: open("group_mention"), tag: "group-mention" };
    default: return { title: "اطلعلي", body: "لديك إشعار جديد", url: "/", tag: "rim-generic" };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!VAPID_PUBLIC || !VAPID_PRIVATE || !WEBHOOK_SECRET) return json({ error: "not_configured" }, 500);
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "bad_request" }, 400);

  let recipient: string;
  let payload: { title: string; body: string; url: string; tag: string; kind?: string; entity_id?: string };
  let ttl = 86400;

  const secret = req.headers.get("x-rim-push-secret");
  if (secret) {
    if (!safeEqual(secret, WEBHOOK_SECRET)) return json({ error: "forbidden" }, 403);
    if (!UUID.test(String(body.recipient_id))) return json({ error: "bad_recipient" }, 400);
    recipient = String(body.recipient_id);
    let actorName = "عضو في اطلعلي";
    if (UUID.test(String(body.actor_id))) {
      const { data } = await admin.from("profiles").select("display_name").eq("id", body.actor_id).maybeSingle();
      if (data?.display_name) actorName = String(data.display_name).slice(0, 60);
    }
    const kind = String(body.kind || "");
    const entityId = body.entity_id ? String(body.entity_id) : null;
    if (kind === "call" && entityId && UUID.test(entityId)) {
      const { data: session } = await admin.from("call_sessions")
        .select("id,call_type,status,created_at")
        .eq("id", entityId)
        .maybeSingle();
      if (!session || session.status !== "ringing" ||
          Date.now() - new Date(session.created_at).getTime() > 60000) {
        return json({ sent: 0, skipped: true, reason: "call_not_ringing" });
      }
      const video = session.call_type === "video";
      payload = {
        title: video ? "مكالمة فيديو واردة" : "مكالمة صوتية واردة",
        body: actorName + (video ? " يتصل بك عبر الفيديو" : " يتصل بك صوتياً"),
        url: "/?rimNotif=call&e=" + encodeURIComponent(entityId),
        tag: "call-" + entityId,
        kind: "call",
        entity_id: entityId,
      };
      ttl = 45;
    } else if (kind === "group_call" && entityId && UUID.test(entityId)) {
      payload = {
        title: "مكالمة جماعية في اطلعلي",
        body: actorName + " بدأ مكالمة جماعية في مجموعتك",
        url: "/?rimNotif=group_call&e=" + encodeURIComponent(entityId),
        tag: "group-call-" + entityId,
        kind: "group_call",
        entity_id: entityId,
      };
      ttl = 90;
    } else {
      payload = describe(kind, actorName, entityId);
    }
  } else {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data, error } = token ? await admin.auth.getUser(token) : { data: null, error: new Error("no token") };
    if (error || !data?.user) return json({ error: "unauthorized" }, 401);
    if (body.test !== true) return json({ error: "bad_request" }, 400);
    recipient = data.user.id;
    payload = { title: "اطلعلي", body: "الإشعارات تعمل على هذا الجهاز ✅", url: "/", tag: "rim-test" };
  }

  const { data: subs, error: subsError } = await admin
    .from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id", recipient).limit(20);
  if (subsError) return json({ error: "subscriptions_unavailable" }, 500);

  let sent = 0, removed = 0, failed = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { TTL: ttl, urgency: "high" },
      );
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) { await admin.from("push_subscriptions").delete().eq("id", s.id); removed++; }
      else { failed++; console.error("push failed", code); }
    }
  }));
  return json({ sent, removed, failed });
});