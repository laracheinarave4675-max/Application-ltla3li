import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SUPABASE_KEY = (() => {
  const legacy = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}");
    return typeof keys.default === "string" ? keys.default : "";
  } catch {
    return "";
  }
})();

const ALLOWED_ORIGINS = new Set([
  "https://otla3li-community.onrender.com",
  "https://rim-social-mauritania.vercel.app",
  "https://rim-social-mauritania-studio-37a2.vercel.app",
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
    headers: {
      ...cors(origin),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "Pragma": "no-cache",
    },
  });
}

function readTurnUrls(raw: string): string[] {
  let values: unknown;
  try {
    values = JSON.parse(raw);
  } catch {
    values = raw.split(",");
  }
  if (!Array.isArray(values) || values.length < 1 || values.length > 8) {
    throw new Error("TURN_SERVER_URLS must contain between one and eight URLs");
  }
  const urls = values.map((value) => String(value).trim());
  for (const url of urls) {
    if (
      url.length > 512 ||
      !/^turns?:[^\s]+$/i.test(url) ||
      url.includes("@") ||
      url.includes("#")
    ) {
      throw new Error("TURN_SERVER_URLS contains an invalid TURN URL");
    }
  }
  return [...new Set(urls)];
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function createTurnCredential(userId: string, secret: string, expiresAt: number) {
  const username = `${expiresAt}:${userId}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(username),
  );
  return { username, credential: toBase64(new Uint8Array(signature)) };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return new Response("Forbidden", { status: 403 });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (!SUPABASE_URL || !SUPABASE_KEY || !SERVICE_ROLE_KEY) {
    return json({ error: "Authentication service is not configured." }, 503, origin);
  }

  const authorization = req.headers.get("authorization") ?? "";
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!accessToken) return json({ error: "Sign-in is required." }, 401, origin);

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    global: { headers: { Authorization: "Bearer " + accessToken } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data.user) return json({ error: "Your session is no longer valid." }, 401, origin);

  // Keep the TURN credential endpoint cheap and bounded per authenticated account.
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: allowed, error: limitError } = await admin.rpc("consume_auth_rate_limit", {
    p_key_hash: await sha256Hex("turn-credentials:" + data.user.id),
    p_max_attempts: 12,
    p_window_seconds: 60,
  });
  if (limitError || typeof allowed !== "boolean") {
    return json({ error: "The call service is temporarily unavailable." }, 503, origin);
  }
  if (!allowed) return json({ error: "Too many call setup attempts. Try again shortly." }, 429, origin);

  const rawUrls = Deno.env.get("TURN_SERVER_URLS") ?? "";
  const sharedSecret = Deno.env.get("TURN_SHARED_SECRET") ?? "";

  // TURN is an optional deployment dependency. Keep STUN-only operation until
  // both server URLs and its shared secret have been configured safely.
  if (!rawUrls && !sharedSecret) {
    return json({ configured: false, iceServers: [] }, 200, origin);
  }
  if (!rawUrls || !sharedSecret || sharedSecret.length < 32) {
    return json({ error: "TURN is only partially configured." }, 503, origin);
  }

  try {
    const urls = readTurnUrls(rawUrls);
    const parsedTtl = Number(Deno.env.get("TURN_TTL_SECONDS") ?? "600");
    const ttlSeconds = Number.isFinite(parsedTtl)
      ? Math.max(300, Math.min(3600, Math.floor(parsedTtl)))
      : 600;
    const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
    const credential = await createTurnCredential(data.user.id, sharedSecret, expiresAt);
    return json({
      configured: true,
      expiresAt,
      ttlSeconds,
      iceServers: [{ urls, ...credential }],
    }, 200, origin);
  } catch {
    return json({ error: "TURN configuration is invalid." }, 503, origin);
  }
});
