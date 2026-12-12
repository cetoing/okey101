import { handle } from "./core.js";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const rest = (q: string, init: RequestInit = {}) =>
  fetch(`${URL_}/rest/v1/rooms${q}`, { ...init, headers: { ...H, ...(init.headers || {}) } });

const store = {
  async get(code: string) {
    const r = await rest(`?code=eq.${encodeURIComponent(code)}&select=state,v`);
    const rows = r.ok ? await r.json() : [];
    return rows[0] || null;
  },
  async create(code: string, state: unknown) {
    const old = new Date(Date.now() - 7 * 864e5).toISOString();
    rest(`?updated_at=lt.${old}`, { method: "DELETE" }).catch(() => {});
    fetch(`${URL_}/rest/v1/presence?at=lt.${old}`, { method: "DELETE", headers: H }).catch(() => {});
    const r = await rest("", { method: "POST", body: JSON.stringify({ code, state, v: 1 }), headers: { Prefer: "return=minimal" } });
    await r.body?.cancel();
    return r.ok;
  },
  async put(code: string, state: unknown, v: number) {
    const r = await rest(`?code=eq.${encodeURIComponent(code)}&v=eq.${v}&select=v`, {
      method: "PATCH", headers: { Prefer: "return=representation" },
      body: JSON.stringify({ state, v: v + 1, updated_at: new Date().toISOString() }),
    });
    const rows = r.ok ? await r.json() : [];
    return rows.length === 1;
  },
  async beat(code: string, token: string) {
    try {
      const r = await fetch(`${URL_}/rest/v1/presence`, {
        method: "POST", headers: { ...H, Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ code, token, at: new Date().toISOString() }),
      });
      await r.body?.cancel();
    } catch (_) { /* önemli değil */ }
  },
  async seen(code: string, token: string) {
    const r = await fetch(`${URL_}/rest/v1/presence?code=eq.${encodeURIComponent(code)}&token=eq.${encodeURIComponent(token)}&select=at`, { headers: H });
    const rows = r.ok ? await r.json() : [];
    return rows[0] ? Date.parse(rows[0].at) : 0;
  },
};

async function notify(code: string, v: number) {
  try {
    const r = await fetch(`${URL_}/realtime/v1/api/broadcast`, {
      method: "POST", headers: H,
      body: JSON.stringify({ messages: [{ topic: `room:${code}`, event: "u", payload: { v } }] }),
    });
    await r.body?.cancel();
  } catch (_) { /* istemciler ayrıca yokluyor */ }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch (_) { /* boş */ }
  const out = await handle(body, store, notify);
  return new Response(JSON.stringify(out), { headers: { ...CORS, "Content-Type": "application/json" } });
});
