import express from "express";
import cookieParser from "cookie-parser";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const port = Number(process.env.PORT || 3000);
const jwtSecret = process.env.JWT_SECRET || "hireflow-local-secret";
const dataDir = path.join(__dirname, "data");
const dataFile = path.join(dataDir, "hireflow.json");
const distDir = path.join(__dirname, "dist");

mkdirSync(dataDir, { recursive: true });

function createSeedData() {
  return {
    counters: {
      user: 2,
      job: 4,
      candidate: 5,
      note: 4,
      interview: 3,
      workflow: 4
    },
    users: [
      {
        id: 1,
        name: "Alex Morgan",
        email: "admin@hireflow.local",
        passwordHash: bcrypt.hashSync("admin123", 10),
        role: "Admin"
      }
    ],
    jobs: [
      {
        id: 1,
        title: "Senior Product Designer",
        department: "Design",
        location: "New York, NY",
        openings: 1,
        status: "Open",
        owner: "Maya Patel",
        postedAt: "2026-03-15"
      },
      {
        id: 2,
        title: "Backend Engineer",
        department: "Engineering",
        location: "Remote",
        openings: 2,
        status: "Open",
        owner: "Liam Chen",
        postedAt: "2026-03-18"
      },
      {
        id: 3,
        title: "Growth Marketing Manager",
        department: "Marketing",
        location: "Austin, TX",
        openings: 1,
        status: "Interviewing",
        owner: "Noah Carter",
        postedAt: "2026-03-10"
      }
    ],
    candidates: [
      {
        id: 1,
        name: "Ava Thompson",
        email: "ava.thompson@example.com",
        jobId: 2,
        stage: "Screening",
        score: 88,
        source: "LinkedIn",
        recruiter: "Liam Chen",
        appliedAt: "2026-03-20"
      },
      {
        id: 2,
        name: "Ethan Brooks",
        email: "ethan.brooks@example.com",
        jobId: 1,
        stage: "Interview",
        score: 92,
        source: "Portfolio",
        recruiter: "Maya Patel",
        appliedAt: "2026-03-19"
      },
      {
        id: 3,
        name: "Sofia Ramirez",
        email: "sofia.ramirez@example.com",
        jobId: 3,
        stage: "Offer",
        score: 95,
        source: "Referral",
        recruiter: "Noah Carter",
        appliedAt: "2026-03-12"
      },
      {
        id: 4,
        name: "Daniel Kim",
        email: "daniel.kim@example.com",
        jobId: 2,
        stage: "Applied",
        score: 79,
        source: "Inbound",
        recruiter: "Liam Chen",
        appliedAt: "2026-03-27"
      }
    ],
    notes: [
      {
        id: 1,
        candidateId: 1,
        author: "Liam Chen",
        body: "Strong systems background. Good fit for distributed services work.",
        createdAt: "2026-04-01T22:26:57.073Z"
      },
      {
        id: 2,
        candidateId: 2,
        author: "Maya Patel",
        body: "Portfolio quality is excellent. Move to hiring manager review.",
        createdAt: "2026-04-01T22:26:57.073Z"
      },
      {
        id: 3,
        candidateId: 3,
        author: "Noah Carter",
        body: "Panel feedback was unanimous. Compensation approval requested.",
        createdAt: "2026-04-01T22:26:57.073Z"
      }
    ],
    interviews: [
      {
        id: 1,
        candidateId: 2,
        title: "Portfolio Review",
        interviewer: "Priya Shah",
        scheduledAt: "2026-04-03T15:00:00.000Z",
        mode: "Video",
        status: "Scheduled"
      },
      {
        id: 2,
        candidateId: 3,
        title: "Final Panel",
        interviewer: "Hiring Committee",
        scheduledAt: "2026-04-02T18:00:00.000Z",
        mode: "Onsite",
        status: "Scheduled"
      }
    ],
    emailWorkflows: [
      {
        id: 1,
        name: "New applicant acknowledgement",
        trigger: "Application received",
        status: "Active"
      },
      {
        id: 2,
        name: "Interview confirmation",
        trigger: "Interview scheduled",
        status: "Active"
      },
      {
        id: 3,
        name: "Offer reminder",
        trigger: "Offer pending > 3 days",
        status: "Draft"
      }
    ]
  };
}

if (!existsSync(dataFile)) {
  writeFileSync(dataFile, JSON.stringify(createSeedData(), null, 2));
}

function readDb() {
  return JSON.parse(readFileSync(dataFile, "utf8"));
}

function writeDb(data) {
  writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

function nextId(data, key) {
  const value = data.counters[key];
  data.counters[key] += 1;
  return value;
}

function getSessionUser(req) {
  const token = req.cookies.hireflow_token;
  if (!token) return null;
  try {
    return jwt.verify(token, jwtSecret);
  } catch {
    return null;
  }
}

function authRequired(req, res, next) {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  req.user = user;
  next();
}

function buildBootstrap(data) {
  const jobs = [...data.jobs].sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  const candidates = [...data.candidates]
    .sort((a, b) => b.appliedAt.localeCompare(a.appliedAt) || b.id - a.id)
    .map((candidate) => ({
      ...candidate,
      job: data.jobs.find((job) => job.id === candidate.jobId),
      notes: data.notes.filter((note) => note.candidateId === candidate.id).sort((a, b) => b.id - a.id)
    }));

  const interviews = [...data.interviews]
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
    .map((interview) => {
      const candidate = data.candidates.find((entry) => entry.id === interview.candidateId);
      const job = data.jobs.find((entry) => entry.id === candidate.jobId);
      return {
        ...interview,
        candidateName: candidate.name,
        jobTitle: job.title
      };
    });

  const stageOrder = ["Applied", "Screening", "Interview", "Offer", "Hired", "Rejected"];
  const stageCounts = Object.fromEntries(stageOrder.map((stage) => [stage, 0]));
  for (const candidate of data.candidates) {
    stageCounts[candidate.stage] = (stageCounts[candidate.stage] || 0) + 1;
  }

  const sourceCounts = {};
  for (const candidate of data.candidates) {
    sourceCounts[candidate.source] = (sourceCounts[candidate.source] || 0) + 1;
  }

  const avgCandidateScore = Math.round(
    data.candidates.reduce((sum, candidate) => sum + candidate.score, 0) /
      Math.max(data.candidates.length, 1)
  );

  return {
    jobs,
    candidates,
    interviews,
    emailWorkflows: data.emailWorkflows,
    reports: {
      metrics: {
        openJobs: jobs.filter((job) => job.status !== "Closed").length,
        totalCandidates: candidates.length,
        scheduledInterviews: interviews.filter((item) => item.status === "Scheduled").length,
        activeWorkflows: data.emailWorkflows.filter((item) => item.status === "Active").length,
        avgCandidateScore,
        offersPending: candidates.filter((item) => item.stage === "Offer").length
      },
      candidatesByStage: stageOrder.map((stage) => ({ stage, count: stageCounts[stage] || 0 })),
      topSources: Object.entries(sourceCounts)
        .map(([source, count]) => ({ source, count }))
        .sort((a, b) => b.count - a.count)
    }
  };
}

const app = express();
app.use(express.json());
app.use(cookieParser());

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  const data = readDb();
  const user = data.users.find((entry) => entry.email === email);

  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const payload = { id: user.id, name: user.name, email: user.email, role: user.role };
  const token = jwt.sign(payload, jwtSecret, { expiresIn: "7d" });
  res.cookie("hireflow_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
  res.json({ user: payload });
});

app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie("hireflow_token");
  res.json({ ok: true });
});

app.get("/api/auth/session", authRequired, (req, res) => {
  res.json({ user: req.user });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/bootstrap", authRequired, (_req, res) => {
  res.json(buildBootstrap(readDb()));
});

app.post("/api/jobs", authRequired, (req, res) => {
  const data = readDb();
  const job = {
    id: nextId(data, "job"),
    title: req.body.title,
    department: req.body.department,
    location: req.body.location,
    openings: Number(req.body.openings || 1),
    status: "Open",
    owner: req.body.owner,
    postedAt: new Date().toISOString().slice(0, 10)
  };
  data.jobs.push(job);
  writeDb(data);
  res.status(201).json(job);
});

app.post("/api/candidates", authRequired, (req, res) => {
  const data = readDb();
  const candidate = {
    id: nextId(data, "candidate"),
    name: req.body.name,
    email: req.body.email,
    jobId: Number(req.body.jobId),
    stage: "Applied",
    score: Number(req.body.score || 80),
    source: req.body.source || "Inbound",
    recruiter: req.body.recruiter || "Talent Team",
    appliedAt: new Date().toISOString().slice(0, 10)
  };
  data.candidates.push(candidate);
  writeDb(data);
  res.status(201).json(candidate);
});

app.patch("/api/candidates/:id", authRequired, (req, res) => {
  const data = readDb();
  const candidate = data.candidates.find((entry) => entry.id === Number(req.params.id));
  if (!candidate) {
    res.status(404).json({ error: "Candidate not found" });
    return;
  }
  candidate.stage = req.body.stage;
  candidate.score = Number(req.body.score);
  writeDb(data);
  res.json({ ok: true });
});

app.post("/api/candidates/:id/notes", authRequired, (req, res) => {
  const data = readDb();
  const note = {
    id: nextId(data, "note"),
    candidateId: Number(req.params.id),
    author: req.body.author,
    body: req.body.body,
    createdAt: new Date().toISOString()
  };
  data.notes.push(note);
  writeDb(data);
  res.status(201).json(note);
});

app.post("/api/interviews", authRequired, (req, res) => {
  const data = readDb();
  const interview = {
    id: nextId(data, "interview"),
    candidateId: Number(req.body.candidateId),
    title: req.body.title,
    interviewer: req.body.interviewer,
    scheduledAt: req.body.scheduledAt,
    mode: req.body.mode || "Video",
    status: "Scheduled"
  };
  data.interviews.push(interview);

  const candidate = data.candidates.find((entry) => entry.id === interview.candidateId);
  if (candidate && candidate.stage === "Applied") {
    candidate.stage = "Interview";
  }

  writeDb(data);
  res.status(201).json(interview);
});

app.use(express.static(distDir));
app.get(/^(?!\/api).*/, (_req, res) => {
  res.sendFile(path.join(distDir, "index.html"));
});

app.listen(port, () => {
  console.log(`HireFlow ATS running at http://localhost:${port}`);
});
