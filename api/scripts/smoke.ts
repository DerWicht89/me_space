import { createApp } from "../src/server.js";

async function main() {
  const { app } = createApp();
  const server = app.listen(4123);
  await new Promise((r) => setTimeout(r, 300));
  const h = await fetch("http://127.0.0.1:4123/api/health").then((r) => r.json());
  console.log("health:", h.status);
  const act = await fetch("http://127.0.0.1:4123/api/activities?category=meditation").then((r) => r.json());
  console.log("meditation:", act.activities.map((a: { title: string; venue_name: string }) => `${a.title} @ ${a.venue_name}`));
  const login = await fetch("http://127.0.0.1:4123/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "demo@conscious.app", password: "conscious123" }),
  }).then((r) => r.json());
  console.log("login ok:", Boolean(login.token), "| user:", login.user?.name);
  server.close();
}

main();
