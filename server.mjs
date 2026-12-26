
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { randomUUID as id } from "node:crypto";

const app = express();

app.use(
  helmet({
    strictTransportSecurity: false,
    contentSecurityPolicy: {
      directives: { upgradeInsecureRequests: null },
    },
  }),
  express.static("public"),
  express.json({ limit: "32kb" })
);

const projects = [
  {
    pid: "demo-project-1",
    name: "Website Redesign",
    tasks: [
      {
        id: id(),
        title: "Homepage wireframes",
        status: 0,
        priority: 1,
        owner: "Hamza",
        tag: "Design",
        due: "2027-01-05",
        description: "Create homepage wireframes.",
        comments: [],
      },
      {
        id: id(),
        title: "Build component library",
        status: 1,
        priority: 2,
        owner: "Hamza",
        tag: "Development",
        due: "2027-01-10",
        description: "Create reusable UI components.",
        comments: [],
      },
      {
        id: id(),
        title: "Security review",
        status: 2,
        priority: 0,
        owner: "Team",
        tag: "Security",
        due: "2027-01-15",
        description: "Review application security.",
        comments: [],
      },
    ],
  },
  {
    pid: "demo-project-2",
    name: "Mobile App",
    tasks: [],
  },
];

app.get("/api", (req, res) => {
  res.json({
    demo: true,
    message: "Flow TaskGrid Demo API is running",
  });
});

app.post(
  "/api",
  rateLimit({ windowMs: 60000, limit: 200 }),
  (req, res) => {
    const { action, pid } = req.body || {};

    if (action === "load") {
      return res.json({
        list: projects.map(({ name, pid }) => ({ name, pid })),
        name: "Hamza",
        email: "demo@flowtaskgrid.com",
        level: "Admin",
        pid: pid || projects[0].pid,
        nameProject: projects.find(
          (p) => p.pid === (pid || projects[0].pid)
        )?.name || projects[0].name,
        tasks: projects.find(
          (p) => p.pid === (pid || projects[0].pid)
        )?.tasks || [],
        members: [],
        log: [],
        devices: [],
      });
    }

    if (action === "logout") {
      return res.json({});
    }

    return res.status(200).json({
      demo: true,
      message: "Demo mode: changes are not permanently saved.",
    });
  }
);

app.post("/files/:pid/:task", (req, res) => {
  res.status(503).json({
    error: "Attachments are disabled in demo mode.",
  });
});

app.get("/files/:pid/:task/:file", (req, res) => {
  res.status(503).json({
    error: "Attachments are disabled in demo mode.",
  });
});

export default app;
