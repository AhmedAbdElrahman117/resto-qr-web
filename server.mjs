import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const PORT = Number(process.env.PORT) || 5500;
const ROOT_DIR = path.resolve(process.cwd());
const CACHE_MAX_ENTRIES = 150;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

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

function isPrivateOrBlockedHost(hostname) {
  const lower = String(hostname || "").toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower.endsWith(".local") ||
    lower.startsWith("10.") ||
    lower.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower) ||
    lower.startsWith("169.254.")
  ) {
    return true;
  }
  return false;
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

  const isLocalAsset = rawTarget.startsWith("assets/") && !rawTarget.includes("..");
  let sourceKey = "";
  let localAssetPath = "";
  let parsedTarget = null;

  if (isLocalAsset) {
    const assetsRoot = path.join(ROOT_DIR, "assets");
    localAssetPath = path.normalize(path.join(ROOT_DIR, rawTarget));
    if (!localAssetPath.startsWith(assetsRoot)) {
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

    if ((parsedTarget.protocol !== "https:" && parsedTarget.protocol !== "http:") || isPrivateOrBlockedHost(parsedTarget.hostname)) {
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
        headers: { Accept: "image/*,*/*;q=0.8" }
      });
      if (!upstream.ok) {
        throw new Error(`Upstream HTTP ${upstream.status}`);
      }
      sourceBuffer = Buffer.from(await upstream.arrayBuffer());
    }

    const outputBuffer = await sharp(sourceBuffer)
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
    // Graceful fallback to original image URL so images never break
    res.writeHead(302, { Location: isLocalAsset ? `/${rawTarget}` : parsedTarget.href });
    res.end();
  }
}

async function handleStaticRequest(reqUrl, res) {
  let relPath = decodeURIComponent(reqUrl.pathname);
  if (relPath === "/" || relPath === "") {
    relPath = "/main.html";
  }

  const safePath = path.normalize(path.join(ROOT_DIR, relPath));
  if (!safePath.startsWith(ROOT_DIR)) {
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
        .replace("</head>", "    <script>window.__RESTOQR_SHARP_PROXY__ = true;</script>\n  </head>");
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
  for await (const chunk of req) {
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
    res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: err?.message || "Failed to reach Supabase Edge Function" }));
  }
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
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
});

server.listen(PORT, () => {
  console.log(`RestoQR server with sharp image optimizer running at http://localhost:${PORT}`);
});
