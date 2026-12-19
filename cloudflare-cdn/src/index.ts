export interface Env {
  RELEASES: R2Bucket;
  DB?: D1Database;
}

const MIME_TYPES: Record<string, string> = {
  apk: "application/vnd.android.package-archive",
  exe: "application/vnd.microsoft.portable-executable",
  sh: "text/x-shellscript; charset=utf-8",
  ps1: "text/plain; charset=utf-8",
  json: "application/json; charset=utf-8",
  mp4: "video/mp4",
  png: "image/png",
  jpg: "image/jpeg",
};

const TRACKED_DOWNLOADS = new Set([
  "wpokemon-kids-controller.apk",
  "wpokemon-kids-arena-linux-x64",
  "wpokemon-kids-arena-win-x64.exe",
]);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const RATE_MAP = new Map<string, { n: number; ts: number }>();
function checkRate(ip: string): boolean {
  const now = Date.now();
  const cur = RATE_MAP.get(ip);
  if (!cur || now - cur.ts > 60_000) {
    RATE_MAP.set(ip, { n: 1, ts: now });
    return true;
  }
  if (cur.n >= 15) return false;
  cur.n++;
  return true;
}

function jsonResp(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return jsonResp({ ok: true, service: "wpokemon-kids-cdn", db: Boolean(env.DB), r2: Boolean(env.RELEASES) });
    }

    if (url.pathname === "/stats" && request.method === "GET") {
      if (!env.DB) return jsonResp({ ok: true, totalDownloads: 0, byFile: {}, byPlatform: { android: 0, linux: 0, windows: 0 } });
      try {
        const res = await env.DB.prepare("SELECT file_key, count FROM downloads").all<{ file_key: string; count: number }>();
        let total = 0;
        const byFile: Record<string, number> = {};
        for (const row of res.results || []) {
          byFile[row.file_key] = row.count;
          total += row.count;
        }
        const byPlatform = {
          android: byFile["wpokemon-kids-controller.apk"] || 0,
          linux: byFile["wpokemon-kids-arena-linux-x64"] || 0,
          windows: byFile["wpokemon-kids-arena-win-x64.exe"] || 0,
        };
        return jsonResp({ ok: true, totalDownloads: total, byFile, byPlatform });
      } catch {
        return jsonResp({ ok: true, totalDownloads: 0, byFile: {}, byPlatform: { android: 0, linux: 0, windows: 0 } });
      }
    }

    if (url.pathname === "/contact" && request.method === "POST") {
      const ip = request.headers.get("cf-connecting-ip") || "anon";
      if (!checkRate(ip)) return jsonResp({ ok: false, error: "Too many requests" }, 429);
      if (!env.DB) return jsonResp({ ok: false, error: "DB unavailable" }, 503);
      try {
        const body = (await request.json()) as { name?: string; subject?: string; message?: string };
        const name = (body.name || "").trim().slice(0, 80);
        const subject = (body.subject || "").trim().slice(0, 120);
        const message = (body.message || "").trim().slice(0, 1500);
        if (!name || !subject || !message) {
          return jsonResp({ ok: false, error: "Missing fields" }, 400);
        }
        const info = await env.DB.prepare("INSERT INTO contacts (name, subject, message) VALUES (?, ?, ?)")
          .bind(name, subject, message)
          .run();
        return jsonResp({ ok: true, id: info.meta?.last_row_id ?? null });
      } catch {
        return jsonResp({ ok: false, error: "Invalid request" }, 400);
      }
    }

    if (url.pathname === "/leaderboard" && request.method === "GET") {
      if (!env.DB) return jsonResp({ ok: true, entries: [] });
      try {
        const lim = Math.max(1, Math.min(20, Number(url.searchParams.get("limit")) || 10));
        const res = await env.DB.prepare(
          "SELECT player_name, specie, boss_specie, time_sec, created_at FROM leaderboard ORDER BY time_sec ASC LIMIT ?"
        ).bind(lim).all();
        return jsonResp({ ok: true, entries: res.results || [] });
      } catch {
        return jsonResp({ ok: true, entries: [] });
      }
    }

    if (url.pathname === "/score" && request.method === "POST") {
      const ip = request.headers.get("cf-connecting-ip") || "anon";
      if (!checkRate(ip)) return jsonResp({ ok: false, error: "Too many requests" }, 429);
      if (!env.DB) return jsonResp({ ok: false, error: "DB unavailable" }, 503);
      try {
        const body = (await request.json()) as {
          playerName?: string;
          specie?: string;
          bossSpecie?: string;
          timeSec?: number;
        };
        const playerName = (body.playerName || "Hero").trim().slice(0, 20);
        const specie = (body.specie || "pikachu").trim().toLowerCase().slice(0, 24);
        const bossSpecie = (body.bossSpecie || "charizard").trim().toLowerCase().slice(0, 24);
        const timeSec = Math.max(1, Math.min(600, Math.round(Number(body.timeSec) || 30)));
        await env.DB.prepare(
          "INSERT INTO leaderboard (player_name, specie, boss_specie, time_sec) VALUES (?, ?, ?, ?)"
        )
          .bind(playerName, specie, bossSpecie, timeSec)
          .run();
        return jsonResp({ ok: true });
      } catch {
        return jsonResp({ ok: false, error: "Invalid score" }, 400);
      }
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: CORS_HEADERS });
    }

    let key = url.pathname.replace(/^\/+/, "");
    if (key.startsWith("download/")) {
      key = key.slice("download/".length);
    }
    if (!key) {
      key = "version.json";
    }

    const obj = await env.RELEASES.get(key);
    if (!obj) {
      return jsonResp({ ok: false, error: "File not found", key }, 404);
    }

    if (request.method === "GET" && TRACKED_DOWNLOADS.has(key) && env.DB) {
      ctx.waitUntil(
        env.DB.prepare(
          "INSERT INTO downloads (file_key, count) VALUES (?, 1) ON CONFLICT(file_key) DO UPDATE SET count = count + 1, updated_at = datetime('now')"
        )
          .bind(key)
          .run()
          .catch(() => {})
      );
    }

    const ext = key.split(".").pop()?.toLowerCase() ?? "";
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    const isAttachment = ext === "apk" || ext === "exe" || key === "wpokemon-kids-arena-linux-x64";

    const headers = new Headers(CORS_HEADERS);
    headers.set("Content-Type", contentType);
    headers.set("Cache-Control", "public, max-age=300");
    if (obj.size) headers.set("Content-Length", String(obj.size));
    if (isAttachment) {
      headers.set("Content-Disposition", `attachment; filename="${key}"`);
    }

    return new Response(request.method === "HEAD" ? null : obj.body, {
      status: 200,
      headers,
    });
  },
};
