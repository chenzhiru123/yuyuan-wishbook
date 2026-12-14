import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import compression from "compression";
import express from "express";
import { AppError } from "./errors.js";
import {
  SESSION_COOKIE,
  clearSessionCookie,
  createSessionToken,
  parseCookies,
  sessionCookie,
  verifySessionToken,
} from "./auth.js";

const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 14;

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function isSecureRequest(req) {
  return req.secure || String(req.get("x-forwarded-proto") || "").split(",")[0].trim() === "https";
}

function clientIp(req) {
  return req.ip || req.socket.remoteAddress || "unknown";
}

export function createApp({ store, staticDir, logger = console }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(compression({ threshold: 512 }));
  app.use(express.json({ limit: "64kb" }));

  const loginAttempts = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of loginAttempts.entries()) {
      if (entry.resetAt <= now) loginAttempts.delete(ip);
    }
  }, 5 * 60 * 1000).unref();

  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=()",
    );
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "base-uri 'none'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "manifest-src 'self'",
        "worker-src 'self'",
      ].join("; "),
    );
    if (isSecureRequest(req)) {
      res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
    }
    if (req.path.startsWith("/api/")) {
      res.setHeader("Cache-Control", "no-store");
    }
    next();
  });

  app.use((req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const origin = req.get("origin");
    if (!origin) return next();
    try {
      const originHost = new URL(origin).host;
      if (originHost !== req.get("host")) {
        return res.status(403).json({ code: "BAD_ORIGIN", message: "请求来源不正确" });
      }
      return next();
    } catch {
      return res.status(403).json({ code: "BAD_ORIGIN", message: "请求来源不正确" });
    }
  });

  function authMiddleware(req, res, next) {
    const cookies = parseCookies(req.headers.cookie || "");
    const token = cookies[SESSION_COOKIE];
    const payload = token ? verifySessionToken(token, store.sessionSecret()) : null;
    if (!payload) {
      return res.status(401).json({ code: "UNAUTHENTICATED", message: "请先进入小屋" });
    }
    const member = store.getPublicInfo().members.find((item) => item.id === payload.sub);
    if (!member) {
      return res.status(401).json({ code: "UNAUTHENTICATED", message: "这个身份已经不存在了" });
    }
    req.member = member;
    return next();
  }

  function loginRateLimit(req, res, next) {
    const ip = clientIp(req);
    const now = Date.now();
    let entry = loginAttempts.get(ip);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + LOGIN_WINDOW_MS };
      loginAttempts.set(ip, entry);
    }
    entry.count += 1;
    if (entry.count > LOGIN_MAX_ATTEMPTS) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(retryAfter));
      return res.status(429).json({
        code: "TOO_MANY_ATTEMPTS",
        message: "试得太多次啦，十分钟后再来好吗？",
      });
    }
    return next();
  }

  const sseClients = new Set();

  function broadcast(event) {
    const message = `data: ${JSON.stringify(event)}\n\n`;
    for (const response of sseClients) {
      try {
        response.write(message);
      } catch {
        sseClients.delete(response);
      }
    }
  }

  function sendMutation(result, res, status = 200) {
    if (result?.event) broadcast(result.event);
    res.status(status).json(result.state);
  }

  app.get("/api/health", (req, res) => {
    res.json({ ok: true, app: "yuyuan", time: new Date().toISOString() });
  });

  app.get("/api/login-info", (req, res) => {
    res.json(store.getPublicInfo());
  });

  app.post("/api/login", loginRateLimit, asyncRoute(async (req, res) => {
    const member = store.login(req.body?.memberId, req.body?.code);
    const token = createSessionToken(member.id, store.sessionSecret());
    res.setHeader("Set-Cookie", sessionCookie(token, isSecureRequest(req)));
    res.json({ member });
  }));

  app.post("/api/logout", (req, res) => {
    res.setHeader("Set-Cookie", clearSessionCookie(isSecureRequest(req)));
    res.json({ ok: true });
  });

  app.use("/api", (req, res, next) => {
    if (req.path === "/login" || req.path === "/logout" || req.path === "/login-info" || req.path === "/health") {
      return next();
    }
    return authMiddleware(req, res, next);
  });

  app.get("/api/state", (req, res) => {
    res.json(store.buildState(req.member.id));
  });

  app.post("/api/tasks", asyncRoute(async (req, res) => {
    const result = await store.createTask(req.member.id, req.body || {});
    sendMutation(result, res, 201);
  }));

  app.patch("/api/tasks/:taskId", asyncRoute(async (req, res) => {
    const result = await store.updateTask(req.member.id, req.params.taskId, req.body || {});
    sendMutation(result, res);
  }));

  app.delete("/api/tasks/:taskId", asyncRoute(async (req, res) => {
    const result = await store.setTaskArchived(req.member.id, req.params.taskId, true);
    sendMutation(result, res);
  }));

  app.post("/api/tasks/:taskId/restore", asyncRoute(async (req, res) => {
    const result = await store.setTaskArchived(req.member.id, req.params.taskId, false);
    sendMutation(result, res);
  }));

  app.post("/api/tasks/:taskId/complete", asyncRoute(async (req, res) => {
    const result = await store.completeTask(req.member.id, req.params.taskId);
    sendMutation(result, res);
  }));

  app.delete("/api/completions/:completionId", asyncRoute(async (req, res) => {
    const result = await store.undoCompletion(req.member.id, req.params.completionId);
    sendMutation(result, res);
  }));

  app.post("/api/wallet/combine", asyncRoute(async (req, res) => {
    const result = await store.combineFragments(req.member.id);
    sendMutation(result, res);
  }));

  app.post("/api/wishes", asyncRoute(async (req, res) => {
    const result = await store.createWish(req.member.id, req.body?.content);
    sendMutation(result, res, 201);
  }));

  app.post("/api/wishes/:wishId/fulfill", asyncRoute(async (req, res) => {
    const result = await store.fulfillWish(
      req.member.id,
      req.params.wishId,
      req.body?.note || "",
    );
    sendMutation(result, res);
  }));

  app.post("/api/wishes/:wishId/withdraw", asyncRoute(async (req, res) => {
    const result = await store.withdrawWish(req.member.id, req.params.wishId);
    sendMutation(result, res);
  }));

  app.patch("/api/settings", asyncRoute(async (req, res) => {
    const result = await store.updateSettings(req.member.id, req.body || {});
    sendMutation(result, res);
  }));

  app.post("/api/settings/access-code", asyncRoute(async (req, res) => {
    const result = await store.changeAccessCode(
      req.member.id,
      req.body?.currentCode,
      req.body?.newCode,
    );
    sendMutation(result, res);
  }));

  app.get("/api/export", (req, res) => {
    const payload = store.exportData(req.member.id);
    const filename = `yuyuan-backup-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.send(JSON.stringify(payload, null, 2));
  });

  app.get("/api/events", authMiddleware, (req, res) => {
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();
    res.write("retry: 4000\n\n");
    res.write(`data: ${JSON.stringify({ type: "hello", version: store.buildState(req.member.id).version })}\n\n`);
    sseClients.add(res);
    const heartbeat = setInterval(() => {
      try {
        res.write(`: heart ${Date.now()}\n\n`);
      } catch {
        sseClients.delete(res);
      }
    }, 25000);
    req.on("close", () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  app.use("/api", (req, res) => {
    res.status(404).json({ code: "NOT_FOUND", message: "没有这个接口" });
  });

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ code: "BAD_JSON", message: "请求内容格式不正确" });
    }
    if (err instanceof AppError) {
      return res.status(err.status).json({ code: err.code, message: err.message });
    }
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ code: "TOO_LARGE", message: "内容太长啦" });
    }
    logger.error?.(err);
    return res.status(500).json({ code: "INTERNAL_ERROR", message: "小屋暂时有点忙，请稍后再试" });
  });

  const indexFile = path.join(staticDir, "index.html");
  if (fs.existsSync(indexFile)) {
    app.use(
      express.static(staticDir, {
        index: false,
        maxAge: "1h",
        setHeaders(res, filePath) {
          if (filePath.endsWith("sw.js") || filePath.endsWith("manifest.webmanifest")) {
            res.setHeader("Cache-Control", "no-cache");
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      }),
    );
    app.get("*", (req, res, next) => {
      if (req.method !== "GET") return next();
      res.setHeader("Cache-Control", "no-cache");
      return res.sendFile(indexFile);
    });
  } else {
    app.get("/", (req, res) => {
      res.status(503).type("text/plain").send("UI 还没有构建。请先运行 npm run build。");
    });
  }

  return app;
}
