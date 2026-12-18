"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleHelp,
  Clock3,
  Database,
  Eye,
  EyeOff,
  FileCheck2,
  Filter,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ClipboardList,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { periodQuery, requestedRangeLabel, reportingReference, type ReportingMode } from "@/lib/periods";
import { BusinessContextView } from "./business-context-view";
import { OperationsStatus } from "./operations-status";
import { ReportSelect } from "./report-select";
import { BusinessPulse, RevenueDistribution, Priorities } from "./overview";
import { configuration, friendlyError, getSupabase } from "@/lib/supabase";
import {
  catalogSchema,
  comparison,
  dateLabel,
  departmentNames,
  format,
  issues,
  metricExport,
  metricRaw,
  metricValue,
  metrics,
  object,
  publishedSchema,
  text,
  toCsv,
  type CatalogItem,
  type Department,
  type Metric,
  type PublishedReport,
} from "@/lib/report";
import {
  Badge,
  Panel,
  Empty,
  Modal,
  MetricCard,
  Insights,
  Breakdown,
  ExecutiveSummary,
  DepartmentHighlights,
  CompareBars,
  Quality,
} from "./report-views";

type View = "overview" | Department | "insights" | "quality" | "explorer";
type Toast = { id: number; message: string; tone: "success" | "error" };
const navigation: { key: View; label: string; icon: typeof Activity }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "sales", label: "Sales", icon: Wallet },
  { key: "projects", label: "Project Delivery", icon: BarChart3 },
  { key: "people_ops", label: "People Ops", icon: Users },
  { key: "insights", label: "Risks & actions", icon: ClipboardList },
  { key: "quality", label: "Data quality", icon: ShieldCheck },
  { key: "explorer", label: "Metric explorer", icon: Database },
];
const periodOptions = [
  ["all", "All published periods"],
  ["last_30_days", "Last 30 days"],
  ["last_90_days", "Last 90 days"],
  ["year_to_date", "Year to date"],
  ["custom", "Custom ranges"],
];

export default function Dashboard() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [signing, setSigning] = useState(false);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [selected, setSelected] = useState("");
  const [report, setReport] = useState<PublishedReport | null>(null);
  const [reportMode, setReportMode] = useState<ReportingMode>('assessment');
  const modeReference = reportingReference(reportMode);
  const [period, setPeriod] = useState("all");
  const [range, setRange] = useState({ start: "", end: "" });
  const [appliedRange, setAppliedRange] = useState({ start: "", end: "" });
  const [hasMore, setHasMore] = useState(false);
  const [catalogBusy, setCatalogBusy] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [error, setError] = useState("");
  const [loginError, setLoginError] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [view, setView] = useState<View>("overview");
  const [search, setSearch] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [detail, setDetail] = useState<Metric | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [methodOpen, setMethodOpen] = useState(false);
  const [exportKind, setExportKind] = useState("metrics");
  const [scope, setScope] = useState<"all" | Department>("all");
  const [exportScope, setExportScope] = useState<"all" | Department>("all");
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<"name" | "department">("name");
  const [refreshCount, setRefreshCount] = useState(0);
  const [lastChecked, setLastChecked] = useState("");
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const catalogRequest = useRef(0);
  const detailRequest = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const config = configuration();
  const notify = useCallback(
    (message: string, tone: Toast["tone"] = "success") => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-2), { id, message, tone }]);
      timers.current.push(
        setTimeout(
          () => setToasts((t) => t.filter((x) => x.id !== id)),
          tone === "error" ? 10000 : 5000,
        ),
      );
    },
    [],
  );
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (!config.ready) {
      setChecking(false);
      return;
    }
    const client = getSupabase();
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setReport(null);
        setCatalog([]);
        setSelected("");
        setReportBusy(false);
      }
      setUser(session?.user.email ?? (session ? "Dashboard reader" : null));
      setChecking(false);
    });
    return () => subscription.unsubscribe();
  }, [config.ready]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          (e.target as HTMLElement).tagName,
        )
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);
  const loadCatalog = useCallback(
    async (append = false) => {
      const previousSelection = selectedRef.current;
      const request = ++catalogRequest.current;
      setCatalogBusy(true);
      setError("");
      if (!append) {
        setReport(null);
        setSelected("");
        setCatalog([]);
      }
      try {
        const { data, error } = await getSupabase()
          .rpc("koya_report_catalog_mode", { p_mode: reportMode,
            p_limit: 20,
            p_offset: append ? catalog.length : 0,
            ...periodQuery(period, appliedRange, reportMode),
          })
          .abortSignal(AbortSignal.timeout(30000));
        if (error) throw error;
        const parsed = catalogSchema.safeParse(data);
        if (!parsed.success) throw Error("Invalid response");
        if (request !== catalogRequest.current) return;
        setCatalog((old) =>
          append
            ? [
                ...old,
                ...parsed.data.filter(
                  (r) => !old.some((x) => x.run_id === r.run_id),
                ),
              ]
            : parsed.data,
        );
        setHasMore(parsed.data.length === 20);
        if (!append)
          setSelected(
            parsed.data.find((r) => r.run_id === previousSelection)?.run_id ??
              parsed.data[0]?.run_id ??
              "",
          );
        setLastChecked(new Date().toISOString());
      } catch (e) {
        if (request === catalogRequest.current) {
          const message = friendlyError(e);
          setError(message);
          notify(message, "error");
        }
      } finally {
        if (request === catalogRequest.current) setCatalogBusy(false);
      }
      // Catalog length is used only for a user-initiated next page, not initial query identity.
    },
    [reportMode, period, appliedRange.start, appliedRange.end, catalog.length, notify],
  );
  useEffect(() => {
    if (user) void loadCatalog();
    return () => {
      catalogRequest.current++;
    }; /* Query changes reset the catalog; page length does not trigger a fetch. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, reportMode, period, appliedRange.start, appliedRange.end, refreshCount]);
  useEffect(() => {
    if (!selected || !user) {
      setReportBusy(false);
      return;
    }
    const request = ++detailRequest.current;
    const controller = new AbortController();
    setReportBusy(true);
    setReport(null);
    setError("");
    void (async () => {
      try {
        const { data, error } = await getSupabase()
          .rpc("koya_report_detail", { p_run: selected })
          .abortSignal(
            AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
          );
        if (error) throw error;
        const parsed = publishedSchema.safeParse(data);
        if (!parsed.success) throw Error("Invalid report response");
        if (request === detailRequest.current) setReport(parsed.data);
      } catch (e) {
        if (request === detailRequest.current && !controller.signal.aborted) {
          const message = friendlyError(e);
          setError(message);
          notify(message, "error");
        }
      } finally {
        if (request === detailRequest.current) setReportBusy(false);
      }
    })();
    return () => {
      detailRequest.current++;
      controller.abort();
    };
  }, [selected, user, notify]);
  // Refresh published snapshots, preserving the user's reporting period.
  useEffect(() => {
    if (!user) return;
    let stopped = false;
    let busy = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    const check = async () => {
      if (stopped || busy || document.hidden || !navigator.onLine) return;
      busy = true;
      const generation = catalogRequest.current;
      try {
        const limit = Math.min(50, Math.max(20, catalog.length));
        const { data, error: rpcError } = await getSupabase()
          .rpc("koya_report_catalog_mode", { p_mode: reportMode, p_limit: limit, p_offset: 0, ...periodQuery(period, appliedRange, reportMode) })
          .abortSignal(AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]));
        if (rpcError) throw rpcError;
        const next = catalogSchema.parse(data);
        if (stopped || generation !== catalogRequest.current) return;
        const current = catalog.find((item) => item.run_id === selected);
        let replacement = next.find((item) => item.period_start === current?.period_start && item.period_end === current?.period_end);
        if (current && !replacement) {
          const { data: periodData, error: periodError } = await getSupabase()
            .rpc("koya_report_catalog_mode", { p_mode: reportMode, p_limit: 1, p_offset: 0, p_start: current.period_start, p_end: current.period_end })
            .abortSignal(AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]));
          if (periodError) throw periodError;
          replacement = catalogSchema.parse(periodData)[0];
          if (stopped || generation !== catalogRequest.current) return;
          if (!replacement) throw Error("Selected period is no longer published");
          if (!next.some(item => item.run_id === replacement?.run_id)) next.push(replacement);
        }
        // Catalog rows are immutable publications; a changed run ID reloads details.
        if (JSON.stringify(next) !== JSON.stringify(catalog)) {
          setCatalog(next);
          setHasMore(next.length >= limit);
          setSelected(replacement?.run_id ?? next.find((item) => item.run_id === selected)?.run_id ?? next[0]?.run_id ?? "");
        }
        setLastChecked(new Date().toISOString());
        setError((previous) => previous.startsWith("Automatic update check failed") ? "" : previous);
        failures = 0;
      } catch (failure) {
        if (!stopped) {
          failures++;
          const code = object(failure).code;
          if (code === "42501" || code === "PGRST301" || code === "PGRST302") {
            setReport(null);
            setCatalog([]);
            setSelected("");
            setError("Dashboard access is no longer available. Sign in again or contact your administrator.");
          } else {
            setError("Automatic update check failed. The last loaded report is retained; retrying automatically.");
          }
        }
      } finally { busy = false; }
    };
    const schedule = () => {
      timer = setTimeout(async () => {
        await check();
        if (!stopped) schedule();
      }, Math.min(300000, 30000 * 2 ** Math.min(failures, 4)));
    };
    const resume = () => { void check(); };
    schedule();
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      stopped = true;
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [user, selected, catalog, reportMode, period, appliedRange]);
  async function signIn(e: FormEvent) {
    e.preventDefault();
    setSigning(true);
    setLoginError("");
    try {
      const { error } = await getSupabase().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      setPassword("");
    } catch (e) {
      setLoginError(friendlyError(e));
    } finally {
      setSigning(false);
    }
  }
  async function signOut() {
    try {
      const { error } = await getSupabase().auth.signOut({ scope: "local" });
      if (error) throw error;
      catalogRequest.current++;
      detailRequest.current++;
      setReport(null);
      setCatalog([]);
      setSelected("");
      setError("");
      setReportBusy(false);
      setCatalogBusy(false);
      setSearch("");
      notify("You’ve signed out of this browser session.");
    } catch (e) {
      notify(friendlyError(e), "error");
    }
  }
  function chooseView(next: View) {
    setView(next);
    setSearch("");
    setPage(0);
    setMobileOpen(false);
    requestAnimationFrame(() => document.getElementById("main")?.focus());
  }
  function download(content: string, name: string, type: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Export downloaded. It includes the selected reporting period.");
  }
  function exportRows(rows: unknown[][], name: string) {
    if (!report) return;
    download(
      toCsv(rows),
      `koya-${name}-${report.period_start}-${report.period_end}.csv`,
      "text/csv;charset=utf-8",
    );
  }
  function exportReport() {
    if (!report) return;
    if (exportKind === "print") {
      setExportOpen(false);
      window.print();
      return;
    }
    const suffix = `${report.period_start}-${report.period_end}`;
    if (exportKind === "metrics")
      download(
        metricExport(report, exportScope),
        `koya-${exportScope}-metrics-${suffix}.csv`,
        "text/csv;charset=utf-8",
      );
    else if (exportKind === "quality")
      exportRows(
        [
          ["Department", "Issue", "Occurrences"],
          ...issues(report)
            .filter(
              (r) => exportScope === "all" || r.department === exportScope,
            )
            .map((r) => [departmentNames[r.department], r.code, r.count]),
        ],
        "data-quality",
      );
    else
      download(
        JSON.stringify(
          exportKind === "insights"
            ? {
                period_start: report.period_start,
                period_end: report.period_end,
                analysis: report.payload.analysis,
              }
            : report,
          null,
          2,
        ),
        `koya-${exportKind}-${suffix}.json`,
        "application/json",
      );
    setExportOpen(false);
  }
  const isReports = !!user;
  const toastArea = (
    <div className="toast-stack" role="region" aria-label="Notifications">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
          className={`toast ${t.tone}`}
        >
          {t.tone === "success" ? (
            <Check size={18} />
          ) : (
            <CircleAlert size={18} />
          )}
          <span>{t.message}</span>
          <button
            aria-label="Dismiss notification"
            onClick={() => setToasts((a) => a.filter((x) => x.id !== t.id))}
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
  if (checking)
    return (
      <main className="boot">
        <LoaderCircle className="spin" />
        <p>Opening your workspace…</p>
      </main>
    );
  if (!isReports)
    return (
      <main className="login-page">
        <section className="login-story">
          <div className="brand">
            <span className="brand-mark">
              K<span />
            </span>
            <span>
              Koya <span className="brand-talent">Talent</span>
            </span>
          </div>
          <div className="login-copy">
            <h1>Operations reporting</h1>
            <p>
              Sales, project delivery and people. <br /> All in one, powered by
              <b> Koya Talent</b>
            </p>
          </div>
        </section>
        <section className="login-form">
          <div className="login-form-inner">
            <p className="eyebrow">YOUR OPERATIONS REPORTING</p>
            <h2>Welcome back</h2>
            <p className="muted">
              Sign in with your approved dashboard account.
            </p>
            {!config.ready ? (
              <div className="notice amber" role="alert">
                <CircleAlert size={20} />
                <div>
                  <strong>One-time setup needed</strong>
                  <p>{config.message}</p>
                </div>
              </div>
            ) : (
              <form onSubmit={signIn}>
                <label>
                  Email address
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    placeholder="you@company.com"
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label>
                  Password
                  <div className="password-field">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </label>
                {loginError && (
                  <p className="form-error" role="alert">
                    {loginError}
                  </p>
                )}
                <button className="btn primary full" disabled={signing}>
                  {signing ? (
                    <LoaderCircle className="spin" size={17} />
                  ) : (
                    <>
                      Sign in <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>
            )}
            <p className="login-help">
              Need access or a password reset? Contact your workspace
              administrator. Access is managed through Supabase.
            </p>
          </div>
        </section>
        {toastArea}
      </main>
    );
  const currentView = navigation.find((n) => n.key === view)!;
  const warnings = report
    ? issues(report).reduce((sum, r) => sum + r.count, 0)
    : 0;
  const filteredMetrics = metrics
    .filter(
      (m) =>
        (view === "sales" || view === "projects" || view === "people_ops"
          ? m.department === view
          : view !== "explorer" || scope === "all" || m.department === scope) &&
        `${m.label} ${m.description} ${departmentNames[m.department]}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.label.localeCompare(b.label)
        : departmentNames[a.department].localeCompare(
            departmentNames[b.department],
          ) || a.label.localeCompare(b.label),
    );
  const cards =
    view === "overview"
      ? [
          "revenue_won",
          "win_rate",
          "on_time_completion_rate",
          "active_headcount",
        ].map((key) => metrics.find((m) => m.key === key)!)
      : metrics.filter((m) => m.department === view);
  return (
    <div className="workspace">
      <a className="skip-link" href="#main">
        Skip to dashboard content
      </a>
      {mobileOpen && (
        <button
          className="mobile-scrim"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="brand">
          <span className="brand-mark">
            K<span />
          </span>
          <span>
            Koya <span className="brand-talent">Talent</span>
          </span>
          <button
            className="icon-btn mobile-close"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <p className="sidebar-eyebrow">REPORTING</p>
        <nav aria-label="Main navigation">
          {navigation.map((n) => (
            <button
              key={n.key}
              className={view === n.key ? "nav-item active" : "nav-item"}
              aria-current={view === n.key ? "page" : undefined}
              onClick={() => chooseView(n.key)}
            >
              <n.icon size={18} />
              {n.label}
              {n.key === "quality" && warnings > 0 && (
                <span className="nav-count">{warnings}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={() => setMethodOpen(true)}>
            <CircleHelp size={18} /> Reporting guide
          </button>
          <div className="user-card">
            <div className="avatar">{user?.slice(0, 1).toUpperCase()}</div>
            <div>
              <strong>Report access</strong>
              <span title={user ?? ""}>{user}</span>
            </div>
            <button
              className="icon-btn"
              aria-label="Sign out"
              onClick={() => void signOut()}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-btn mobile-menu"
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <span>Reports</span>
            <ChevronRight size={14} />
            <strong>{currentView.label}</strong>
          </div>
          <div className="topbar-actions">
            <label className="global-search">
              <Search size={16} />
              <input
                ref={searchRef}
                aria-label="Search metrics"
                value={search}
                placeholder="Search metrics…"
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
              <kbd>/</kbd>
            </label>
            <span className="topbar-divider" />
            <Badge tone={report ? "good" : "neutral"}>
              <ShieldCheck size={12} /> {report ? "Published" : "Read-only"}
            </Badge>
          </div>
        </header>
        <main id="main" className="content" tabIndex={-1}>
          <OperationsStatus key={user} />
          <div className="page-heading">
            <div>
              <h1>
                {view === "overview"
                  ? "Operations overview"
                  : currentView.label}
              </h1>
            </div>
            <div className="heading-actions">
              <button
                className="btn"
                disabled={catalogBusy || reportBusy}
                onClick={() => {
                  setRefreshCount((c) => c + 1);
                  notify("Checking published reports…");
                }}
              >
                <Activity size={16} className={catalogBusy ? "spin" : ""} />
                <span>Refresh</span>
              </button>
              <button
                className="btn primary"
                disabled={!report || reportBusy || catalogBusy}
                onClick={() => setExportOpen(true)}
              >
                <ArrowDownToLine size={16} /> Export <ChevronDown size={14} />
              </button>
            </div>
          </div>
          <section
            className="period-toolbar"
            aria-label="Reporting period controls"
          >
            <div className="period-control">
              <CalendarDays size={18} />
              <label>
                Reporting period
                <ReportSelect
                  label="Period type"
                  value={period}
                  disabled={catalogBusy}
                  options={periodOptions.map(([value, label]) => ({
                    value,
                    label,
                  }))}
                  onChange={(value) => {
                    setPeriod(value);
                    setAppliedRange({ start: "", end: "" });
                    setRange({ start: "", end: "" });
                  }}
                />
              </label>
            </div>
            <div className="period-divider" />
            <label className="snapshot-control">
              <span>
                Available reports
                {catalog.length
                  ? ` (${catalog.length}${hasMore ? "+" : ""})`
                  : ""}
              </span>
              <ReportSelect
                label="Published snapshot"
                value={selected}
                disabled={catalogBusy || !catalog.length}
                placeholder="No report available"
                options={catalog.map((r) => ({
                  value: r.run_id,
                  label: `${dateLabel(r.period_start)} – ${dateLabel(r.period_end)}`,
                }))}
                onChange={(value) => {
                  setReport(null);
                  setSelected(value);
                }}
              />
            </label>
            <div className="period-status">
              <span className="live-dot" />
              <span>
                <label>Reporting mode <select value={reportMode} onChange={event => {
                  setReportMode(event.target.value as ReportingMode); setPeriod('all'); setAppliedRange({start:'',end:''}); setRange({start:'',end:''});
                }}><option value="assessment">Assessment</option><option value="production">Production</option></select></label>
                Reporting reference <strong>{dateLabel(modeReference)}</strong>
              </span>
            </div>
          </section>
          {period === "custom" && (
            <form
              className="custom-range"
              onSubmit={(e) => {
                e.preventDefault();
                if (!range.start || !range.end || range.start > range.end) {
                  notify("Choose a valid start and end date.", "error");
                  return;
                }
                setAppliedRange({ ...range });
              }}
            >
              <label>
                Start
                <input
                  type="date"
                  required
                  min="2025-01-01"
                  max={modeReference}
                  value={range.start}
                  onChange={(e) =>
                    setRange((r) => ({ ...r, start: e.target.value }))
                  }
                />
              </label>
              <label>
                End
                <input
                  type="date"
                  required
                  min={range.start || "2025-01-01"}
                  max={modeReference}
                  value={range.end}
                  onChange={(e) =>
                    setRange((r) => ({ ...r, end: e.target.value }))
                  }
                />
              </label>
              <button className="btn" type="submit">
                <Filter size={14} /> Find published range
              </button>
              <span>
                Exact range only. New reports require a manual n8n run.
              </span>
            </form>
          )}
          {hasMore && (
            <button
              className="text-btn load-more"
              disabled={catalogBusy}
              onClick={() => void loadCatalog(true)}
            >
              Load more published snapshots <ChevronDown size={14} />
            </button>
          )}
          {error && (
            <div className="notice error" role="alert">
              <CircleAlert size={20} />
              <div>
                <strong>We couldn’t load this report</strong>
                <p>{error}</p>
              </div>
              <button
                className="btn"
                onClick={() => setRefreshCount((c) => c + 1)}
              >
                Try again
              </button>
            </div>
          )}
          {(catalogBusy || reportBusy) && (
            <div className="loading-state" role="status">
              <div className="skeleton skeleton-wide" />
              <div className="metric-grid">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div className="skeleton skeleton-card" key={n} />
                ))}
              </div>
              <p>
                <LoaderCircle className="spin" size={16} /> Loading report…
              </p>
            </div>
          )}
          {!report && !catalogBusy && !reportBusy && !error && (
            <Empty
              title="This reporting period has not been published"
              action={
                <button
                  className="btn"
                  onClick={() => {
                    setPeriod("all");
                    setAppliedRange({ start: "", end: "" });
                  }}
                >
                  Show all published periods
                </button>
              }
            >
              No approved report is available for{" "}
              {requestedRangeLabel(period, appliedRange, reportMode)}. Run that period in
              n8n, reconcile the sources and publish it, then refresh this page.
            </Empty>
          )}
          {report && !catalogBusy && !reportBusy && (
            <>
              <div className="report-meta">
                <span>
                  <FileCheck2 size={14} /> Published{" "}
                  {dateLabel(report.published_at)}
                </span>
                <span>
                  Selected: {dateLabel(report.period_start)} –{" "}
                  {dateLabel(report.period_end)}
                </span>
                <span>
                  Comparison:{" "}
                  {object(report.payload.report.reporting_config.comparison)
                    .available_by_declared_coverage === false
                    ? "Unavailable"
                    : `${dateLabel(text(object(report.payload.report.reporting_config.comparison).period_start, ""))} – ${dateLabel(text(object(report.payload.report.reporting_config.comparison).period_end, ""))}`}
                </span>
              </div>
              {search && view !== "explorer" && (
                <Panel
                  title={`Metric search · ${filteredMetrics.length} results`}
                  aside={
                    <button className="text-btn" onClick={() => setSearch("")}>
                      Clear search
                    </button>
                  }
                >
                  <div className="search-results">
                    {filteredMetrics.map((m) => (
                      <button key={m.key} onClick={() => setDetail(m)}>
                        <span>
                          {m.label}
                          <small>{departmentNames[m.department]}</small>
                        </span>
                        <strong>
                          {format(metricValue(report, m), m.format)}
                        </strong>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                    {!filteredMetrics.length && (
                      <p className="pad muted">
                        No metrics match “{search}”. Try a metric name or
                        department.
                      </p>
                    )}
                  </div>
                </Panel>
              )}

              {view !== "quality" &&
                view !== "insights" &&
                view !== "explorer" && (
                  <>
                    <div className="section-heading">
                      <h2>
                        {view === "overview"
                          ? "Performance snapshot"
                          : `${departmentNames[view as Department]} performance`}
                      </h2>
                      <button
                        className="text-btn"
                        onClick={() => setMethodOpen(true)}
                      >
                        How to read this report <CircleHelp size={14} />
                      </button>
                    </div>
                    <div
                      className={`metric-grid ${view === "overview" ? "overview-metric-grid" : ""}`}
                    >
                      {cards.map((metric) => (
                        <MetricCard
                          key={metric.key}
                          report={report}
                          metric={metric}
                          onOpen={setDetail}
                        />
                      ))}
                    </div>
                    {view === "overview" && (
                      <>
                        <BusinessPulse report={report} />
                        <BusinessContextView report={report} />
                        <ExecutiveSummary report={report} />
                      </>
                    )}
                    <div
                      className={`confidence-strip ${view === "overview" ? "overview-confidence" : ""}`}
                    >
                      <span className="confidence-icon">
                        <ShieldCheck size={20} />
                      </span>
                      <div>
                        <strong>
                          {warnings
                            ? `${warnings} data quality flags`
                            : "Data quality"}
                        </strong>
                        <p>
                          See source issues and calculation gaps for this
                          report.
                        </p>
                      </div>
                      <button
                        className="text-btn"
                        onClick={() => chooseView("quality")}
                      >
                        View data quality <ArrowRight size={16} />
                      </button>
                    </div>
                    {view === "overview" ? (
                      <div className="overview-decision-grid">
                        <RevenueDistribution
                          report={report}
                          onOpen={() => chooseView("sales")}
                        />
                        <Priorities
                          report={report}
                          onOpen={() => chooseView("insights")}
                        />
                      </div>
                    ) : (
                      <>
                        <Breakdown
                          key={view + report.run_id}
                          report={report}
                          department={view as Department}
                          onExport={exportRows}
                        />
                        <DepartmentHighlights
                          report={report}
                          department={view as Department}
                        />
                        {view === "sales" && <CompareBars report={report} />}
                      </>
                    )}
                  </>
                )}
              {view === "quality" && <Quality report={report} />}
              {view === "insights" && (
                <>
                  <ExecutiveSummary report={report} />
                  <Insights report={report} full />
                </>
              )}
              {view === "explorer" && (
                <Panel
                  title="Published metric register"
                  eyebrow={`${filteredMetrics.length} metrics · selected snapshot`}
                  aside={<Badge>Click a row for the definition</Badge>}
                >
                  <div className="table-toolbar">
                    <label className="select-label">
                      Department
                      <select
                        aria-label="Metric department"
                        value={scope}
                        onChange={(e) => {
                          setScope(e.target.value as typeof scope);
                          setPage(0);
                        }}
                      >
                        <option value="all">All departments</option>
                        {Object.entries(departmentNames).map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="select-label">
                      Sort
                      <select
                        aria-label="Sort metrics"
                        value={sort}
                        onChange={(e) => {
                          setSort(e.target.value as typeof sort);
                          setPage(0);
                        }}
                      >
                        <option value="name">Metric A–Z</option>
                        <option value="department">Department A–Z</option>
                      </select>
                    </label>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Metric</th>
                          <th>Department</th>
                          <th>Selected</th>
                          <th>Comparison</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredMetrics
                          .slice(page * 10, page * 10 + 10)
                          .map((m) => (
                            <tr key={m.key}>
                              <th scope="row">
                                <button
                                  className="metric-table-link"
                                  onClick={() => setDetail(m)}
                                >
                                  {m.label}
                                </button>
                              </th>
                              <td>{departmentNames[m.department]}</td>
                              <td>
                                {format(metricValue(report, m), m.format)}
                              </td>
                              <td>
                                {m.key === "blocked_projects" && !comparison(report, m).available
                                  ? "Historical trend unavailable"
                                  : format(
                                      metricValue(report, m, true),
                                      m.format,
                                    )}
                              </td>
                              <td>
                                <Badge
                                  tone={
                                    metricValue(report, m) === null
                                      ? "amber"
                                      : "neutral"
                                  }
                                >
                                  {text(
                                    object(metricRaw(report, m)).status,
                                    metricValue(report, m) === null
                                      ? "unavailable"
                                      : "calculated",
                                  ).replaceAll("_", " ")}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                    {!filteredMetrics.length && (
                      <p className="empty-inline">
                        No metrics match the selected filters.
                      </p>
                    )}
                  </div>
                  <div className="pagination">
                    <span>
                      {filteredMetrics.length
                        ? `${page * 10 + 1}–${Math.min(page * 10 + 10, filteredMetrics.length)}`
                        : "0"}{" "}
                      of {filteredMetrics.length} metrics
                    </span>
                    <div>
                      <button
                        className="icon-btn"
                        aria-label="Previous metric page"
                        disabled={page === 0}
                        onClick={() => setPage((p) => p - 1)}
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        className="icon-btn"
                        aria-label="Next metric page"
                        disabled={(page + 1) * 10 >= filteredMetrics.length}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  </div>
                </Panel>
              )}
              <footer className="report-footer">
                <span>
                  <Clock3 size={13} />{" "}
                  {lastChecked
                    ? `Automatic checks · Last checked ${new Date(lastChecked).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                    : "Published snapshot"}{" "}
                  · Reporting timezone UTC
                </span>
                <button onClick={() => setMethodOpen(true)}>
                  Definitions & audit trail <ArrowUpRight size={13} />
                </button>
              </footer>
            </>
          )}
        </main>
      </div>
      {toastArea}
      <Modal
        title={detail?.label ?? "Metric details"}
        open={!!detail}
        onClose={() => setDetail(null)}
      >
        {detail && report && (
          <div className="dialog-content">
            <p className="eyebrow">
              {departmentNames[detail.department]} · SELECTED PERIOD
            </p>
            <div className="detail-value">
              {format(metricValue(report, detail), detail.format)}
            </div>
            <p>{detail.description}</p>
            <dl className="detail-list">
              <div>
                <dt>Comparison</dt>
                <dd>
                  {detail.key === "blocked_projects" && !comparison(report, detail).available
                    ? "Historical trend unavailable"
                    : format(metricValue(report, detail, true), detail.format)}
                </dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  {text(
                    object(metricRaw(report, detail)).status,
                    metricValue(report, detail) === null
                      ? "unavailable"
                      : "calculated",
                  ).replaceAll("_", " ")}
                </dd>
              </div>
              {[
                "numerator",
                "denominator",
                "known_active_count",
                "uncertain_records",
                "contributing_records",
                "contributing_projects",
                "excluded_projects",
                "excluded_records",
                "known_total",
              ].map((k) => {
                const v = object(metricRaw(report, detail))[k];
                return typeof v === "number" ? (
                  <div key={k}>
                    <dt>{k.replaceAll("_", " ")}</dt>
                    <dd>{format(v)}</dd>
                  </div>
                ) : null;
              })}
            </dl>
            <p className="notice subtle">
              {detail.format === "money"
                ? "USD is a reporting assumption. No source currency conversion has been performed."
                : "Read this figure with its cohort, exclusions and source limitations."}
            </p>
          </div>
        )}
      </Modal>
      <Modal
        title="Export this reporting period"
        open={exportOpen}
        onClose={() => setExportOpen(false)}
      >
        <div className="dialog-content">
          <p className="muted">
            Download approved aggregate data for{" "}
            {report
              ? `${dateLabel(report.period_start)} – ${dateLabel(report.period_end)}`
              : "the selected snapshot"}
            . No employee-level or raw source records are included.
          </p>
          <label className="form-label">
            Export type
            <select
              aria-label="Export type"
              value={exportKind}
              onChange={(e) => setExportKind(e.target.value)}
            >
              <option value="metrics">KPI metrics · CSV</option>
              <option value="quality">Data quality findings · CSV</option>
              <option value="insights">
                Summary, risks and actions · JSON
              </option>
              <option value="report">Full approved snapshot · JSON</option>
              <option value="print">Print current view / Save as PDF</option>
            </select>
          </label>
          {["metrics", "quality"].includes(exportKind) && (
            <label className="form-label">
              Department
              <select
                aria-label="Export department"
                value={exportScope}
                onChange={(e) =>
                  setExportScope(e.target.value as typeof exportScope)
                }
              >
                <option value="all">All departments</option>
                {Object.entries(departmentNames).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p className="micro muted">
            Print uses your browser’s print dialog for the current view. CSV
            percentages use ratios (0.6 = 60%). Unavailable values remain blank
            and carry their status. JSON contains the report’s approval and
            assumptions.
          </p>
          <div className="dialog-actions">
            <button className="btn" onClick={() => setExportOpen(false)}>
              Cancel
            </button>
            <button
              className="btn primary"
              onClick={exportReport}
              disabled={!report}
            >
              <ArrowDownToLine size={16} />{" "}
              {exportKind === "print" ? "Open print dialog" : "Download export"}
            </button>
          </div>
        </div>
      </Modal>
      <Modal
        title="Reporting guide & audit trail"
        open={methodOpen}
        onClose={() => setMethodOpen(false)}
      >
        <div className="dialog-content methodology">
          <h3>Choose an existing published period</h3>
          <p>
            Filters select approved snapshots. Operators can expand System operations and AI budget and use Queue report to request a new period. The queue invokes n8n; review and publication are required before the result appears here.
          </p>
          <h3>Dates and comparisons</h3>
          <p>
            The assessment anchor is 30 June 2026, not today. Last 30 days is 31
            May–30 June; last 90 is 1 April–30 June. Dates are inclusive, in
            UTC. Comparisons use an equal preceding duration when coverage
            permits. A publication timestamp is not the reporting period.
          </p>
          <h3>Money and delivery</h3>
          <p>
            Amounts assume USD, with no conversion. Project activity uses verified history when eligible; otherwise
            inclusive date overlap is an estimate, and completed projects can also count as active.
            Recorded blocked status alone cannot establish historical trends; verified paired history can. Budget
            variance uses lifetime recorded costs for the completion cohort.
          </p>
          <h3>People and uncertainty</h3>
          <p>
            Exit date is the first inactive day. Start date is inclusive;
            opening headcount is immediately before period start. Known-subset
            headcount is not an exact total. Recorded departments do not
            reconstruct transfers or rehires.
          </p>
          {report && (
            <>
              <h3>Snapshot audit trail</h3>
              <dl className="detail-list">
                <div>
                  <dt>Run ID</dt>
                  <dd className="mono">{report.run_id}</dd>
                </div>
                <div>
                  <dt>Calculation version</dt>
                  <dd>{report.version}</dd>
                </div>
                <div>
                  <dt>Published at (UTC)</dt>
                  <dd>{report.published_at}</dd>
                </div>
                <div>
                  <dt>Reviewed by</dt>
                  <dd>{text(report.payload.review.operator)}</dd>
                </div>
                <div>
                  <dt>Review notes</dt>
                  <dd>{text(report.payload.review.reason)}</dd>
                </div>
              </dl>
            </>
          )}
          <h3>Access and privacy</h3>
          <p>
            Approved readers can view this
            company’s published aggregate reports. Sessions are kept in this
            tab’s session storage. Close the tab or sign out on shared devices.
            Exports are local downloads and remain your responsibility.
          </p>
        </div>
      </Modal>
    </div>
  );
}
