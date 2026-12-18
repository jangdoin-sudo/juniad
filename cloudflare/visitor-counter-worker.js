export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const allowedOrigins = new Set([
      "https://jangdoin-sudo.github.io",
      "http://127.0.0.1:4173"
    ]);
    const corsOrigin = allowedOrigins.has(origin)
      ? origin
      : "https://jangdoin-sudo.github.io";
    const headers = {
      "Access-Control-Allow-Origin": corsOrigin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Session-ID",
      "Cache-Control": "no-store"
    };

    if (request.method === "OPTIONS") return new Response(null, { headers });
    const url = new URL(request.url);
    if (url.pathname !== "/visits") {
      return new Response("Not Found", { status: 404, headers });
    }

    const date = new Date().toISOString().slice(0, 10);
    const todayKey = `visits:${date}`;
    let total = Number(await env.JUNIAD_VISITORS.get("visits:total") || 0);
    let today = Number(await env.JUNIAD_VISITORS.get(todayKey) || 0);

    if (request.method === "POST") {
      if (origin && !allowedOrigins.has(origin)) {
        return new Response("Forbidden", { status: 403, headers });
      }
      const sessionId = request.headers.get("X-Session-ID") || "";
      if (!/^[A-Za-z0-9-]{8,80}$/.test(sessionId)) {
        return new Response("Invalid session", { status: 400, headers });
      }

      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
      const ipId = [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, "0")).join("");
      const hour = new Date().toISOString().slice(0, 13);
      const rateKey = `rate:${ipId}:${hour}`;
      const sessionKey = `session:${sessionId}:${date}`;
      const [rateCount, counted] = await Promise.all([
        env.JUNIAD_VISITORS.get(rateKey),
        env.JUNIAD_VISITORS.get(sessionKey)
      ]);

      if (Number(rateCount || 0) >= 60) {
        return new Response("Rate limited", { status: 429, headers });
      }

      if (!counted) {
        total += 1;
        today += 1;
        await Promise.all([
          env.JUNIAD_VISITORS.put("visits:total", String(total)),
          env.JUNIAD_VISITORS.put(todayKey, String(today)),
          env.JUNIAD_VISITORS.put(sessionKey, "1", { expirationTtl: 172800 }),
          env.JUNIAD_VISITORS.put(rateKey, String(Number(rateCount || 0) + 1), { expirationTtl: 7200 })
        ]);
      }
    } else if (request.method !== "GET") {
      return new Response("Method Not Allowed", { status: 405, headers });
    }

    return Response.json({ today, total }, { headers });
  }
};
