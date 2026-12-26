// Browser-only demo backend: data is saved in this browser's localStorage.
(() => {
  const KEY = "flow-demo-v1";
  const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  const day = (n) => new Date(Date.now() + 86400000 * n).toISOString().slice(0, 10);
  const task = (title, status, priority, tag, owner, due, cover = 0, description = "") =>
    ({ id: uid(), title, status, priority, tag, owner, due: day(due), cover, description, comments: [] });
  const seed = () => ({
    projects: [
      { pid: uid(), name: "Website Redesign", log: [], tasks: [
        task("Map user journeys", 0, 2, "Research", "Ava Chen", 2, 0, "Document the main paths from the landing page to signup."),
        task("Homepage wireframes", 0, 1, "Design", "M. Hamza", 3, 0, "Create desktop and mobile layouts for the new homepage."),
        task("Define success metrics", 0, 1, "Strategy", "Leo West", 5),
        task("Visual identity exploration", 1, 2, "Design", "Noah Lee", 6, 1, "Explore color, typography and graphic directions."),
        task("Build component library", 1, 1, "Development", "Ava Chen", 7),
        task("Accessibility audit", 2, 2, "Development", "Leo West", 10),
        task("Project kickoff", 3, 1, "Strategy", "M. Hamza", -1),
        task("Competitor research", 3, 0, "Research", "Mia Ali", -1, 2),
      ] },
      { pid: uid(), name: "Mobile App", log: [], tasks: [] },
      { pid: uid(), name: "Brand Identity", log: [], tasks: [] },
    ],
  });
  let state;
  try { state = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!state?.projects) state = seed();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
  const reply = (data, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

  function api(b) {
    const me = "M. Hamza";
    if (b.action === "create") {
      const p = { pid: uid(), name: String(b.name).trim().slice(0, 100), log: [], tasks: [] };
      state.projects.push(p); save();
      return reply({ next: p.pid });
    }
    const p = state.projects.find((x) => x.pid === b.pid) || state.projects[0];
    if (b.action === "load")
      return reply({
        list: state.projects.map(({ name, pid }) => ({ name, pid })),
        name: me, level: "Admin", pid: p.pid, nameProject: p.name, tasks: p.tasks,
        members: [{ uid: "me", name: me, role: "Admin" }], log: p.log, devices: [],
      });
    const t = p.tasks.find((x) => x.id === b.key);
    let msg;
    if (b.action === "comment" && t) {
      t.comments.push({ name: me, body: String(b.body).slice(0, 2000) });
      msg = "Commented on " + t.title;
    } else if (b.action === "delete" && t) {
      p.tasks.splice(p.tasks.indexOf(t), 1);
      msg = "Deleted " + t.title;
    } else if (b.action === "save" && String(b.title).trim()) {
      const next = t || { id: uid(), comments: [] };
      for (const k of ["title", "description", "owner", "tag", "status", "priority", "due"]) next[k] = b[k];
      if (!t) p.tasks.unshift(next);
      msg = (t ? "Updated " : "Created ") + next.title;
    } else if (b.action === "end") return reply({});
    else return reply({ error: "This feature is not available in the demo." });
    p.log.unshift({ time: Date.now(), name: me, msg });
    save();
    return reply({});
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, options) => {
    if (url === "/api") return api(JSON.parse(options.body));
    if (String(url).startsWith("/files/")) return reply({ error: "Attachments are disabled in the demo." }, 503);
    return realFetch(url, options);
  };
  // There is no live-update server in the demo, so keep Socket.IO idle.
  const RealSocket = window.WebSocket;
  window.WebSocket = function (url, protocols) {
    if (String(url).includes("/socket.io/")) return { readyState: 0, send() {}, close() {} };
    return new RealSocket(url, protocols);
  };
})();
