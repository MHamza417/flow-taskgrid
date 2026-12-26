import assert from "node:assert/strict";
import { io } from "socket.io-client";
import { once } from "node:events";
const origin = "http://localhost:" + (process.env.PORT || 3000);
function session() {
  let cookie = "";
  return async (action, b = {}, expected = 200) => {
    const r = await fetch(origin + "/api", {
      method: "POST",
      headers: { origin, cookie, "content-type": "application/json" },
      body: JSON.stringify({ action, ...b }),
    });
    cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
    assert.equal(r.status, expected, action);
    return action === "cookie" ? cookie : { ...(await r.json()), cookie };
  };
}
const a = session(),
  b = session(),
  c = session();
await a("load");
await b("load");
await c("load");
const { pid, tasks, cookie } = await a("load");
const key = tasks[0].id;
await b("load", { pid }, 403);
const { code } = await a("invite", { pid, role: "Viewer" });
await b("join", { key: code });
await c("join", { key: code }, 403);
const viewer = await b("load", { pid });
assert.equal(viewer.log.length, 0);
await b("delete", { pid, key }, 403);
const s = io(origin, {
  transports: ["websocket"],
  extraHeaders: { origin, cookie: viewer.cookie },
});
await once(s, "connect");
s.emit("watch", pid);
await new Promise((r) => setTimeout(r, 150));
const refresh = once(s, "refresh", { signal: AbortSignal.timeout(3000) });
await a("comment", { pid, key, body: "Test message" });
await refresh;
const disconnected = once(s, "disconnect", {
  signal: AbortSignal.timeout(3000),
});
await a("revoke", {
  pid,
  key: viewer.members.find((m) => m.role === "Viewer").uid,
});
await disconnected;
await b("load", { pid }, 403);
if (process.env.TEST_BLOCK) {
  const r = await fetch(origin + "/files/" + pid + "/" + key, {
    method: "POST",
    headers: { origin, cookie, "content-type": "application/octet-stream" },
    body: "test",
  });
  assert.equal(r.status, 422);
}
console.log(
  "Access, invite reuse, viewer permissions, live update and revocation checks passed.",
);
