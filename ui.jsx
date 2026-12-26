import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { io } from "socket.io-client";
import {
  PanelsTopLeft,
  PanelLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Search,
  SlidersHorizontal,
  CalendarDays,
  MessageSquare,
  MoreHorizontal,
  ShieldCheck,
  ChartNoAxesColumn,
  Columns3,
  ChartGantt,
  CheckCircle2,
  CircleDashed,
  CircleDot,
  Clock3,
  UserPlus,
  Users,
  Layers,
  SquareCheckBig,
  X,
  ArrowUp,
  ArrowDown,
  Equal,
  House,
  LogOut,
  Folder,
  Activity,
  LockKeyhole,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
const socket = io({ autoConnect: false, transports: ["websocket"] });
const names = ["To do", "In progress", "In review", "Done"],
  icons = [CircleDashed, Clock3, CircleDot, CheckCircle2],
  colors = ["#848892", "#e99522", "#9064eb", "#20a676"],
  tags = ["Design", "Development", "Research", "Content", "Strategy"],
  priorities = ["Low", "Medium", "High"];
const people = ["Ava Chen", "Noah Lee", "Mia Ali", "Leo West"],
  photos = [
    "1494790108377-be9c29b29330",
    "1500648767791-00dcc994a43e",
    "1534528741775-53994a69daeb",
    "1506794778202-cad84cf45f1d",
  ];
function face(n) {
  return people.includes(n) ? (
    <img
      title={n}
      className="avatar"
      src={"/" + photos[people.indexOf(n)] + ".jpg"}
    />
  ) : (
    <span title={n} className="avatar">
      {n
        ?.split(" ")
        .map((x) => x[0])
        .join("")
        .slice(0, 2) || "–"}
    </span>
  );
}
function art(c) {
  return c ? (
    <svg
      className="art"
      viewBox="0 0 300 130"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="300" height="130" fill={c === 1 ? "#c6b8ff" : "#ffd9ae"} />
      {c === 1 ? (
        <g transform="translate(150 65) rotate(-24)">
          {Array.from({ length: 35 }, (_, i) => (
            <ellipse
              key={i}
              cx={(i - 17) * 3.7}
              rx="43"
              ry="64"
              transform={
                "rotate(" + (i * 4 - 68) + " " + (i - 17) * 3.7 + " 0)"
              }
              fill="none"
              stroke="#402292"
              strokeWidth="1.8"
            />
          ))}
        </g>
      ) : (
        <>
          <circle cx="201" cy="53" r="34" fill="#ff653a" />
          {["#ffa164", "#fc733e", "#ca4326", "#792e27"].map((fill, i) => (
            <path
              key={i}
              fill={fill}
              transform={"translate(0 " + i * 18 + ")"}
              d={
                i % 2
                  ? "M0 44 Q65 10 137 64 T300 32 V140 H0Z"
                  : "M0 65 Q64 90 152 54 T300 55 V140 H0Z"
              }
            />
          ))}
        </>
      )}
    </svg>
  ) : null;
}
function App() {
  const [d, D] = state(),
    [pid, P] = state(""),
    [view, V] = state("Board"),
    [modal, M] = state(""),
    [task, T] = state({}),
    [q, Q] = state(""),
    [filter, F] = state(""),
    [mine, Y] = state(false),
    [collapsed, C] = state(innerWidth < 850),
    [link, L] = state(""),
    [error, E] = state("");
  async function api(action, b = {}) {
    const r = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...b, pid, action }),
    });
    const data = await r.json().catch(() => ({ error: "Try again later" }));
    if (data.error) {
      E(data.error);
      throw Error(data.error);
    }
    return data;
  }
  async function load() {
    let data = await api("load");
    if (!data.list) data = await api("load");
    D(data);
    P(data.pid);
    if (!socket.connected) socket.connect();
    socket.emit("watch", data.pid);
  }
  useEffect(() => {
    load().catch(() => {
      if (pid) location.reload();
    });
    const reconnect = () => {
      if (pid) socket.emit("watch", pid);
    };
    socket.on("connect", reconnect);
    socket.on("refresh", load);
    socket.on("disconnect", (reason) => {
      if (reason === "io server disconnect") location.reload();
    });
    return () => {
      socket.off("connect");
      socket.off("refresh");
      socket.off("disconnect");
    };
  }, [pid]);
  useEffect(() => {
    if (location.hash.startsWith("#join=")) M("Join project");
    const esc = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  function close() {
    M("");
    E("");
    L("");
    history.replaceState(null, "", "/");
  }
  async function act(a, b) {
    let r = await api(a, b);
    close();
    if (r.next) go(r.next);
    else await load();
  }
  function go(k) {
    P(k);
    V("Board");
    Y(false);
    Q("");
    F("");
    if (innerWidth < 850) C(true);
  }
  if (!d) return <p>{error || "Loading workspace…"}</p>;
  const admin = d.level === "Admin",
    edit = d.level !== "Viewer",
    owners = [
      ...new Set(
        [
          ...d.members.map((x) => x.name),
          ...people,
          ...d.tasks.map((x) => x.owner),
        ].filter(Boolean),
      ),
    ];
  const tasks = d.tasks.filter(
    (t) =>
      (!mine || t.owner === d.name) &&
      (!filter || t.tag === filter) &&
      (t.title + " " + t.owner + " " + t.tag)
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  function open(t) {
    T(t);
    M(t.id ? "Task details" : "New task");
  }
  function add(status = 0) {
    open({
      title: "",
      description: "",
      status,
      priority: 1,
      tag: filter || tags[0],
      owner: d.name,
      due: "",
    });
  }
  function card(t) {
    const I = [ArrowDown, Equal, ArrowUp][t.priority];
    return (
      <article
        key={t.id}
        draggable={edit}
        onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
        tabIndex="0"
        onKeyDown={(e) => e.key === "Enter" && open(t)}
        onClick={() => open(t)}
      >
        <div className="row">
          <small className={"tag t" + tags.indexOf(t.tag)}>{t.tag}</small>
          <span
            className={"priority p" + t.priority}
            title={priorities[t.priority] + " priority"}
          >
            <I size={16} />
          </span>
        </div>
        {art(t.cover)}
        <h3>{t.title}</h3>
        {t.description && <p>{t.description}</p>}
        <footer>
          {face(t.owner)}
          <span style={{ flex: 1 }} />
          {!!t.comments.length && (
            <>
              <MessageSquare />
              {t.comments.length}
            </>
          )}
          {t.due && (
            <>
              <CalendarDays />
              {new Date(t.due + "T12:00").toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}
            </>
          )}
        </footer>
      </article>
    );
  }
  const field = (k, label, options, number = false) => (
    <label>
      {label}
      <select
        disabled={!edit}
        value={task[k]}
        onChange={(e) =>
          T({ ...task, [k]: number ? +e.target.value : e.target.value })
        }
      >
        {options.map((x, i) => (
          <option key={i} value={number ? i : x}>
            {x || "Unassigned"}
          </option>
        ))}
      </select>
    </label>
  );
  const selected = d.tasks.find((x) => x.id === task.id);
  return (
    <div className={collapsed ? "app hide" : "app"}>
      <aside>
        <strong>
          <svg width="30" height="30" viewBox="0 0 32 32">
            <path
              fill="#fc603e"
              d="M2 9 16 1l14 8-14 8zM2 13l14 8 14-8v6l-14 8L2 19zM2 23l14 8v-3L2 20z"
            />
          </svg>
          Flow TaskGrid
        </strong>
        <section>WORKSPACE</section>
        <button onClick={() => M("Overview")}>
          <House />
          Overview
        </button>
        <button
          className={mine ? "active" : ""}
          onClick={() => {
            Y(true);
            V("Board");
            if (innerWidth < 850) C(true);
          }}
        >
          <SquareCheckBig />
          My tasks
        </button>
        <button onClick={() => M("Members")}>
          <Users />
          Members
        </button>
        {admin && (
          <button onClick={() => M("Security")}>
            <ShieldCheck />
            Security
          </button>
        )}
        <section>
          PROJECTS
          <button title="Create project" onClick={() => M("New project")}>
            <Plus />
          </button>
        </section>
        {d.list.map((p, i) => (
          <button
            className={pid === p.pid && !mine ? "active" : ""}
            key={p.pid}
            onClick={() => go(p.pid)}
          >
            <i style={{ background: ["coral", "#9674eb", "#39b595"][i % 3] }} />
            {p.name}
          </button>
        ))}
        <div className="profile">
          <button onClick={() => M(d.email ? "Account" : "Register")}>
            {face(d.name)}
            <div>
              {d.name}
              <sub>{d.level}</sub>
            </div>
            <ChevronDown />
          </button>
        </div>
      </aside>
      <main>
        <header>
          <button title="Toggle sidebar" onClick={() => C(!collapsed)}>
            <PanelLeft />
          </button>
          <b />
          Projects <ChevronRight />
          <em>{d.nameProject}</em>
          <span style={{ flex: 1 }} />
          <button
            className="secure"
            onClick={() => M(admin ? "Security" : "Members")}
          >
            <ShieldCheck /> {d.level}
          </button>
        </header>
        <div className="content">
          <div className="title">
            <div className="symbol">
              <Layers size={24} />
            </div>
            <h1>{mine ? "My tasks" : d.nameProject}</h1>
            <button className="faces" onClick={() => M("Members")}>
              {people.map((n) => (
                <React.Fragment key={n}>{face(n)}</React.Fragment>
              ))}
              {face(d.name)}
            </button>
            {admin && (
              <button className="outline" onClick={() => M("Invite member")}>
                <UserPlus />
                Invite
              </button>
            )}
          </div>
          <nav>
            {[Columns3, ChartGantt, ChartNoAxesColumn].map((Icon, i) => {
              let x = ["Board", "Timeline", "Reports"][i];
              return (
                <button
                  key={x}
                  className={view === x ? "chosen" : ""}
                  onClick={() => V(x)}
                >
                  <Icon />
                  {x}
                </button>
              );
            })}
          </nav>
          <div className="tools">
            <div className="search">
              <Search />
              <input
                placeholder="Search tasks..."
                value={q}
                onChange={(e) => Q(e.target.value)}
              />
            </div>
            <button className="outline" onClick={() => M("Filter tasks")}>
              <SlidersHorizontal />
              {filter || "Filter"}
            </button>
            {edit && (
              <button className="primary" onClick={() => add()}>
                <Plus />
                New task
              </button>
            )}
          </div>
          {view === "Board" ? (
            <div className="board">
              {names.map((n, i) => {
                const Icon = icons[i],
                  items = tasks.filter((t) => t.status === i);
                return (
                  <div
                    className="lane"
                    key={n}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      let t = tasks.find(
                        (x) => x.id === e.dataTransfer.getData("text/plain"),
                      );
                      if (t && edit)
                        act("save", { ...t, key: t.id, status: i });
                    }}
                  >
                    <div className="heading">
                      <Icon color={colors[i]} />
                      {n}
                      <small>{items.length}</small>
                      {edit && (
                        <button title={"Add to " + n} onClick={() => add(i)}>
                          <Plus />
                        </button>
                      )}
                    </div>
                    {items.map(card)}
                    {edit && (
                      <button className="add" onClick={() => add(i)}>
                        <Plus />
                        Add task
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : view === "Timeline" ? (
            tasks
              .sort((a, b) => (a.due || "z").localeCompare(b.due || "z"))
              .map((t) => (
                <button className="line" key={t.id} onClick={() => open(t)}>
                  <CalendarDays />
                  {t.due || "No date"}
                  <strong>{t.title}</strong>
                  <span style={{ color: colors[t.status] }}>
                    {names[t.status]}
                  </span>
                  {face(t.owner)}
                </button>
              ))
          ) : (
            <>
              <h2>
                {tasks.filter((t) => t.status === 3).length} of {tasks.length}{" "}
                tasks complete
              </h2>
              {names.map((n, i) => {
                let count = tasks.filter((t) => t.status === i).length;
                return (
                  <div key={n} className="line">
                    {n} · {count}
                    <progress
                      style={{ accentColor: colors[i] }}
                      max={tasks.length || 1}
                      value={count}
                    />
                  </div>
                );
              })}
            </>
          )}
          {!tasks.length && <p>No matching tasks</p>}
        </div>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => e.target === e.currentTarget && close()}
        >
          <div className="dialog">
            <div className="row">
              <h2>{modal}</h2>
              <button onClick={close}>
                <X />
              </button>
            </div>
            {["Task details", "New task"].includes(modal) && (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    act("save", { ...task, key: task.id });
                  }}
                >
                  <label>
                    Task title
                    <input
                      disabled={!edit}
                      required
                      maxLength={100}
                      value={task.title}
                      onChange={(e) => T({ ...task, title: e.target.value })}
                    />
                  </label>
                  <label>
                    Description
                    <textarea
                      disabled={!edit}
                      value={task.description}
                      onChange={(e) =>
                        T({ ...task, description: e.target.value })
                      }
                    />
                  </label>
                  <div className="grid">
                    {field("status", "Status", names, true)}
                    {field("priority", "Priority", priorities, true)}
                    {field("owner", "Assignee", ["", ...owners])}
                    {field("tag", "Category", tags)}
                    <label>
                      Due date
                      <input
                        disabled={!edit}
                        type="date"
                        value={task.due}
                        onChange={(e) => T({ ...task, due: e.target.value })}
                      />
                    </label>
                  </div>
                  {edit && (
                    <div className="row">
                      <button className="primary">Save task</button>
                      {task.id && (
                        <button
                          type="button"
                          onClick={() =>
                            confirm("Delete task?") &&
                            act("delete", { key: task.id })
                          }
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </form>
                {selected && (
                  <>
                    <h3>Attachments</h3>
                    {selected.files?.map((f) => (
                      <p key={f.id}>
                        <a
                          href={"/files/" + pid + "/" + task.id + "/" + f.id}
                          download={f.name}
                        >
                          {f.name}
                        </a>
                      </p>
                    ))}
                    {edit && (
                      <input
                        type="file"
                        onChange={async (e) => {
                          const file = e.target.files[0];
                          if (!file) return;
                          if (file.size > 5242880) return E("5 MB maximum");
                          const r = await fetch(
                            "/files/" +
                              pid +
                              "/" +
                              task.id +
                              "?name=" +
                              encodeURIComponent(file.name),
                            {
                              method: "POST",
                              headers: {
                                "Content-Type": "application/octet-stream",
                              },
                              body: file,
                            },
                          );
                          if (!r.ok)
                            return E(
                              "Upload blocked. File rejected or scanner or encryption unavailable.",
                            );
                          E("");
                          load();
                        }}
                      />
                    )}
                    <h3>Comments</h3>
                    {selected.comments.map((c, i) => (
                      <p key={i}>
                        <b>{c.name}</b> {c.body}
                      </p>
                    ))}
                    {edit && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          let input = e.target.body;
                          await api("comment", {
                            key: task.id,
                            body: input.value,
                          });
                          input.value = "";
                          load();
                        }}
                      >
                        <input
                          name="body"
                          required
                          placeholder="Write a comment"
                        />
                        <button className="outline">Post comment</button>
                      </form>
                    )}
                  </>
                )}
              </>
            )}
            {modal === "Overview" &&
              d.list.map((p) => (
                <button
                  key={p.pid}
                  className="line"
                  onClick={() => {
                    close();
                    go(p.pid);
                  }}
                >
                  <Folder />
                  {p.name}
                  <ChevronRight />
                </button>
              ))}
            {modal === "Filter tasks" &&
              ["", ...tags].map((x) => (
                <button
                  className="line"
                  key={x}
                  onClick={() => {
                    F(x);
                    close();
                  }}
                >
                  {x || "All categories"}
                  {x === filter && <CheckCircle2 />}
                </button>
              ))}
            {modal === "New project" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  act("create", {
                    name: e.target.elements.namedItem("project").value,
                  });
                }}
              >
                <input required name="project" placeholder="Project name" />
                <button className="primary">Create project</button>
              </form>
            )}
            {modal === "Invite member" && (
              <>
                <p>Single-use link expires in 24 hours.</p>
                {link ? (
                  <input
                    readOnly
                    onFocus={(e) => e.target.select()}
                    value={link}
                  />
                ) : (
                  ["Editor", "Viewer"].map((role) => (
                    <button
                      key={role}
                      className="line"
                      onClick={async () =>
                        L(
                          location.origin +
                            "/#join=" +
                            (await api("invite", { role })).code,
                        )
                      }
                    >
                      Create {role.toLowerCase()} link <ChevronRight />
                    </button>
                  ))
                )}
              </>
            )}
            {modal === "Join project" && (
              <button
                className="primary"
                onClick={() => act("join", { key: location.hash.slice(6) })}
              >
                Accept invitation
              </button>
            )}
            {["Members", "Security"].includes(modal) && (
              <>
                {d.members.map((m) => (
                  <div key={m.uid} className="line">
                    {face(m.name)}
                    {m.name} · {m.role}
                    {admin && m.role !== "Admin" && (
                      <button onClick={() => act("revoke", { key: m.uid })}>
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
                {modal === "Members" ? (
                  <>
                    <h3>Sample assignees</h3>
                    {people.map((n) => (
                      <div key={n} className="line">
                        {face(n)}
                        {n}
                      </div>
                    ))}
                  </>
                ) : (
                  <>
                    <h3>My sessions</h3>
                    {d.devices.map((s, i) => (
                      <p key={i}>
                        {s.current ? "Current · " : ""}
                        {s.device}
                      </p>
                    ))}
                    <button className="outline" onClick={() => act("end")}>
                      End other sessions
                    </button>
                    <h3>Audit log</h3>
                    {d.log.map((l, i) => (
                      <p key={i}>
                        {new Date(l.time).toLocaleString()} · {l.name} · {l.msg}
                      </p>
                    ))}
                  </>
                )}
              </>
            )}
            {["Register", "Sign in"].includes(modal) && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api(
                    modal === "Register" ? "register" : "login",
                    Object.fromEntries(new FormData(e.target)),
                  );
                  location.reload();
                }}
              >
                {modal === "Register" && (
                  <>
                    <p>Save this guest workspace to an account.</p>
                    <input name="name" defaultValue={d.name} />
                  </>
                )}
                <input type="email" required name="email" placeholder="Email" />
                <input
                  type="password"
                  name="password"
                  required
                  minLength="10"
                  placeholder="Password (10+ characters)"
                />
                <button className="primary">{modal}</button>
                <button
                  type="button"
                  onClick={() =>
                    M(modal === "Register" ? "Sign in" : "Register")
                  }
                >
                  {modal === "Register"
                    ? "Sign in to existing account"
                    : "Register"}
                </button>
              </form>
            )}
            {modal === "Account" && (
              <>
                <p>{d.email}</p>
                <button
                  onClick={async () => {
                    await api("logout");
                    location.reload();
                  }}
                >
                  <LogOut />
                  Sign out
                </button>
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
