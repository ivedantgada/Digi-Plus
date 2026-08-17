import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from './api';

const priorityMeta = {
  critical: { emoji: '🔴', label: 'Critical', tone: 'bg-rose-500/15 text-rose-200 border-rose-400/20' },
  high: { emoji: '🔴', label: 'High', tone: 'bg-rose-500/15 text-rose-200 border-rose-400/20' },
  medium: { emoji: '🟡', label: 'Medium', tone: 'bg-amber-500/15 text-amber-100 border-amber-400/20' },
  low: { emoji: '🟢', label: 'Low', tone: 'bg-emerald-500/15 text-emerald-100 border-emerald-400/20' }
};

const statusMeta = {
  open: { emoji: '🆕', label: 'Open', tone: 'bg-sky-500/15 text-sky-100 border-sky-400/20' },
  in_progress: { emoji: '🔧', label: 'In Progress', tone: 'bg-indigo-500/15 text-indigo-100 border-indigo-400/20' },
  resolved: { emoji: '✅', label: 'Resolved', tone: 'bg-emerald-500/15 text-emerald-100 border-emerald-400/20' },
  closed: { emoji: '🔒', label: 'Closed', tone: 'bg-slate-500/15 text-slate-100 border-slate-400/20' }
};

const defaultFilters = { status: '', category: '', priority: '' };

function App() {
  return (
    <Routes>
      <Route path="/" element={<RedirectToIncidents />} />
      <Route path="/incidents" element={<IncidentsPage />} />
      <Route path="/incidents/new" element={<NewIncidentPage />} />
      <Route path="/incidents/:id" element={<IncidentDetailPage />} />
      <Route path="/analytics" element={<AnalyticsPage />} />
      <Route path="*" element={<Navigate to="/incidents" replace />} />
    </Routes>
  );
}

function RedirectToIncidents() {
  return <Navigate to="/incidents" replace />;
}

function Shell({ children }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-white/10 bg-slate-950/40 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/incidents" className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-300 text-xl font-black text-slate-950 shadow-glow">D</div>
            <div>
              <p className="font-display text-lg font-bold tracking-tight text-white">Digi Service Desk</p>
              <p className="text-xs uppercase tracking-[0.28em] text-slate-400">AI-assisted triage</p>
            </div>
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            <NavLink to="/incidents">Incidents</NavLink>
            <NavLink to="/incidents/new">New Incident</NavLink>
            <NavLink to="/analytics">Analytics</NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}

function NavLink({ to, children }) {
  const location = useLocation();
  const active = location.pathname === to;
  return (
    <Link
      to={to}
      className={`rounded-full px-4 py-2 transition ${active ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}
    >
      {children}
    </Link>
  );
}

function IncidentsPage() {
  const [items, setItems] = useState([]);
  const [filters, setFilters] = useState(defaultFilters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await api.listIncidents(filters);
      setItems(payload.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load incidents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filters.status, filters.category, filters.priority]);

  const categories = useMemo(() => [...new Set(items.map((item) => item.category).filter(Boolean))], [items]);

  return (
    <Shell>
      <section className="mb-8 grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="glass-card rounded-3xl p-8">
          <span className="section-label">Incident queue</span>
          <h1 className="mt-4 font-display text-4xl font-bold text-white sm:text-5xl">Catch issues fast, let AI do the first pass, keep the final call human.</h1>
          <p className="mt-4 max-w-2xl text-slate-300">Open a ticket, see AI suggestions arrive separately, and keep the incident moving even when Groq or Hugging Face temporarily fail.</p>
        </div>
        <div className="glass-card rounded-3xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-white">Quick filters</h2>
            <button className="button-secondary text-xs" onClick={() => setFilters(defaultFilters)}>Reset</button>
          </div>
          <div className="mt-4 grid gap-3">
            <select className="input-shell" value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
              <option value="">All statuses</option>
              {Object.entries(statusMeta).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
            </select>
            <select className="input-shell" value={filters.category} onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}>
              <option value="">All categories</option>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
            <select className="input-shell" value={filters.priority} onChange={(event) => setFilters((current) => ({ ...current, priority: event.target.value }))}>
              <option value="">All priorities</option>
              {Object.entries(priorityMeta).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
            </select>
          </div>
        </div>
      </section>

      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Incidents</h2>
          <p className="text-sm text-slate-400">Emoji-coded status and priority for quick scanning.</p>
        </div>
        <Link to="/incidents/new" className="button-primary">+ New Incident</Link>
      </div>

      {error ? <ErrorPanel message={error} onRetry={load} /> : null}
      {loading ? <LoadingGrid /> : null}

      {!loading && !error ? (
        <div className="grid gap-4">
          {items.map((item) => (
            <Link key={item.id} to={`/incidents/${item.id}`} className="glass-card rounded-3xl p-5 transition hover:-translate-y-0.5 hover:bg-white/10">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 max-w-3xl text-sm text-slate-300">{item.description}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge tone={statusMeta[item.status]?.tone || 'bg-white/5 text-white'}>{statusMeta[item.status]?.emoji || '•'} {statusMeta[item.status]?.label || item.status}</Badge>
                  <Badge tone={priorityMeta[item.priority]?.tone || 'bg-white/5 text-white'}>{priorityMeta[item.priority]?.emoji || '•'} {priorityMeta[item.priority]?.label || 'Unknown'}</Badge>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-400">
                <span>{item.category || 'Uncategorized'}</span>
                <span>•</span>
                <span>{item.analysisStatus}</span>
                <span>•</span>
                <span>{new Date(item.createdAt).toLocaleString()}</span>
              </div>
            </Link>
          ))}
          {items.length === 0 ? <EmptyState title="No incidents yet" description="Create the first ticket and watch AI enrich it after save." action={<Link to="/incidents/new" className="button-primary">Create incident</Link>} /> : null}
        </div>
      ) : null}
    </Shell>
  );
}

function NewIncidentPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: '', description: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setErrors({});
    try {
      const payload = await api.createIncident(form);
      navigate(`/incidents/${payload.item.id}?created=1`);
    } catch (error) {
      if (error.payload?.errors) {
        setErrors(error.payload.errors);
      } else {
        setErrors({ form: error.message });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Shell>
      <div className="mx-auto max-w-3xl">
        <div className="glass-card rounded-3xl p-8">
          <span className="section-label">New incident</span>
          <h1 className="mt-3 font-display text-3xl font-bold text-white">Log the issue first. Let AI fill in the support context after.</h1>
          <form className="mt-8 grid gap-5" onSubmit={submit}>
            <Field label="Title" error={errors.title?.[0]}>
              <input className="input-shell" value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder="VPN disconnects every 10 minutes" />
            </Field>
            <Field label="Description" error={errors.description?.[0]}>
              <textarea className="input-shell min-h-[180px]" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Include what happened, who is affected, and any error text." />
            </Field>
            {errors.form ? <p className="text-sm text-rose-300">{errors.form}</p> : null}
            <div className="flex items-center justify-between gap-3">
              <Link to="/incidents" className="button-secondary">Cancel</Link>
              <button className="button-primary" disabled={submitting}>{submitting ? 'Saving…' : 'Create incident'}</button>
            </div>
          </form>
        </div>
      </div>
    </Shell>
  );
}

function IncidentDetailPage() {
  const { id } = useParams();
  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [toast, setToast] = useState('');
  const [toastTimer, setToastTimer] = useState(null);
  const [form, setForm] = useState({ category: '', priority: '', summary: '', resolutionNotes: '', resolutionCategory: '', status: 'open' });

  const load = async () => {
    setLoading(true);
    try {
      const payload = await api.getIncident(id);
      setIncident(payload.item);
      setForm({
        category: payload.item.category || '',
        priority: payload.item.priority || '',
        summary: payload.item.summary || '',
        resolutionNotes: payload.item.resolutionNotes || '',
        resolutionCategory: payload.item.resolutionCategory || '',
        status: payload.item.status
      });
      setMessage('');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  useEffect(() => () => {
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
  }, [toastTimer]);

  useEffect(() => {
    if (!incident) return undefined;
    if (incident.analysisStatus === 'pending' || incident.retrievalStatus === 'pending') {
      const timer = setInterval(load, 2500);
      return () => clearInterval(timer);
    }
    return undefined;
  }, [incident?.analysisStatus, incident?.retrievalStatus]);

  const update = async () => {
    setSaving(true);
    try {
      const payload = await api.updateIncident(id, form);
      setIncident(payload.item);
      setMessage('Saved');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  };

  const showToast = (text) => {
    setToast(text);
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    const timer = setTimeout(() => {
      setToast('');
    }, 1800);
    setToastTimer(timer);
  };

  const retryAnalysis = async () => {
    try {
      showToast('🤖 Retry analysis clicked');
      setMessage('Retrying analysis…');
      const payload = await api.retryAnalysis(id);
      setIncident(payload.item);
      setMessage('Analysis retried');
    } catch (error) {
      setMessage(error.message);
    }
  };

  const retryEmbedding = async () => {
    try {
      showToast('🧭 Retry similarity clicked');
      setMessage('Retrying similarity search…');
      const payload = await api.retryEmbedding(id);
      setIncident(payload.item);
      setMessage('Similarity search retried');
    } catch (error) {
      setMessage(error.message);
    }
  };

  if (loading) {
    return <Shell><LoadingState title="Loading incident" description="Fetching the latest data and any AI suggestions." /></Shell>;
  }

  if (!incident) {
    return <Shell><EmptyState title="Incident not found" description={message || 'The incident may have been deleted.'} action={<Link to="/incidents" className="button-primary">Back to incidents</Link>} /></Shell>;
  }

  return (
    <Shell>
      {toast ? <ToastBanner text={toast} /> : null}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <section className="glass-card rounded-3xl p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="section-label">Incident detail</span>
                <h1 className="mt-3 font-display text-3xl font-bold text-white">{incident.title}</h1>
                <p className="mt-3 text-slate-300">{incident.description}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge tone={statusMeta[incident.status]?.tone || 'bg-white/5 text-white'}>{statusMeta[incident.status]?.emoji || '•'} {statusMeta[incident.status]?.label || incident.status}</Badge>
                <Badge tone={priorityMeta[incident.priority]?.tone || 'bg-white/5 text-white'}>{priorityMeta[incident.priority]?.emoji || '•'} {priorityMeta[incident.priority]?.label || incident.priority || 'Unknown'}</Badge>
              </div>
            </div>
          </section>

          <section className="glass-card rounded-3xl p-7">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="section-label">AI panel</span>
                <h2 className="mt-2 font-display text-2xl font-bold text-white">AI suggestions stay editable.</h2>
              </div>
              <div className="flex gap-2">
                <button type="button" className="button-secondary text-xs" onClick={retryAnalysis}>Retry analysis</button>
                <button type="button" className="button-secondary text-xs" onClick={retryEmbedding}>Retry similarity</button>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <Field label={incident.analysisStatus === 'complete' ? '🤖 AI Suggested Category' : 'Category'}>
                <select className="input-shell" value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}>
                  <option value="">Select category</option>
                  {['Network', 'Access', 'Hardware', 'Software', 'General'].map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </Field>
              <Field label={incident.analysisStatus === 'complete' ? '🤖 AI Suggested Priority' : 'Priority'}>
                <select className="input-shell" value={form.priority} onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))}>
                  <option value="">Select priority</option>
                  {Object.entries(priorityMeta).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
                </select>
              </Field>
            </div>

            <div className="mt-4 grid gap-4">
              <Field label={incident.analysisStatus === 'complete' ? '🤖 AI Suggested Summary' : 'Summary'}>
                <textarea className="input-shell min-h-[120px]" value={form.summary} onChange={(event) => setForm((current) => ({ ...current, summary: event.target.value }))} placeholder="AI summary or your own notes." />
              </Field>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Status">
                  <select className="input-shell" value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}>
                    {Object.entries(statusMeta).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
                  </select>
                </Field>
                <Field label="Resolution category">
                  <input className="input-shell" value={form.resolutionCategory} onChange={(event) => setForm((current) => ({ ...current, resolutionCategory: event.target.value }))} placeholder="e.g. Network fix" />
                </Field>
              </div>
              <Field label="Resolution notes">
                <textarea className="input-shell min-h-[140px]" value={form.resolutionNotes} onChange={(event) => setForm((current) => ({ ...current, resolutionNotes: event.target.value }))} placeholder="What fixed it, what was done, what should happen next time." />
              </Field>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="text-sm text-slate-400">{message || 'Use the dropdowns and notes area to override AI if needed.'}</p>
              <button type="button" className="button-primary" onClick={update} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="glass-card rounded-3xl p-6">
            <span className="section-label">Analysis status</span>
            <div className="mt-3 space-y-3 text-sm text-slate-300">
              <StatusRow label="Classification" value={incident.analysisStatus} error={incident.analysisError} />
              <StatusRow label="Similarity search" value={incident.retrievalStatus} error={incident.retrievalError} />
            </div>
          </section>

          <ResultsPanel
            title="Similar Incidents"
            emptyMessage={incident.retrievalStatus === 'failed' ? 'Similarity search unavailable — Retry' : 'No similar incidents yet.'}
            items={incident.similarIncidents || []}
            renderItem={(item) => (
              <div key={item.id} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">{item.title}</h3>
                    <p className="mt-2 text-sm text-slate-300">{item.resolutionSnippet || item.summary || 'No summary available.'}</p>
                  </div>
                  <Badge tone="bg-white/5 text-white">{Math.round(item.score * 100)}%</Badge>
                </div>
                <p className="mt-3 text-xs uppercase tracking-[0.24em] text-amber-200/70">Why: {item.reason}</p>
              </div>
            )}
          />

          <ResultsPanel
            title="Relevant KB Articles"
            emptyMessage={incident.retrievalStatus === 'failed' ? 'KB retrieval unavailable — Retry' : 'No KB matches yet.'}
            items={incident.kbArticles || []}
            renderItem={(item) => (
              <div key={item.id} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">{item.title}</h3>
                    <p className="mt-2 text-sm text-slate-300">{item.snippet}</p>
                  </div>
                  <Badge tone="bg-white/5 text-white">{Math.round(item.score * 100)}%</Badge>
                </div>
                <p className="mt-3 text-xs uppercase tracking-[0.24em] text-amber-200/70">Why: {item.reason}</p>
              </div>
            )}
          />
        </aside>
      </div>
    </Shell>
  );
}

function ToastBanner({ text }) {
  return (
    <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-amber-300/30 bg-slate-950/95 px-4 py-3 text-sm font-semibold text-amber-100 shadow-soft backdrop-blur-xl">
      {text}
    </div>
  );
}

function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getAnalytics().then((payload) => setData(payload.item)).catch((err) => setError(err.message));
  }, []);

  return (
    <Shell>
      <div className="glass-card rounded-3xl p-8">
        <span className="section-label">Analytics</span>
        <h1 className="mt-3 font-display text-3xl font-bold text-white">Simple counts by category and priority</h1>
        {error ? <p className="mt-4 text-rose-300">{error}</p> : null}
        {!data ? <LoadingState title="Loading analytics" description="Pulling aggregate counts from the local database." /> : null}
        {data ? (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <AnalyticsCard title="By status" rows={data.byStatus} field="status" countField="status" />
            <AnalyticsCard title="By priority" rows={data.byPriority} field="priority" countField="priority" />
            <AnalyticsCard title="By category" rows={data.byCategory} field="category" countField="category" />
          </div>
        ) : null}
      </div>
    </Shell>
  );
}

function AnalyticsCard({ title, rows, field, countField }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
      <h2 className="font-display text-xl font-bold text-white">{title}</h2>
      <div className="mt-4 space-y-3">
        {rows?.map((row) => (
          <div key={`${field}-${row[field] || 'none'}`} className="flex items-center justify-between rounded-2xl bg-slate-950/60 px-4 py-3">
            <span className="text-slate-200">{row[field] || 'Unassigned'}</span>
            <span className="badge border-white/10 text-white">{row._count?.[countField] || 0}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ResultsPanel({ title, emptyMessage, items, renderItem }) {
  return (
    <section className="glass-card rounded-3xl p-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-white">{title}</h2>
        <span className="badge bg-white/5 text-white">{items?.length || 0}</span>
      </div>
      <div className="mt-4 grid gap-3">
        {items?.length ? items.map(renderItem) : <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 p-4 text-sm text-slate-400">{emptyMessage}</div>}
      </div>
    </section>
  );
}

function StatusRow({ label, value, error }) {
  const tone = value === 'complete' ? 'text-emerald-300' : value === 'failed' ? 'text-rose-300' : 'text-amber-200';
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="flex items-center justify-between">
        <span className="font-medium text-white">{label}</span>
        <span className={tone}>{value}</span>
      </div>
      {error ? <p className="mt-2 text-xs text-slate-400">{error}</p> : null}
    </div>
  );
}

function Badge({ children, tone }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

function Field({ label, error, children }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-200">{label}</span>
      {children}
      {error ? <span className="mt-2 block text-xs text-rose-300">{error}</span> : null}
    </label>
  );
}

function LoadingGrid() {
  return (
    <div className="grid gap-4">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="animate-pulse rounded-3xl border border-white/10 bg-white/5 p-5">
          <div className="h-4 w-24 rounded bg-white/10" />
          <div className="mt-4 h-6 w-1/2 rounded bg-white/10" />
          <div className="mt-3 h-3 w-full rounded bg-white/10" />
          <div className="mt-2 h-3 w-5/6 rounded bg-white/10" />
        </div>
      ))}
    </div>
  );
}

function LoadingState({ title, description }) {
  return (
    <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-8 text-center">
      <div className="mx-auto h-14 w-14 animate-spin rounded-full border-4 border-white/10 border-t-amber-300" />
      <h2 className="mt-5 font-display text-2xl font-bold text-white">{title}</h2>
      <p className="mt-3 text-slate-300">{description}</p>
    </div>
  );
}

function EmptyState({ title, description, action }) {
  return (
    <div className="glass-card rounded-3xl p-10 text-center">
      <h2 className="font-display text-2xl font-bold text-white">{title}</h2>
      <p className="mx-auto mt-3 max-w-xl text-slate-300">{description}</p>
      <div className="mt-6 flex justify-center">{action}</div>
    </div>
  );
}

function ErrorPanel({ message, onRetry }) {
  return (
    <div className="mb-4 rounded-3xl border border-rose-400/20 bg-rose-500/10 p-5 text-rose-100">
      <div className="flex items-center justify-between gap-4">
        <p>{message}</p>
        <button className="button-secondary text-xs" onClick={onRetry}>Retry</button>
      </div>
    </div>
  );
}

export default App;
