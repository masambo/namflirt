import { createFileRoute, Link } from "@tanstack/react-router";
import { useDeferredValue, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  Activity,
  BadgeCheck,
  Check,
  ChevronRight,
  CircleAlert,
  Crown,
  Flag,
  HeartHandshake,
  LoaderCircle,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
  UsersRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { MemberActions } from "@/components/admin/MemberActions";
import { VerificationQueue } from "@/components/admin/VerificationQueue";
import {
  filterAndSortMembers,
  type MemberFilter,
  type MemberSort,
} from "../../../shared/adminMembers";
export const Route = createFileRoute("/_authenticated/admin")({ component: AdminDashboard });

type AdminTab = "overview" | "members" | "reports" | "verifications";
type MemberStatus = "active" | "suspended" | "deleted";
type MemberPlan = "free" | "premium" | "vip";

interface AdminMember {
  _id: string;
  _creationTime: number;
  displayName: string;
  email?: string;
  photo?: string;
  town?: string;
  region?: string;
  completed: boolean;
  verified: boolean;
  plan: MemberPlan;
  status: MemberStatus;
  moderationNote?: string;
  lastActive: number;
  reportCount: number;
}

interface AdminOverview {
  metrics: {
    members: number;
    completed: number;
    newThisWeek: number;
    activeNow: number;
    activeToday: number;
    mutualMatches: number;
    conversations: number;
    messages: number;
    openReports: number;
    suspended: number;
    verified: number;
    demoProfiles: number;
  };
  plans: Record<MemberPlan, number>;
  activity: Array<{ date: string; members: number; messages: number }>;
  recentMembers: AdminMember[];
}

interface AdminReport {
  _id: string;
  reason: string;
  details?: string;
  postId?: string;
  postPhotoUrl?: string | null;
  postRemoved?: boolean;
  status: "open" | "resolved" | "dismissed";
  createdAt: number;
  resolvedAt?: number;
  reporter: AdminMember;
  reported: AdminMember;
}

const tabs: Array<{ id: AdminTab; label: string; Icon: typeof Activity }> = [
  { id: "overview", label: "Overview", Icon: Activity },
  { id: "members", label: "Members", Icon: UsersRound },
  { id: "reports", label: "Reports", Icon: Flag },
  { id: "verifications", label: "Verifications", Icon: BadgeCheck },
];

function AdminDashboard() {
  const [tab, setTab] = useState<AdminTab>("overview");
  const access = useQuery(api.admin.access, {}) as { isAdmin: boolean; email?: string } | undefined;

  if (access === undefined) return <AdminLoading />;
  if (!access.isAdmin) return <AdminDenied />;

  return (
    <main className="min-h-screen bg-[#10100f] pb-24 lg:pb-10">
      <header className="border-b border-white/8 bg-[#131311]">
        <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-7 lg:px-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase text-white/40">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Operations
              </div>
              <h1 className="mt-1.5 text-2xl font-semibold sm:text-3xl">Admin dashboard</h1>
            </div>
            <div className="flex items-center gap-2 rounded-md border border-white/8 bg-white/[.025] px-3 py-2 text-xs text-white/45">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {access.email}
            </div>
          </div>
          <nav className="mt-5 flex gap-1 overflow-x-auto" aria-label="Admin sections">
            {tabs.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-md px-3.5 text-xs font-semibold transition ${
                  tab === id
                    ? "bg-white text-black"
                    : "text-white/45 hover:bg-white/[.05] hover:text-white"
                }`}
                aria-current={tab === id ? "page" : undefined}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-7 lg:px-10 lg:py-8">
        {tab === "overview" ? <Overview /> : null}
        {tab === "members" ? <Members /> : null}
        {tab === "reports" ? <Reports /> : null}
        {tab === "verifications" ? <VerificationQueue /> : null}
      </div>
    </main>
  );
}

function Overview() {
  const overview = useQuery(api.admin.overview, {}) as AdminOverview | undefined;
  if (!overview) return <SectionLoading label="Loading activity" />;
  const { metrics } = overview;

  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Members"
          value={metrics.members}
          detail={`+${metrics.newThisWeek} this week`}
          Icon={UsersRound}
          tone="neutral"
        />
        <Metric
          label="Active today"
          value={metrics.activeToday}
          detail={`${metrics.activeNow} online now`}
          Icon={Activity}
          tone="green"
        />
        <Metric
          label="Mutual matches"
          value={metrics.mutualMatches}
          detail={`${metrics.conversations} conversations`}
          Icon={HeartHandshake}
          tone="pink"
        />
        <Metric
          label="Open reports"
          value={metrics.openReports}
          detail={`${metrics.suspended} suspended`}
          Icon={Flag}
          tone={metrics.openReports ? "amber" : "neutral"}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.65fr_1fr]">
        <div className="admin-panel p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="admin-label">Seven-day activity</p>
              <h2 className="mt-1 text-lg font-semibold">Messages and new members</h2>
            </div>
            <MessageCircle className="h-4 w-4 text-white/25" />
          </div>
          <ActivityChart data={overview.activity} />
        </div>
        <div className="admin-panel p-5 sm:p-6">
          <p className="admin-label">Membership</p>
          <h2 className="mt-1 text-lg font-semibold">Plan distribution</h2>
          <div className="mt-6 space-y-5">
            <PlanRow
              label="Free"
              count={overview.plans.free}
              total={metrics.members}
              color="bg-white/35"
            />
            <PlanRow
              label="Premium"
              count={overview.plans.premium}
              total={metrics.members}
              color="bg-pink-400"
            />
            <PlanRow
              label="VIP"
              count={overview.plans.vip}
              total={metrics.members}
              color="bg-amber-300"
            />
          </div>
          <div className="mt-7 grid grid-cols-2 border-t border-white/8 pt-5">
            <SmallStat label="Verified" value={metrics.verified} />
            <SmallStat label="Complete" value={metrics.completed} />
          </div>
        </div>
      </section>

      <section className="admin-panel overflow-hidden">
        <SectionHeader label="Member activity" title="Recently joined" />
        <MemberTable members={overview.recentMembers} />
      </section>
    </div>
  );
}

function Members() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | MemberStatus>("all");
  const [plan, setPlan] = useState<"all" | MemberPlan>("all");
  const [verification, setVerification] = useState<MemberFilter>("all");
  const [completion, setCompletion] = useState<MemberFilter>("all");
  const [email, setEmail] = useState<MemberFilter>("all");
  const [sort, setSort] = useState<MemberSort>("newest");
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(search);
  const members = useQuery(api.admin.members, {
    search: deferredSearch || undefined,
    status,
    plan,
  }) as AdminMember[] | undefined;
  const filtered = filterAndSortMembers(members ?? [], { verification, completion, email, sort });
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleMembers = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const hasFilters = Boolean(
    search ||
    status !== "all" ||
    plan !== "all" ||
    verification !== "all" ||
    completion !== "all" ||
    email !== "all",
  );

  function resetFilters() {
    setSearch("");
    setStatus("all");
    setPlan("all");
    setVerification("all");
    setCompletion("all");
    setEmail("all");
    setPage(1);
  }

  return (
    <section className="admin-panel overflow-hidden">
      <div className="border-b border-white/8 p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="admin-label">Directory</p>
            <h2 className="mt-1 text-lg font-semibold">Member management</h2>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <label className="relative min-w-0 sm:w-72 sm:self-end">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/30" />
              <span className="sr-only">Search members</span>
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search name, email, town or region"
                className="admin-input w-full pl-9"
              />
            </label>
            <FilterSelect
              label="Status"
              value={status}
              onChange={(value) => {
                setStatus(value as typeof status);
                setPage(1);
              }}
              options={[{ value: "all", label: "All statuses" }, "active", "suspended"]}
            />
            <FilterSelect
              label="Plan"
              value={plan}
              onChange={(value) => {
                setPlan(value as typeof plan);
                setPage(1);
              }}
              options={[{ value: "all", label: "All plans" }, "free", "premium", "vip"]}
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <FilterSelect
            label="Verification"
            value={verification}
            onChange={(value) => {
              setVerification(value as MemberFilter);
              setPage(1);
            }}
            options={[
              { value: "all", label: "All verification" },
              { value: "yes", label: "Verified" },
              { value: "no", label: "Unverified" },
            ]}
          />
          <FilterSelect
            label="Profile completion"
            value={completion}
            onChange={(value) => {
              setCompletion(value as MemberFilter);
              setPage(1);
            }}
            options={[
              { value: "all", label: "All profiles" },
              { value: "yes", label: "Complete" },
              { value: "no", label: "Incomplete" },
            ]}
          />
          <FilterSelect
            label="Email address"
            value={email}
            onChange={(value) => {
              setEmail(value as MemberFilter);
              setPage(1);
            }}
            options={[
              { value: "all", label: "All email addresses" },
              { value: "yes", label: "Has email" },
              { value: "no", label: "Missing email" },
            ]}
          />
          <FilterSelect
            label="Sort by"
            value={sort}
            onChange={(value) => {
              setSort(value as MemberSort);
              setPage(1);
            }}
            options={[
              { value: "newest", label: "Newest first" },
              { value: "oldest", label: "Oldest first" },
              { value: "name-asc", label: "Name A–Z" },
              { value: "name-desc", label: "Name Z–A" },
              { value: "last-active", label: "Recently active" },
              { value: "reports", label: "Most reports" },
            ]}
          />
          {hasFilters ? (
            <button type="button" onClick={resetFilters} className="admin-button-secondary">
              Clear filters
            </button>
          ) : null}
        </div>
        {members !== undefined ? (
          <p className="mt-4 text-xs text-white/45" role="status">
            {filtered.length} matching {filtered.length === 1 ? "member" : "members"}
          </p>
        ) : null}
      </div>
      {members === undefined ? <SectionLoading label="Loading members" /> : null}
      {members !== undefined && filtered.length > 0 ? (
        <MemberTable members={visibleMembers} />
      ) : null}
      {members !== undefined && pageCount > 1 ? (
        <nav
          aria-label="Member pages"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 p-4"
        >
          <p className="text-xs text-white/45">
            {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filtered.length)}{" "}
            of {filtered.length} members · Page {currentPage} of {pageCount}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="admin-button-secondary disabled:cursor-not-allowed disabled:opacity-40"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="admin-button-secondary disabled:cursor-not-allowed disabled:opacity-40"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </button>
          </div>
        </nav>
      ) : null}
      {members && !filtered.length ? (
        <EmptyState
          Icon={Search}
          title="No members found"
          copy="Try a different search or filter."
        />
      ) : null}
    </section>
  );
}

function Reports() {
  const [status, setStatus] = useState<"all" | "open" | "resolved" | "dismissed">("open");
  const reports = useQuery(api.admin.reports, { status }) as AdminReport[] | undefined;
  const resolveReport = useMutation(api.admin.resolveReport);
  const removePost = useMutation(api.admin.removePost);

  async function updateReport(reportId: string, next: "resolved" | "dismissed") {
    try {
      await resolveReport({ reportId, status: next });
      toast.success(next === "resolved" ? "Report resolved." : "Report dismissed.");
    } catch (error) {
      toast.error("Report not updated", { description: errorMessage(error) });
    }
  }

  return (
    <section className="admin-panel overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-white/8 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <p className="admin-label">Safety queue</p>
          <h2 className="mt-1 text-lg font-semibold">Member reports</h2>
        </div>
        <FilterSelect
          label="Report status"
          value={status}
          onChange={(value) => setStatus(value as typeof status)}
          options={["open", "resolved", "dismissed", "all"]}
        />
      </div>
      {reports === undefined ? <SectionLoading label="Loading reports" /> : null}
      {reports?.length ? (
        <div className="divide-y divide-white/8">
          {reports.map((report) => (
            <article
              key={report._id}
              className="grid gap-5 p-4 sm:p-5 xl:grid-cols-[1.1fr_1fr_auto] xl:items-center"
            >
              <div className="flex min-w-0 gap-3">
                <Avatar member={report.reported} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold">{report.reported.displayName}</p>
                    <StatusBadge status={report.status} />
                  </div>
                  <p className="mt-1 text-xs text-white/40">
                    Reported by {report.reporter.displayName} · {formatDate(report.createdAt)}
                  </p>
                  <p className="mt-2 text-xs font-semibold capitalize text-amber-200">
                    {reasonLabel(report.reason)}
                  </p>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-white/55">
                {report.details || "No additional details were provided."}
                {report.postPhotoUrl && <img src={report.postPhotoUrl} alt="Reported post attachment" loading="lazy" className="mt-2 max-h-60 rounded-lg object-contain" />}
              </p>
              {report.status === "open" ? (
                <div className="flex gap-2 xl:justify-end">
                  <button
                    onClick={() => void updateReport(report._id, "dismissed")}
                    className="admin-button-secondary"
                  >
                    <X className="h-3.5 w-3.5" /> Dismiss
                  </button>
                  <button
                    onClick={() => void updateReport(report._id, "resolved")}
                    className="admin-button-primary"
                  >
                    <Check className="h-3.5 w-3.5" /> Resolve
                  </button>
                  {report.postId && !report.postRemoved ? (
                    <button
                      onClick={() => void removePost({ postId: report.postId })}
                      className="admin-button-secondary"
                    >
                      Remove post
                    </button>
                  ) : null}
                </div>
              ) : (
                <p className="text-right text-xs text-white/30">
                  Closed {report.resolvedAt ? formatDate(report.resolvedAt) : ""}
                </p>
              )}
            </article>
          ))}
        </div>
      ) : null}
      {reports && !reports.length ? (
        <EmptyState
          Icon={ShieldCheck}
          title="Queue is clear"
          copy="There are no reports in this view."
        />
      ) : null}
    </section>
  );
}

function MemberTable({ members }: { members: AdminMember[] }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[780px] text-left">
          <thead className="border-b border-white/8 bg-white/[.018] text-[10px] font-semibold uppercase text-white/30">
            <tr>
              <th className="px-5 py-3">Member</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3">Last active</th>
              <th className="px-4 py-3">Reports</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8">
            {members.map((member) => (
              <tr key={member._id} className="transition hover:bg-white/[.018]">
                <td className="px-5 py-3.5">
                  <MemberIdentity member={member} />
                </td>
                <td className="px-4 py-3.5">
                  <StatusBadge status={member.status} />
                </td>
                <td className="px-4 py-3.5">
                  <PlanBadge plan={member.plan} />
                </td>
                <td className="px-4 py-3.5 text-xs text-white/45">
                  {formatDate(member._creationTime)}
                </td>
                <td className="px-4 py-3.5 text-xs text-white/45">
                  {relativeTime(member.lastActive)}
                </td>
                <td className="px-4 py-3.5 text-xs text-white/45">{member.reportCount || "—"}</td>
                <td className="px-5 py-3.5 text-right">
                  <MemberActions member={member} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="divide-y divide-white/8 md:hidden">
        {members.map((member) => (
          <div key={member._id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <MemberIdentity member={member} />
              <MemberActions member={member} />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-white/35">
              <StatusBadge status={member.status} />
              <PlanBadge plan={member.plan} />
              <span>Joined {formatDate(member._creationTime)}</span>
              <span>Active {relativeTime(member.lastActive)}</span>
              {member.reportCount ? (
                <span className="text-amber-200">{member.reportCount} reports</span>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function Metric({
  label,
  value,
  detail,
  Icon,
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  Icon: typeof Activity;
  tone: "neutral" | "green" | "pink" | "amber";
}) {
  const tones = {
    neutral: "bg-white/[.05] text-white/55",
    green: "bg-emerald-400/10 text-emerald-300",
    pink: "bg-pink-400/10 text-pink-300",
    amber: "bg-amber-300/10 text-amber-200",
  };
  return (
    <div className="admin-panel p-5">
      <div className="flex items-center justify-between">
        <p className="admin-label">{label}</p>
        <span className={`grid h-8 w-8 place-items-center rounded-md ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-4 text-3xl font-semibold tabular-nums">{value.toLocaleString()}</p>
      <p className="mt-1 text-xs text-white/35">{detail}</p>
    </div>
  );
}

function ActivityChart({ data }: { data: AdminOverview["activity"] }) {
  const max = Math.max(1, ...data.map((item) => item.messages));
  return (
    <div className="mt-8 grid h-48 grid-cols-7 items-end gap-2 sm:gap-4">
      {data.map((item) => (
        <div key={item.date} className="flex h-full min-w-0 flex-col justify-end">
          <div className="group relative mx-auto flex h-[150px] w-full max-w-9 items-end rounded-sm bg-white/[.025]">
            <div
              className="w-full rounded-sm bg-pink-400/80 transition group-hover:bg-pink-300"
              style={{ height: `${Math.max(4, (item.messages / max) * 100)}%` }}
            />
            <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-white px-1.5 py-1 text-[10px] font-semibold text-black group-hover:block">
              {item.messages} messages
            </span>
          </div>
          <p className="mt-2 truncate text-center text-[10px] text-white/30">
            {new Intl.DateTimeFormat("en", { weekday: "short" }).format(
              new Date(`${item.date}T12:00:00`),
            )}
          </p>
        </div>
      ))}
    </div>
  );
}

function PlanRow({
  label,
  count,
  total,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const width = total ? (count / total) * 100 : 0;
  return (
    <div>
      <div className="mb-2 flex justify-between text-xs">
        <span className="text-white/55">{label}</span>
        <span className="font-semibold tabular-nums">{count}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/[.05]">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
function SmallStat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-[10px] uppercase text-white/30">{label}</p>
    </div>
  );
}
function SectionHeader({ label, title }: { label: string; title: string }) {
  return (
    <div className="border-b border-white/8 p-5">
      <p className="admin-label">{label}</p>
      <h2 className="mt-1 text-lg font-semibold">{title}</h2>
    </div>
  );
}
function MemberIdentity({ member }: { member: AdminMember }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar member={member} />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-sm font-semibold">{member.displayName}</p>
          {member.verified ? <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-pink-400" /> : null}
        </div>
        <p className="mt-0.5 truncate text-xs text-white/35">
          {member.email ||
            [member.town, member.region].filter(Boolean).join(", ") ||
            "Profile incomplete"}
        </p>
      </div>
    </div>
  );
}
function Avatar({ member }: { member: AdminMember }) {
  return member.photo ? (
    <img src={member.photo} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[.06] text-xs font-semibold text-white/55">
      {member.displayName.slice(0, 1).toUpperCase()}
    </span>
  );
}
function StatusBadge({ status }: { status: string }) {
  const active = status === "active" || status === "resolved";
  const open = status === "open";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${active ? "bg-emerald-400/8 text-emerald-300" : open ? "bg-amber-300/10 text-amber-200" : status === "suspended" ? "bg-red-400/10 text-red-300" : "bg-white/[.05] text-white/40"}`}
    >
      <span className="h-1 w-1 rounded-full bg-current" />
      {status}
    </span>
  );
}
function PlanBadge({ plan }: { plan: MemberPlan }) {
  return (
    <span
      className={`text-xs font-semibold capitalize ${plan === "vip" ? "text-amber-200" : plan === "premium" ? "text-pink-300" : "text-white/40"}`}
    >
      {plan}
    </span>
  );
}
function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<string | { value: string; label: string }>;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-xs text-white/45">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="admin-input min-w-32 capitalize"
      >
        {options.map((option) => (
          <option
            key={typeof option === "string" ? option : option.value}
            value={typeof option === "string" ? option : option.value}
            className="bg-[#191917] capitalize text-white"
          >
            {typeof option === "string" ? option : option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
function EmptyState({ Icon, title, copy }: { Icon: typeof Search; title: string; copy: string }) {
  return (
    <div className="grid min-h-72 place-items-center p-8 text-center">
      <div>
        <span className="mx-auto grid h-10 w-10 place-items-center rounded-md bg-white/[.04] text-white/30">
          <Icon className="h-4 w-4" />
        </span>
        <h3 className="mt-4 text-sm font-semibold">{title}</h3>
        <p className="mt-1 text-xs text-white/35">{copy}</p>
      </div>
    </div>
  );
}
function SectionLoading({ label }: { label: string }) {
  return (
    <div className="grid min-h-64 place-items-center">
      <div className="flex items-center gap-2 text-xs text-white/35">
        <LoaderCircle className="h-4 w-4 animate-spin" />
        {label}
      </div>
    </div>
  );
}
function AdminLoading() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#10100f]">
      <LoaderCircle className="h-5 w-5 animate-spin text-pink-400" />
    </main>
  );
}
function AdminDenied() {
  return (
    <main className="grid min-h-[75vh] place-items-center px-6 text-center">
      <div>
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-md bg-white/[.04] text-white/35">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <p className="admin-label mt-5">Restricted area</p>
        <h1 className="mt-2 text-2xl font-semibold">Admin access required</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-white/40">
          This area is only available to authorized namflirt. team members.
        </p>
        <Link to="/board" className="admin-button-primary mt-6">
          Return to discover <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </main>
  );
}
function relativeTime(time: number) {
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60_000));
  if (minutes < 2) return "now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
function formatDate(time: number) {
  return new Intl.DateTimeFormat("en-NA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(time);
}
function reasonLabel(reason: string) {
  return (
    (
      {
        fake_profile: "Fake profile",
        harassment: "Harassment",
        spam: "Spam",
        inappropriate: "Inappropriate content",
        other: "Other concern",
      } as Record<string, string>
    )[reason] ?? reason
  );
}
