import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import dns from "node:dns/promises";
import net from "node:net";
import sharp from "sharp";

const PORT = Number(process.env.PORT) || 5500;
const ROOT_DIR = path.resolve(process.cwd());
const CACHE_MAX_ENTRIES = 150;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const MAX_UPSTREAM_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_JSON_BODY_BYTES = 16 * 1024;
const ALLOWED_REMOTE_IMAGE_HOSTS = new Set(["kmzvxuzparxejoiawtoy.supabase.co"]);
const ALLOWED_STATIC_DIRS = ["css", "js", "assets", "docs"];

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), payment=(), usb=(), geolocation=(self)",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://kmzvxuzparxejoiawtoy.supabase.co; " +
    "connect-src 'self' https://kmzvxuzparxejoiawtoy.supabase.co wss://kmzvxuzparxejoiawtoy.supabase.co; " +
    "frame-src https://maps.google.com https://www.google.com; frame-ancestors 'none'; " +
    "object-src 'none'; base-uri 'self'; form-action 'self'"
};

const imageCache = new Map();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      a >= 224
    );
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80")) return true;
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIp(mapped[1]);
    return false;
  }
  return true;
}

// SSRF guard: https only, allowlisted hosts only, and every resolved IP must be public
async function isSafeRemoteImageUrl(parsed) {
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    return false;
  }
  if (!ALLOWED_REMOTE_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())) {
    return false;
  }
  try {
    const records = await dns.lookup(parsed.hostname, { all: true });
    return records.length > 0 && records.every((r) => !isPrivateIp(r.address));
  } catch {
    return false;
  }
}

function getCachedImage(key) {
  const entry = imageCache.get(key);
  if (!entry) {
    return null;
  }
  if (Date.now() > entry.expiresAt) {
    imageCache.delete(key);
    return null;
  }
  // Refresh LRU order
  imageCache.delete(key);
  imageCache.set(key, entry);
  return entry.buffer;
}

function setCachedImage(key, buffer) {
  if (imageCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey) {
      imageCache.delete(oldestKey);
    }
  }
  imageCache.set(key, {
    buffer,
    expiresAt: Date.now() + CACHE_TTL_MS
  });
}

async function handleSharpImageRequest(reqUrl, res) {
  const rawTarget = reqUrl.searchParams.get("url") || "";
  const widthParam = Number.parseInt(reqUrl.searchParams.get("w") || "800", 10);
  const heightParam = Number.parseInt(reqUrl.searchParams.get("h") || "0", 10);
  const qualityParam = Number.parseInt(reqUrl.searchParams.get("q") || "80", 10);
  const fitParam = reqUrl.searchParams.get("fit") || "inside";

  const width = Number.isFinite(widthParam) ? Math.min(Math.max(widthParam, 32), 1920) : 800;
  const height = Number.isFinite(heightParam) && heightParam > 0 ? Math.min(Math.max(heightParam, 32), 1920) : undefined;
  const quality = Number.isFinite(qualityParam) ? Math.min(Math.max(qualityParam, 40), 95) : 80;
  const fit = ["cover", "contain", "fill", "inside", "outside"].includes(fitParam) ? fitParam : "inside";

  const isLocalAsset = rawTarget.startsWith("assets/");
  let sourceKey = "";
  let localAssetPath = "";
  let parsedTarget = null;

  if (isLocalAsset) {
    const assetsRoot = path.join(ROOT_DIR, "assets");
    localAssetPath = path.resolve(ROOT_DIR, rawTarget);
    if (!localAssetPath.startsWith(assetsRoot + path.sep)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Blocked local asset path");
      return;
    }
    sourceKey = `local:${rawTarget}`;
  } else {
    try {
      parsedTarget = new URL(rawTarget);
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Invalid url parameter");
      return;
    }

    if (!(await isSafeRemoteImageUrl(parsedTarget))) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Blocked image URL");
      return;
    }
    sourceKey = parsedTarget.href;
  }

  const cacheKey = `${sourceKey}|w=${width}|h=${height || 0}|fit=${fit}|q=${quality}`;
  const cached = getCachedImage(cacheKey);
  if (cached) {
    res.writeHead(200, {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=86400, immutable",
      "X-Image-Optimizer": "sharp-cache"
    });
    res.end(cached);
    return;
  }

  try {
    let sourceBuffer;
    if (isLocalAsset) {
      sourceBuffer = await fs.readFile(localAssetPath);
    } else {
      const upstream = await fetch(parsedTarget.href, {
        signal: AbortSignal.timeout(12000),
        redirect: "error",
        headers: { Accept: "image/*;q=0.9" }
      });
      if (!upstream.ok) {
        throw new Error(`Upstream HTTP ${upstream.status}`);
      }
      const contentType = String(upstream.headers.get("content-type") || "").toLowerCase();
      if (!contentType.startsWith("image/")) {
        throw new Error("Upstream is not an image");
      }
      const declaredLength = Number(upstream.headers.get("content-length") || 0);
      if (declaredLength > MAX_UPSTREAM_IMAGE_BYTES) {
        throw new Error("Upstream image too large");
      }
      sourceBuffer = Buffer.from(await upstream.arrayBuffer());
      if (sourceBuffer.length > MAX_UPSTREAM_IMAGE_BYTES) {
        throw new Error("Upstream image too large");
      }
    }

    const outputBuffer = await sharp(sourceBuffer, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({
        width,
        height,
        fit: height ? fit : "inside",
        withoutEnlargement: true
      })
      .webp({ quality, effort: 4 })
      .toBuffer();

    setCachedImage(cacheKey, outputBuffer);
    res.writeHead(200, {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=86400, immutable",
      "X-Image-Optimizer": "sharp-live"
    });
    res.end(outputBuffer);
  } catch {
    // Graceful fallback: only ever redirect to a same-origin asset or an allowlisted host
    res.writeHead(302, { Location: isLocalAsset ? `/${rawTarget}` : parsedTarget.href });
    res.end();
  }
}

function isAllowedStaticPath(safePath) {
  const rel = path.relative(ROOT_DIR, safePath);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    return false;
  }
  const segments = rel.split(path.sep);
  if (segments.some((segment) => segment.startsWith("."))) {
    return false;
  }
  if (segments.length === 1) {
    return segments[0] === "index.html";
  }
  return ALLOWED_STATIC_DIRS.includes(segments[0]);
}

async function handleStaticRequest(reqUrl, res) {
  let relPath;
  try {
    relPath = decodeURIComponent(reqUrl.pathname);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }
  if (relPath === "/" || relPath === "") {
    relPath = "/index.html";
  }
  if (relPath.includes("\0")) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }

  const safePath = path.resolve(ROOT_DIR, "." + relPath);
  if (!isAllowedStaticPath(safePath)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  try {
    const data = await fs.readFile(safePath);
    const ext = path.extname(safePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    if (ext === ".html") {
      const injected = data
        .toString("utf-8")
        .replace("</head>", '    <script src="/__dev-flag.js"></script>\n  </head>');
      res.writeHead(200, { "Content-Type": contentType, "Cache-Control": "no-store" });
      res.end(injected);
      return;
    }

    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": ext === ".webp" || ext === ".svg" ? "public, max-age=86400" : "no-store"
    });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  }
}

const ALLOWED_EDGE_FUNCTIONS = new Set([
  "send_otp",
  "verify_otp",
  "is_user_exists",
  "change_password"
]);
const SUPABASE_EDGE_BASE = "https://kmzvxuzparxejoiawtoy.supabase.co/functions/v1";

async function readRequestBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_JSON_BODY_BYTES) {
      const err = new Error("Request body too large");
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf-8");
}

async function handleEdgeFunctionProxy(req, reqUrl, res) {
  const slug = reqUrl.pathname.slice("/api/edge/".length).replace(/\/+$/, "");
  if (!ALLOWED_EDGE_FUNCTIONS.has(slug)) {
    res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Edge function not allowed" }));
    return;
  }

  try {
    const rawBody = await readRequestBody(req);
    const forwardHeaders = { "Content-Type": "application/json" };
    if (req.headers.apikey) {
      forwardHeaders.apikey = String(req.headers.apikey);
    }
    if (req.headers.authorization) {
      forwardHeaders.Authorization = String(req.headers.authorization);
    }

    const upstream = await fetch(`${SUPABASE_EDGE_BASE}/${slug}`, {
      method: "POST",
      headers: forwardHeaders,
      body: rawBody || "{}",
      signal: AbortSignal.timeout(15000)
    });
    const text = await upstream.text();
    res.writeHead(upstream.status, {
      "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });
    res.end(text);
  } catch (err) {
    const status = err && err.statusCode === 413 ? 413 : 502;
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: status === 413 ? "Request body too large" : "Failed to reach Supabase Edge Function" }));
  }
}

const server = http.createServer(async (req, res) => {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(name, value);
  }
  try {
    const reqUrl = new URL(req.url || "/", "http://localhost");
    if (req.method === "GET" && reqUrl.pathname === "/__dev-flag.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store" });
      res.end("window.__RESTOQR_SHARP_PROXY__ = true;");
      return;
    }
    if (req.method === "GET" && reqUrl.pathname === "/api/image") {
      await handleSharpImageRequest(reqUrl, res);
      return;
    }
    if (req.method === "POST" && reqUrl.pathname.startsWith("/api/edge/")) {
      await handleEdgeFunctionProxy(req, reqUrl, res);
      return;
    }
    if (req.method === "GET" || req.method === "HEAD") {
      await handleStaticRequest(reqUrl, res);
      return;
    }
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
  } catch {
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    }
    res.end("Internal Server Error");
  }
});
server.requestTimeout = 30000;
server.headersTimeout = 15000;

server.listen(PORT, () => {
  console.log(`RestoQR server with sharp image optimizer running at http://localhost:${PORT}`);
});
