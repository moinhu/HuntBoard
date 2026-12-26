import { connectDatabase } from "./database.js";
import { createApp } from "./app.js";

if (
  process.env.NODE_ENV === "production" &&
  !process.env.DATABASE_URL &&
  !process.env.DB_PATH
) {
  throw new Error(
    "Production requires DATABASE_URL or DB_PATH on a persistent disk",
  );
}
const db = await connectDatabase({
  databaseUrl: process.env.DATABASE_URL,
  dbPath: process.env.DB_PATH,
});
const app = createApp({
  db,
  ownerPassword: process.env.OWNER_PASSWORD,
  sessionSecret: process.env.SESSION_SECRET,
  frontendOrigins: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  mcpApiKey: process.env.MCP_API_KEY,
});
const server = app.listen(Number(process.env.PORT || 8080), "0.0.0.0", () =>
  console.log("HuntBoard API listening"),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () =>
    server.close(async () => {
      await db.close();
      process.exit(0);
    }),
  );
