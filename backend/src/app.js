import express from "express";
import { createAuth, same } from "./auth.js";
import { state, update, call, tools, safeError } from "./board.js";

export const defaultProfile = {
  name: "Job seeker",
  email: "",
  role: "Software Engineer",
  salary: "10",
  notice: "30",
  target: "20",
  locations: "Noida, Gurugram, Delhi NCR",
  other: "",
  resume: "",
  education: "",
  experience: "",
  skills: "",
  projects: "",
};
const bearer = (req) =>
  /^Bearer (.+)$/i.exec(req.get("Authorization") || "")?.[1];

export function createApp({
  db,
  ownerPassword,
  sessionSecret,
  frontendOrigins,
  mcpApiKey,
  defaults = defaultProfile,
}) {
  const auth = createAuth(sessionSecret, ownerPassword);
  if (mcpApiKey && mcpApiKey.length < 32)
    throw new Error("MCP_API_KEY must be at least 32 characters");
  const origins = new Set(
    frontendOrigins
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const origin = req.get("Origin");
    res.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    if (origin) {
      if (!origins.has(origin))
        return res.status(403).json({ error: "Origin not allowed" });
      res.set({
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers":
          "Content-Type, Authorization, X-Huntboard",
        Vary: "Origin",
      });
    }
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });
  app.use(express.json({ limit: "128kb" }));
  app.get("/api/health", (_, res) => res.json({ status: "ok" }));
  app.post("/api/login", (req, res) => {
    const { status, ...result } = auth.login(req.body?.password);
    res.status(status).json(result);
  });
  app.use("/api/board", (req, res, next) => {
    if (!auth.valid(bearer(req)))
      return res.status(401).json({ error: "Sign in to continue" });
    next();
  });
  app.get("/api/board", async (_, res) => res.json(await state(db, defaults)));
  // Serialize writes within this service, with revision checks in the database.
  let pending = Promise.resolve();
  function serial(fn) {
    const task = pending.then(fn);
    pending = task.catch(() => {});
    return task;
  }
  app.post("/api/board", async (req, res) => {
    if (!req.is("application/json") || req.get("X-Huntboard") !== "1")
      return res.status(403).json({ error: "Invalid request" });
    try {
      const result = await serial(async () => {
        await update(db, req.body, defaults);
        return state(db, defaults);
      });
      res.json(result);
    } catch (error) {
      res.status(409).json({ error: safeError(error) });
    }
  });
  // Optional MCP endpoint: a separate server-to-server key, never a browser environment variable.
  app.post("/mcp", async (req, res) => {
    const token = bearer(req);
    if (!auth.valid(token) && !(mcpApiKey && same(token, mcpApiKey)))
      return res.status(401).json({ error: "Authentication required" });
    const { method, params, id } = req.body || {};
    const base = { jsonrpc: "2.0", id: id ?? null };
    if (method === "initialize")
      return res.json({
        ...base,
        result: {
          protocolVersion: "2025-06-18",
          serverInfo: { name: "HuntBoard", version: "2.0.0" },
          capabilities: { tools: {} },
        },
      });
    if (method === "notifications/initialized") return res.sendStatus(202);
    if (method === "ping") return res.json({ ...base, result: {} });
    if (method === "tools/list")
      return res.json({ ...base, result: { tools } });
    if (method !== "tools/call")
      return res.json({
        ...base,
        error: { code: -32601, message: "Unknown method" },
      });
    try {
      const result = await serial(() =>
        call(db, params?.name, params?.arguments || {}),
      );
      return res.json({
        ...base,
        result: {
          content: [{ type: "text", text: JSON.stringify(result) }],
          isError: result.results?.every((r) => !r.saved) || false,
        },
      });
    } catch (error) {
      return res.json({
        ...base,
        result: {
          isError: true,
          content: [{ type: "text", text: safeError(error) }],
        },
      });
    }
  });
  app.use((_, res) => res.status(404).json({ error: "Not found" }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    res
      .status(error.status === 400 || error.status === 413 ? error.status : 500)
      .json({ error: "Request could not be processed" });
  });
  return app;
}
