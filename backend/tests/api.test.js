import assert from "node:assert/strict";
import { test } from "node:test";
import { connectDatabase } from "../src/database.js";
import { createApp } from "../src/app.js";

test("authenticated API, origin validation, revisions, duplicate tracking and reports", async () => {
  const db = await connectDatabase({ dbPath: ":memory:" });
  const app = createApp({
    db,
    ownerPassword: "synthetic-test-password",
    sessionSecret: "synthetic-secret-for-test-only-123456",
    frontendOrigins: "http://localhost:5173",
    mcpApiKey: "synthetic-mcp-key-for-testing-only",
  });
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const base = "http://127.0.0.1:" + server.address().port;
    const request = (
      path,
      method = "GET",
      body,
      token,
      origin = "http://localhost:5173",
    ) =>
      fetch(base + path, {
        method,
        headers: {
          Origin: origin,
          "Content-Type": "application/json",
          "X-Huntboard": "1",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    assert.equal((await request("/api/health")).status, 200);
    assert.equal((await request("/api/board")).status, 401);
    assert.equal(
      (await request("/api/health", "GET", null, null, "https://evil.invalid"))
        .status,
      403,
    );
    assert.equal(
      (await request("/api/board", "GET", null, "invalid")).status,
      401,
    );
    assert.equal(
      (await request("/api/login", "POST", { password: "wrong" })).status,
      401,
    );
    const { token } = await (
      await request("/api/login", "POST", {
        password: "synthetic-test-password",
      })
    ).json();
    assert.ok(token);
    const api = async (body) =>
      (await request("/api/board", body ? "POST" : "GET", body, token)).json();
    const rpc = async (name, args) => {
      const payload = await (
        await request(
          "/mcp",
          "POST",
          {
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name, arguments: args },
          },
          "synthetic-mcp-key-for-testing-only",
        )
      ).json();
      return JSON.parse(payload.result.content[0].text);
    };
    assert.equal(
      (await request("/mcp", "POST", { method: "tools/list" })).status,
      401,
    );
    const initial = await api();
    assert.equal(initial.jobs.length, 0);
    const profile = await api({
      action: "profile",
      p: { ...initial.p, name: "Example User" },
      revision: 0,
    });
    assert.equal(profile.p.name, "Example User");
    const day = "2025-01-01";
    const entry = {
      company: "Example",
      role: "SDE",
      loc: "Noida",
      sub: "Pending confirmation",
      sent: day,
      url: "https://example.org/jobs/1?utm_source=listing",
      notes: "awaiting receipt",
    };
    const log = async (jobs) => rpc("huntboard_log", { jobs });
    const status = () => rpc("huntboard_status", { date: day });
    const first = (await log([entry])).results[0].job;
    assert.equal((await status()).confirmedOnDay, 0);
    assert.match(
      (
        await log([
          { ...entry, url: "https://example.org/jobs/1", role: "Engineer" },
        ])
      ).results[0].reason,
      /duplicate/,
    );
    const updated = (
      await log([
        {
          id: first.id,
          revision: first.revision,
          sub: "Confirmed",
          sent: day,
          notes: "Receipt verified",
        },
      ])
    ).results[0].job;
    assert.equal((await status()).confirmedOnDay, 1);
    assert.equal(updated.stage, "Applied");
    assert.ok((await api({ action: "save", job: first })).error);
    const interview = await api({
      action: "save",
      job: { ...updated, stage: "Interview" },
    });
    assert.equal(interview.jobs[0].stage, "Interview");
    assert.equal(
      (
        await api({
          action: "delete",
          id: first.id,
          revision: interview.jobs[0].revision,
        })
      ).jobs.length,
      0,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await db.close();
  }
});
