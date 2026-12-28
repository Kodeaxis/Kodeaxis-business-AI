import { Hono } from "hono";
import { cors } from "hono/cors";

type Bindings = { SUPABASE_URL: string; SUPABASE_ANON_KEY: string };
const app = new Hono<{ Bindings: Bindings }>();
app.use("*", cors());
app.get("/health", (c) => c.json({ ok: true, service: "aitech-api", region: "ap-southeast-1" }));
app.get("/api/me", async (c) => {
  const auth = c.req.header("Authorization");
  if (!auth) return c.json({ error: "unauthorized" }, 401);
  return c.json({ ok: true });
});
export default app;
