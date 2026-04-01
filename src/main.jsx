import React from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const stageOrder = ["Applied", "Screening", "Interview", "Offer"];

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({ error: "Request failed" }));
    throw new Error(payload.error || "Request failed");
  }

  return response.json();
}

function Bar({ label, value, max }) {
  return (
    <div className="bar-row">
      <header><span>{label}</span><span>{value}</span></header>
      <div className="bar"><span style={{ width: `${(value / max) * 100}%` }} /></div>
    </div>
  );
}

function Login({ onLogin }) {
  const [email, setEmail] = React.useState("admin@hireflow.local");
  const [password, setPassword] = React.useState("admin123");
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      onLogin(result.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <p className="eyebrow">Production-style ATS</p>
        <h1>HireFlow</h1>
        <p className="auth-copy">
          Recruiting operations for jobs, candidates, interviews, workflows, and reporting.
        </p>
        <form onSubmit={handleSubmit} className="form-card">
          <label>Email<input value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {error ? <p className="error-text">{error}</p> : null}
          <button type="submit" className="primary-button" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
        <p className="hint-text">Demo login: admin@hireflow.local / admin123</p>
      </div>
    </div>
  );
}

function App() {
  const [user, setUser] = React.useState(null);
  const [data, setData] = React.useState(null);
  const [section, setSection] = React.useState("dashboard");
  const [selectedCandidateId, setSelectedCandidateId] = React.useState(null);
  const [error, setError] = React.useState("");

  const refresh = React.useCallback(async () => {
    const payload = await api("/api/bootstrap");
    setData(payload);
    setSelectedCandidateId((current) => current ?? payload.candidates[0]?.id ?? null);
  }, []);

  React.useEffect(() => {
    api("/api/auth/session")
      .then((result) => setUser(result.user))
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    if (!user) return;
    refresh().catch((err) => setError(err.message));
  }, [user, refresh]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
    setData(null);
  }

  if (!user) return <Login onLogin={setUser} />;
  if (!data) return <div className="loading-screen">Loading HireFlow...</div>;

  const selectedCandidate =
    data.candidates.find((candidate) => candidate.id === selectedCandidateId) ?? data.candidates[0];
  const stageMax = Math.max(...data.reports.candidatesByStage.map((item) => item.count), 1);
  const sourceMax = Math.max(...data.reports.topSources.map((item) => item.count), 1);

  async function createJob(event) {
    event.preventDefault();
    await api("/api/jobs", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries()))
    });
    event.currentTarget.reset();
    refresh();
  }

  async function createCandidate(event) {
    event.preventDefault();
    await api("/api/candidates", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries()))
    });
    event.currentTarget.reset();
    refresh();
  }

  async function createNote(event) {
    event.preventDefault();
    if (!selectedCandidate) return;
    await api(`/api/candidates/${selectedCandidate.id}/notes`, {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries()))
    });
    event.currentTarget.reset();
    refresh();
  }

  async function createInterview(event) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    payload.scheduledAt = new Date(payload.scheduledAt).toISOString();
    await api("/api/interviews", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    event.currentTarget.reset();
    refresh();
  }

  async function advanceCandidate(candidate) {
    const nextStage = stageOrder[(stageOrder.indexOf(candidate.stage) + 1) % stageOrder.length];
    await api(`/api/candidates/${candidate.id}`, {
      method: "PATCH",
      body: JSON.stringify({ stage: nextStage, score: candidate.score })
    });
    setSelectedCandidateId(candidate.id);
    refresh();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <div className="brand">
            <div className="brand-mark">H</div>
            <div>
              <p className="eyebrow">Recruiting Ops</p>
              <h2>HireFlow ATS</h2>
            </div>
          </div>
          <nav className="nav">
            {["dashboard", "jobs", "pipeline", "interviews", "reports"].map((item) => (
              <button key={item} className={section === item ? "nav-link active" : "nav-link"} onClick={() => setSection(item)}>
                {item[0].toUpperCase() + item.slice(1)}
              </button>
            ))}
          </nav>
        </div>
        <div className="sidebar-card">
          <strong>{user.name}</strong>
          <p>{user.role}</p>
          <button className="secondary-button" onClick={logout}>Sign out</button>
        </div>
      </aside>

      <main className="content">
        <section className="hero">
          <div>
            <p className="eyebrow">Recruitment Workflow And Applicant Tracking</p>
            <h1>Manage hiring with an authenticated workflow.</h1>
            <p className="hero-copy">Create requisitions, move candidates through the funnel, keep interview loops on track, capture notes, and review recruiting health in one place.</p>
          </div>
          <div className="hero-actions">
            <button className="primary-button" onClick={() => setSection("jobs")}>Create Job</button>
            <button className="secondary-button" onClick={() => setSection("pipeline")}>Add Candidate</button>
          </div>
        </section>

        {error ? <p className="error-banner">{error}</p> : null}

        {section === "dashboard" ? (
          <section className="panel-grid">
            {[
              ["Open jobs", data.reports.metrics.openJobs, "Live requisitions across teams"],
              ["Candidates", data.reports.metrics.totalCandidates, "Applicants in motion"],
              ["Interviews", data.reports.metrics.scheduledInterviews, "Booked conversations"],
              ["Avg score", data.reports.metrics.avgCandidateScore, "Recruiter signal"]
            ].map(([label, value, note]) => (
              <article className="card metric-card" key={label}>
                <p className="eyebrow">{label}</p>
                <strong>{value}</strong>
                <span>{note}</span>
              </article>
            ))}
          </section>
        ) : null}

        {section === "jobs" ? (
          <section className="two-column">
            <form className="card form-card" onSubmit={createJob}>
              <h3>Create a job</h3>
              <label>Title<input name="title" required /></label>
              <label>Department<input name="department" required /></label>
              <label>Location<input name="location" required /></label>
              <label>Hiring Manager<input name="owner" required /></label>
              <label>Openings<input name="openings" type="number" min="1" defaultValue="1" /></label>
              <button className="primary-button" type="submit">Save job</button>
            </form>
            <div className="card">
              <div className="list-header"><h3>Open requisitions</h3><span>{data.jobs.length} total</span></div>
              <div className="stack-list">
                {data.jobs.map((job) => (
                  <article className="list-item" key={job.id}>
                    <div className="list-header">
                      <div>
                        <strong>{job.title}</strong>
                        <p>{job.department} · {job.location}</p>
                      </div>
                      <span className="tag">{job.status}</span>
                    </div>
                    <div className="meta-row">
                      <span>{job.openings} opening(s)</span>
                      <span>Owner: {job.owner}</span>
                      <span>Posted {job.posted_at}</span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {section === "pipeline" ? (
          <>
            <section className="two-column">
              <form className="card form-card" onSubmit={createCandidate}>
                <h3>Add a candidate</h3>
                <label>Name<input name="name" required /></label>
                <label>Email<input name="email" type="email" required /></label>
                <label>Role<select name="jobId" required>{data.jobs.map((job) => <option value={job.id} key={job.id}>{job.title}</option>)}</select></label>
                <label>Source<input name="source" defaultValue="Inbound" /></label>
                <label>Recruiter<input name="recruiter" defaultValue={user.name} /></label>
                <label>Score<input name="score" type="number" min="1" max="100" defaultValue="80" /></label>
                <button className="primary-button" type="submit">Add candidate</button>
              </form>
              <div className="card">
                <div className="list-header"><h3>Pipeline board</h3><span>Advance candidates stage by stage</span></div>
                <div className="pipeline-board">
                  {stageOrder.map((stage) => (
                    <section className="stage-column" key={stage}>
                      <h4>{stage}</h4>
                      {data.candidates.filter((candidate) => candidate.stage === stage).map((candidate) => (
                        <article className="candidate-card" key={candidate.id}>
                          <strong>{candidate.name}</strong>
                          <p>{candidate.job.title}</p>
                          <div className="meta-row">
                            <span>Score {candidate.score}</span>
                            <span>{candidate.source}</span>
                          </div>
                          <div className="meta-row">
                            <button className="secondary-button" type="button" onClick={() => setSelectedCandidateId(candidate.id)}>View notes</button>
                            <button className="primary-button" type="button" onClick={() => advanceCandidate(candidate)}>Advance</button>
                          </div>
                        </article>
                      ))}
                    </section>
                  ))}
                </div>
              </div>
            </section>

            <section className="card notes-layout">
              <div className="candidate-detail">
                {selectedCandidate ? (
                  <>
                    <article className="list-item">
                      <div className="list-header">
                        <div>
                          <strong>{selectedCandidate.name}</strong>
                          <p>{selectedCandidate.email}</p>
                        </div>
                        <span className="tag">{selectedCandidate.stage}</span>
                      </div>
                      <div className="meta-row">
                        <span>{selectedCandidate.job.title}</span>
                        <span>{selectedCandidate.recruiter}</span>
                        <span>Score {selectedCandidate.score}</span>
                      </div>
                    </article>
                    {selectedCandidate.notes.length ? selectedCandidate.notes.map((note) => (
                      <article className="note" key={note.id}>
                        <strong>{note.author}</strong>
                        <p>{note.body}</p>
                      </article>
                    )) : <p>No notes yet for this candidate.</p>}
                  </>
                ) : <p>No candidate selected.</p>}
              </div>
              <form className="form-card" onSubmit={createNote}>
                <h3>Add recruiter note</h3>
                <label>Author<input name="author" defaultValue={user.name} required /></label>
                <label>Note<textarea name="body" rows="8" required /></label>
                <button className="primary-button" type="submit">Save note</button>
              </form>
            </section>
          </>
        ) : null}

        {section === "interviews" ? (
          <section className="two-column">
            <form className="card form-card" onSubmit={createInterview}>
              <h3>Schedule interview</h3>
              <label>Candidate<select name="candidateId" required>{data.candidates.map((candidate) => <option value={candidate.id} key={candidate.id}>{candidate.name} · {candidate.job.title}</option>)}</select></label>
              <label>Interview title<input name="title" required /></label>
              <label>Interviewer<input name="interviewer" required /></label>
              <label>Date & time<input name="scheduledAt" type="datetime-local" required /></label>
              <label>Mode<select name="mode" defaultValue="Video"><option>Video</option><option>Phone</option><option>Onsite</option></select></label>
              <button className="primary-button" type="submit">Schedule</button>
            </form>
            <div className="card">
              <div className="list-header"><h3>Upcoming interviews</h3><span>{data.interviews.length} scheduled</span></div>
              <div className="stack-list">
                {data.interviews.map((interview) => (
                  <article className="list-item" key={interview.id}>
                    <div className="list-header">
                      <div>
                        <strong>{interview.title}</strong>
                        <p>{interview.candidateName} · {interview.jobTitle}</p>
                      </div>
                      <span className="tag">{interview.mode}</span>
                    </div>
                    <div className="meta-row">
                      <span>{new Date(interview.scheduledAt).toLocaleString()}</span>
                      <span>{interview.interviewer}</span>
                      <span>{interview.status}</span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {section === "reports" ? (
          <section className="report-grid">
            <div className="card">
              <p className="eyebrow">Executive Summary</p>
              <h3>Hiring snapshot</h3>
              <div className="stack-list">
                <div className="list-item"><strong>{data.reports.metrics.activeWorkflows}</strong><p>Active email workflows</p></div>
                <div className="list-item"><strong>{data.reports.metrics.offersPending}</strong><p>Offers pending acceptance</p></div>
                <div className="list-item"><strong>{data.reports.metrics.scheduledInterviews}</strong><p>Interviews currently booked</p></div>
              </div>
            </div>
            <div className="card">
              <div className="list-header"><h3>Pipeline conversion</h3><span>By stage</span></div>
              <div className="chart">{data.reports.candidatesByStage.map((item) => <Bar key={item.stage} label={item.stage} value={item.count} max={stageMax} />)}</div>
            </div>
            <div className="card">
              <div className="list-header"><h3>Top sourcing channels</h3><span>Source mix</span></div>
              <div className="chart">{data.reports.topSources.map((item) => <Bar key={item.source} label={item.source} value={item.count} max={sourceMax} />)}</div>
            </div>
            <div className="card">
              <div className="list-header"><h3>Email workflows</h3><span>Recruiter automation</span></div>
              <div className="stack-list">
                {data.emailWorkflows.map((workflow) => (
                  <article className="workflow-card" key={workflow.id}>
                    <div className="list-header">
                      <strong>{workflow.name}</strong>
                      <span className="tag">{workflow.status}</span>
                    </div>
                    <p>Trigger: {workflow.trigger}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
