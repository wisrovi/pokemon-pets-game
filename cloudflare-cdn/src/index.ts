export interface Env {
  RELEASES: R2Bucket;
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

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return new Response(JSON.stringify({ ok: true, service: "wpokemon-kids-cdn" }), {
        headers: { "Content-Type": "application/json", ...CORS_HEADERS },
      });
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
      return new Response(JSON.stringify({ ok: false, error: "File not found", key }), {
        status: 404,
        headers: { "Content-Type": "application/json", ...CORS_HEADERS },
      });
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
