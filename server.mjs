import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { Server } from "socket.io";
import { DatabaseSync } from "node:sqlite";
import { randomUUID as id, scryptSync, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
const app = express(),
  server = createServer(app),
  db = new DatabaseSync("flow.db");
db.exec("CREATE TABLE IF NOT EXISTS state (k INTEGER PRIMARY KEY, data TEXT)");
const state = JSON.parse(
  db.prepare("select data from state").get()?.data ||
    '{"users":{},"sessions":{},"projects":{},"links":{}}',
);
const { users, sessions, projects, links } = state;
const save = () =>
  db.prepare("replace into state values(1,?)").run(JSON.stringify(state));
const origin = (r) => {
  try {
    return new URL(r.headers.origin).host === r.headers.host;
  } catch {
    return false;
  }
};
const io = new Server(server, {
  allowRequest: (r, cb) => cb(null, origin(r)),
  maxHttpBufferSize: 1024,
});
const token = (r) =>
  r.headers.cookie?.match(/(?:^|; *)flow=([a-f0-9-]{36})/)?.[1];
const auth = (r) => {
  let s = sessions[token(r)];
  return s?.expires > Date.now() ? s.uid : null;
};
const member = (pid, uid) =>
  Object.hasOwn(projects, pid) && projects[pid].members?.[uid];
io.use((s, next) => (auth(s.request) ? next() : next(Error("Sign in"))));
io.on("connection", (s) => {
  let count = 0,
    start = Date.now();
  s.on("watch", (pid) => {
    if (Date.now() - start > 10000) {
      count = 0;
      start = Date.now();
    }
    if (++count > 50) return s.disconnect();
    s.data.pid =
      typeof pid === "string" && member(pid, auth(s.request)) ? pid : null;
  });
});
function update(pid) {
  save();
  for (let s of io.sockets.sockets.values())
    if (s.data.pid === pid) {
      if (member(pid, auth(s.request))) s.emit("refresh");
      else s.disconnect();
    }
}
const day = (n) =>
  new Date(Date.now() + 86400000 * n).toISOString().slice(0, 10);
function project(uid, name, demo = false) {
  const pid = id(),
    p = (projects[pid] = {
      pid,
      name,
      members: { [uid]: "Admin" },
      tasks: [],
      log: [],
    });
  if (demo) {
    const titles = [
      "Map user journeys",
      "Homepage wireframes",
      "Review existing content",
      "Define success metrics",
      "Visual identity exploration",
      "Build component library",
      "Write homepage copy",
      "Mobile navigation",
      "Accessibility audit",
      "Design system review",
      "Project kickoff",
      "Competitor research",
      "Site architecture",
    ];
    p.tasks = titles.map((title, i) => ({
      title,
      id: id(),
      status: i < 4 ? 0 : i < 7 ? 1 : i < 10 ? 2 : 3,
      tag: [
        "Research",
        "Design",
        "Content",
        "Strategy",
        "Design",
        "Development",
        "Content",
        "Design",
        "Development",
        "Design",
        "Strategy",
        "Research",
        "Design",
      ][i],
      priority: [2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 1][i],
      owner: [
        "Ava Chen",
        users[uid].name,
        "Mia Ali",
        "Leo West",
        "Noah Lee",
        "Ava Chen",
        users[uid].name,
        "Mia Ali",
        "Leo West",
        "Ava Chen",
        users[uid].name,
        "Mia Ali",
        "Noah Lee",
      ][i],
      due: day(i >= 10 ? -1 : i + 2),
      cover: i === 4 ? 1 : i === 11 ? 2 : 0,
      description:
        [
          "Document the main paths from the landing page to signup.",
          "Create desktop and mobile layouts for the new homepage.",
          "Identify pages to rewrite or archive.",
          "",
          "Explore color, typography and graphic directions.",
        ][i] || "",
      comments:
        i % 3 === 0
          ? []
          : [
              {
                name: "Ava Chen",
                body: "Let’s review this at our next check-in.",
              },
            ],
    }));
  }
  log(p, uid, "Created project");
  return pid;
}
function log(p, u, msg) {
  p.log.unshift({ time: Date.now(), name: users[u].name, msg });
}
app.use(
  helmet({
    strictTransportSecurity: false,
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  }),
  express.static("public"),
  express.json({ limit: "32kb" }),
);
const clean = (v, n = 100) =>
  typeof v === "string" ? v.trim().slice(0, n) : "";
app.post("/api", rateLimit({ windowMs: 60000, limit: 200 }), (r, res) => {
  const fail = (msg = "Access denied") => res.status(403).json({ error: msg });
  if (!origin(r) || !r.is("json") || !r.body) return fail();
  const { action: a, pid, key, password, email, role } = r.body;
  let u = auth(r),
    user = users[u];
  function login(uid) {
    const t = id();
    sessions[t] = {
      uid,
      expires: Date.now() + 86400000 * 7,
      device: clean(r.headers["user-agent"], 180),
    };
    res.cookie("flow", t, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.SECURE === "1",
      maxAge: 604800000,
    });
    save();
    res.json({});
  }
  if (a === "login" || a === "register") {
    if (
      typeof password !== "string" ||
      password.length < 10 ||
      !/^\S+@\S+\.\S+$/.test(clean(email))
    )
      return fail("Enter an email and at least 10 password characters");
    const addr = clean(email).toLowerCase(),
      found = Object.keys(users).find((k) => users[k].email === addr);
    if (a === "login") {
      if (
        !found ||
        !timingSafeEqual(
          scryptSync(password, found, 64),
          Buffer.from(users[found].hash, "hex"),
        )
      )
        return fail("Invalid credentials");
      return login(found);
    }
    if (found || !u || user.email) return fail("Registration unavailable");
    user.email = addr;
    user.hash = scryptSync(password, u, 64).toString("hex");
    user.name = clean(r.body.name, 40) || user.name;
    delete sessions[token(r)];
    return login(u);
  }
  if (!u && a === "load") {
    u = id();
    users[u] = { name: "Hamza Shabbir" };
    project(u, "Website Redesign", true);
    project(u, "Mobile App");
    project(u, "Brand Identity");
    return login(u);
  }
  if (!u) return fail();
  if (a === "logout") {
    delete sessions[token(r)];
    save();
    return res.json({});
  }
  if (a === "create" && clean(r.body.name)) {
    const next = project(u, clean(r.body.name));
    save();
    return res.json({ next });
  }
  if (a === "join") {
    const l = typeof key === "string" && links[key];
    if (!l || !(l.until > Date.now()) || member(l.pid, u))
      return fail("Invite expired, used or already joined");
    projects[l.pid].members[u] = l.role;
    delete links[key];
    log(projects[l.pid], u, "Joined project");
    update(l.pid);
    return res.json({ next: l.pid });
  }
  const list = Object.values(projects)
    .filter((p) => p.members[u])
    .map(({ name, pid }) => ({ name, pid }));
  const p = projects[pid || list[0]?.pid],
    level = p?.members?.[u],
    admin = level === "Admin";
  if (!level) return fail();
  if (a === "load")
    return res.json({
      list,
      name: user.name,
      email: user.email,
      level,
      pid: p.pid,
      nameProject: p.name,
      tasks: p.tasks,
      members: Object.keys(p.members).map((k) => ({
        uid: k,
        name: users[k].name,
        role: p.members[k],
      })),
      log: admin ? p.log : [],
      devices: admin
        ? Object.entries(sessions)
            .filter(([, s]) => s.uid === u && s.expires > Date.now())
            .map(([t, s]) => ({ ...s, current: t === token(r) }))
        : [],
    });
  if (admin && a === "invite" && ["Viewer", "Editor"].includes(role)) {
    const code = id();
    links[code] = { pid, role, until: Date.now() + 86400000 };
    log(p, u, "Created " + role + " invite");
    update(pid);
    return res.json({ code });
  }
  if (
    admin &&
    a === "revoke" &&
    typeof key === "string" &&
    p.members[key] &&
    key !== u
  ) {
    delete p.members[key];
    log(p, u, "Removed " + users[key].name);
  } else if (admin && a === "end") {
    for (const [t, s] of Object.entries(sessions))
      if (s.uid === u && t !== token(r)) delete sessions[t];
    log(p, u, "Ended other sessions");
  } else if (level !== "Viewer") {
    const t = p.tasks.find((x) => x.id === key),
      b = r.body;
    if (a === "comment" && t && clean(b.body))
      t.comments.push({ name: user.name, body: clean(b.body, 2000) });
    else if (a === "delete" && t) p.tasks.splice(p.tasks.indexOf(t), 1);
    else if (
      a === "save" &&
      (!key || t) &&
      clean(b.title) &&
      [0, 1, 2, 3].includes(b.status) &&
      [0, 1, 2].includes(b.priority) &&
      (!b.due || /^\d{4}-\d\d-\d\d$/.test(b.due))
    ) {
      const task = t || { id: id(), comments: [] };
      Object.assign(task, {
        title: clean(b.title),
        description: clean(b.description, 4000),
        owner: clean(b.owner),
        tag: clean(b.tag, 25),
        status: b.status,
        priority: b.priority,
        due: clean(b.due),
      });
      if (!t) p.tasks.unshift(task);
    } else return fail("Invalid task");
    log(
      p,
      u,
      (a === "comment"
        ? "Commented on "
        : a === "delete"
          ? "Deleted "
          : t
            ? "Updated "
            : "Created ") + (t?.title || clean(b.title)),
    );
  } else return fail();
  update(pid);
  res.json({});
});
server.listen(process.env.PORT || 3000, "0.0.0.0");
import { scan, store, retrieve } from "./files.mjs";
app.post(
  "/files/:pid/:task",
  rateLimit({ windowMs: 60000, limit: 10 }),
  express.raw({ limit: "5mb", type: "application/octet-stream" }),
  async (r, res) => {
    const { pid, task } = r.params,
      u = auth(r),
      p = projects[pid],
      t = p?.tasks?.find((x) => x.id === task);
    const allowed = () =>
      u &&
      u === auth(r) &&
      ["Admin", "Editor"].includes(member(pid, u)) &&
      t &&
      p.tasks.includes(t);
    if (!origin(r) || !allowed() || !Buffer.isBuffer(r.body))
      return res.sendStatus(403);
    try {
      await scan(r.body);
      if (!allowed()) return res.sendStatus(403);
      const name = clean(r.query.name) || "Attachment";
      (t.files ??= []).push({ id: store(r.body), name });
      log(p, u, "Attached file to " + t.title);
      update(pid);
      res.sendStatus(201);
    } catch {
      log(p, u, "Upload blocked for " + t.title);
      update(pid);
      res.sendStatus(422);
    }
  },
);
app.get("/files/:pid/:task/:file", (r, res) => {
  const { pid, task, file } = r.params;
  if (
    !member(pid, auth(r)) ||
    !projects[pid].tasks
      .find((t) => t.id === task)
      ?.files?.some((f) => f.id === file)
  )
    return res.sendStatus(403);
  res
    .set("Cache-Control", "no-store")
    .attachment("download")
    .send(retrieve(file));
});
