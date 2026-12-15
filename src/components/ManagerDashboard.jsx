import React, { useEffect, useState } from "react";
import { Card, StatusBadge, SectionHeader, TableWrapper } from "./UI";
import * as Icons from "./Icons";
import { apiFetch } from "../lib/apiClient";

const STAT_META = [
  { key: "pendingRequests", label: "Pending Requests", icon: <Icons.BriefcaseIcon />, color: "#3b82f6", bg: "#eff6ff", target: "service-requests" },
  { key: "assignedJobs", label: "Assigned Jobs", icon: <Icons.UsersIcon />, color: "#6366f1", bg: "#eef2ff", target: "jobs" },
  { key: "inProgressJobs", label: "In Progress Jobs", icon: <Icons.WrenchIcon />, color: "#06b6d4", bg: "#ecfeff", target: "jobs" },
  { key: "completedJobs", label: "Completed Jobs", icon: <Icons.BriefcaseIcon />, color: "#10b981", bg: "#ecfdf5", target: "jobs" },
  { key: "cancelledJobs", label: "Cancelled Jobs", icon: <Icons.BellIcon />, color: "#f43f5e", bg: "#fff1f2", target: "cancellations" },
  { key: "penalties", label: "Total Penalties", icon: <Icons.BellIcon />, color: "#be123c", bg: "#ffe4e6", target: "penalties" },
];

export function DashboardPage({ onNavigate }) {
  const [data, setData] = useState(null);
  const [quickCounts, setQuickCounts] = useState({
    pendingKyc: 0,
    newQuotes: 0,
    newCareers: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        setLoading(true);
        const [dashRes, kycRes, quotesRes, careersRes] = await Promise.allSettled([
          apiFetch("/api/v2/admin/dashboard", { timeoutMs: 8000, signal: controller.signal }),
          apiFetch("/api/v2/admin/kyc?status=pending", { timeoutMs: 8000, signal: controller.signal }),
          apiFetch("/api/v2/admin/quotes", { timeoutMs: 8000, signal: controller.signal }),
          apiFetch("/api/v2/admin/careers", { timeoutMs: 8000, signal: controller.signal }),
        ]);

        if (!ignore) {
          if (dashRes.status === "fulfilled") {
            setData(dashRes.value?.data ?? dashRes.value?.payload?.data ?? null);
            setError("");
          } else {
            setError(dashRes.reason?.message || "Failed to load dashboard");
          }

          const kycList =
            kycRes.status === "fulfilled"
              ? (kycRes.value?.data ?? kycRes.value?.payload?.data ?? [])
              : [];
          const quotesList =
            quotesRes.status === "fulfilled"
              ? (quotesRes.value?.payload?.data ?? quotesRes.value?.data ?? [])
              : [];
          const careersList =
            careersRes.status === "fulfilled"
              ? (careersRes.value?.payload?.data ?? careersRes.value?.data ?? [])
              : [];

          const openQuoteStatuses = new Set([
            "quotation_requested",
            "quotation requested",
            "quotation_draft",
            "draft",
            "pending",
            "new",
          ]);
          const openCareerStatuses = new Set(["new", "pending", "applied", "submitted"]);

          setQuickCounts({
            pendingKyc: Array.isArray(kycList) ? kycList.length : 0,
            newQuotes: Array.isArray(quotesList)
              ? quotesList.filter((q) => !q.status || openQuoteStatuses.has(String(q.status).toLowerCase())).length
              : 0,
            newCareers: Array.isArray(careersList)
              ? careersList.filter((c) => !c.status || openCareerStatuses.has(String(c.status).toLowerCase())).length
              : 0,
          });
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadDashboard();
    return () => {
      ignore = true;
      controller.abort();
    };
  }, []);

  const summary = data?.summary || {};
  const recentJobs = data?.recentJobs || [];
  const liveTechnicians = data?.liveTechnicians || [];
  const pendingRequests = data?.pendingRequests || [];
  const recentReviews = data?.recentReviews || [];
  const activeAndPendingJobs =
    Number(summary.pendingRequests || 0) +
    Number(summary.assignedJobs || 0) +
    Number(summary.inProgressJobs || 0);

  const quickActionWidgets = [
    {
      label: "Today's Active / Pending Jobs",
      value: activeAndPendingJobs,
      sub: `${summary.pendingRequests || 0} pending • ${(summary.assignedJobs || 0) + (summary.inProgressJobs || 0)} active`,
      cta: "Open Work Orders →",
      target: "service-requests",
      accent: "#4f46e5",
      bg: "#eef2ff",
      border: "#c7d2fe",
    },
    {
      label: "Pending KYC Approvals",
      value: quickCounts.pendingKyc,
      sub: "Technicians awaiting verification",
      cta: "Verify KYC →",
      target: "kyc-approvals",
      accent: "#d97706",
      bg: "#fffbeb",
      border: "#fde68a",
    },
    {
      label: "New Consultation & Quote Leads",
      value: quickCounts.newQuotes,
      sub: "Open quotation & lead requests",
      cta: "Open Quotes & Leads →",
      target: "quotes",
      accent: "#059669",
      bg: "#ecfdf5",
      border: "#a7f3d0",
    },
    {
      label: "New Career Applications",
      value: quickCounts.newCareers,
      sub: "Resumes & applicant submissions",
      cta: "Review Careers →",
      target: "careers",
      accent: "#0284c7",
      bg: "#f0f9ff",
      border: "#bae6fd",
    },
  ];

  return (
    <div>
      {/* Command Dashboard Quick Actions Header */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 18, background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "14px 20px" }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800, color: "#0f172a" }}>Command Dashboard</div>
          <div style={{ fontSize: 12, color: "#64748b" }}>Unified operations overview across bookings, field technicians, inventory & finance</div>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" onClick={() => onNavigate?.("service-requests")} style={{ border: "none", borderRadius: 10, background: "#4f46e5", color: "#fff", fontWeight: 700, fontSize: 12.5, padding: "9px 14px", cursor: "pointer" }}>
            + Create Work Order
          </button>
          <button type="button" onClick={() => onNavigate?.("members")} style={{ border: "1px solid #cbd5e1", borderRadius: 10, background: "#fff", color: "#0f172a", fontWeight: 700, fontSize: 12.5, padding: "9px 14px", cursor: "pointer" }}>
            + Register Employee
          </button>
          <button type="button" onClick={() => onNavigate?.("inventory")} style={{ border: "1px solid #cbd5e1", borderRadius: 10, background: "#fff", color: "#0f172a", fontWeight: 700, fontSize: 12.5, padding: "9px 14px", cursor: "pointer" }}>
            + Add Inventory
          </button>
          <button type="button" onClick={() => onNavigate?.("expenses")} style={{ border: "1px solid #fde68a", borderRadius: 10, background: "#fffbeb", color: "#b45309", fontWeight: 700, fontSize: 12.5, padding: "9px 14px", cursor: "pointer" }}>
            Review Expenses
          </button>
        </div>
      </div>

      {/* Quick-Action Summary Widgets */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 14, marginBottom: 16 }}>
        {quickActionWidgets.map((w) => (
          <button
            key={w.label}
            type="button"
            onClick={() => onNavigate?.(w.target)}
            style={{
              border: `1px solid ${w.border}`,
              background: "#ffffff",
              borderRadius: 14,
              padding: "16px 18px",
              cursor: "pointer",
              textAlign: "left",
              transition: "transform 0.15s ease, box-shadow 0.15s ease",
              boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = "0 8px 20px rgba(15,23,42,0.08)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "none";
              e.currentTarget.style.boxShadow = "0 1px 2px rgba(15,23,42,0.04)";
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: "#475569" }}>{w.label}</span>
              <span style={{ fontSize: 10, fontWeight: 800, padding: "3px 8px", borderRadius: 999, background: w.bg, color: w.accent }}>
                ACTION
              </span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, color: "#0f172a", lineHeight: 1.1, marginBottom: 4 }}>
              {loading ? "..." : w.value}
            </div>
            <div style={{ fontSize: 11.5, color: "#64748b", marginBottom: 8 }}>{w.sub}</div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: w.accent }}>{w.cta}</div>
          </button>
        ))}
      </div>

      {/* High-Level Business & Conversion Metrics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 16 }}>
        <Card style={{ padding: 18, border: "1px solid #e2e8f0", background: "linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)", color: "#fff" }}>
          <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.85, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>Authoritative Total Revenue</div>
          <div style={{ fontSize: 26, fontWeight: 900, marginBottom: 4 }}>
            {loading ? "..." : `₹${Number(summary.totalRevenue || 0).toLocaleString("en-IN")}`}
          </div>
          <div style={{ fontSize: 11, opacity: 0.8 }}>From all completed & verified bookings</div>
        </Card>

        <button
          type="button"
          onClick={() => onNavigate?.("quotes")}
          style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer", textAlign: "left" }}
        >
          <Card style={{ padding: 18, border: "1px solid #e2e8f0", height: "100%" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Quotations Pipeline</div>
              <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 6px", borderRadius: 6, background: "#ecfdf5", color: "#166534" }}>
                {summary.quoteConversionRate || 0}% Converted
              </span>
            </div>
            <div style={{ fontSize: 24, fontWeight: 900, color: "#0f172a", marginBottom: 4 }}>
              {loading ? "..." : `${summary.quotesAccepted || 0} / ${summary.totalQuotes || 0}`}
            </div>
            <div style={{ fontSize: 11, color: "#64748b" }}>
              Pipeline Value: ₹{Number(summary.quotePipelineValue || 0).toLocaleString("en-IN")}
            </div>
          </Card>
        </button>

        <Card style={{ padding: 18, border: "1px solid #e2e8f0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Customer Conversion</div>
            <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 6px", borderRadius: 6, background: "#eff6ff", color: "#1d4ed8" }}>
              {summary.customerConversionRate || 0}%
            </span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 900, color: "#0f172a", marginBottom: 4 }}>
            {loading ? "..." : `${summary.clientsWithBookingsCount || 0} / ${summary.totalClients || 0}`}
          </div>
          <div style={{ fontSize: 11, color: "#64748b" }}>Registered clients with confirmed jobs</div>
        </Card>

        <Card style={{ padding: 18, border: "1px solid #e2e8f0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Technician Performance</div>
            <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 6px", borderRadius: 6, background: "#fef3c7", color: "#b45309" }}>
              ★ {summary.averageTechnicianRating || "5.0"}
            </span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 900, color: "#0f172a", marginBottom: 4 }}>
            {loading ? "..." : `${summary.bookingCompletionRate || 0}%`}
          </div>
          <div style={{ fontSize: 11, color: "#64748b" }}>Overall booking completion rate</div>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 14, marginBottom: 20 }}>
        {STAT_META.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onNavigate?.(item.target)}
            style={{ display: "block", width: "100%", border: "none", background: "transparent", padding: 0, cursor: "pointer", textAlign: "left" }}
          >
          <Card style={{ padding: 18, border: "1px solid #e2e8f0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div style={{ width: 38, height: 38, borderRadius: 11, background: item.bg, color: item.color, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {item.icon}
              </div>
              <div style={{ padding: "4px 8px", borderRadius: 8, background: "#f8fafc", fontSize: 10, fontWeight: 700, color: "#64748b" }}>LIVE</div>
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: "#0f172a", marginBottom: 2 }}>
              {loading ? "..." : item.money ? `₹${Number(summary[item.key] || 0).toLocaleString("en-IN")}` : summary[item.key] ?? 0}
            </div>
            <div style={{ fontSize: 13, color: "#475569", fontWeight: 700 }}>{item.label}</div>
          </Card>
          </button>
        ))}
      </div>

      {error ? <Card style={{ padding: 20, marginBottom: 16, color: "#b91c1c" }}>{error}</Card> : null}

      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 16, marginBottom: 16 }}>
        <Card style={{ padding: 20 }}>
          <SectionHeader title="Manager Actions" />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
            <ActionCard title="Completion Requests" subtitle={`${pendingRequests.length} projects are waiting for approval`} color="#8b5cf6" onClick={() => onNavigate?.("requests")} />
            <ActionCard title="Assign New Project" subtitle="Create and dispatch a service request" color="#1d4ed8" onClick={() => onNavigate?.("jobs")} />
            <ActionCard title="Payment Requests" subtitle={`${data?.paymentRequests?.length || 0} payments are waiting for confirmation`} color="#0f766e" onClick={() => onNavigate?.("payments")} />
            <ActionCard title="Technician Reviews" subtitle={`${recentReviews.length} latest feedback entries`} color="#f59e0b" onClick={() => onNavigate?.("reviews")} />
          </div>
        </Card>

        <Card style={{ padding: 20 }}>
          <SectionHeader title="Live Tracking Snapshot" action="Tracking" onAction={() => onNavigate?.("tracking")} />
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {(liveTechnicians.length ? liveTechnicians : [{ id: "empty", name: "No technicians online", status: "Offline", specialty: "Waiting for field updates" }]).slice(0, 5).map((tech) => (
              <button key={tech.id} type="button" onClick={() => onNavigate?.("tracking")} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px", borderRadius: 14, background: "#f8fafc", border: "1px solid #e2e8f0", cursor: "pointer", textAlign: "left" }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{tech.name}</div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>{tech.specialty || tech.email || "Technician"}</div>
                </div>
                <StatusBadge status={tech.status} />
              </button>
            ))}
          </div>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.25fr 1fr", gap: 16 }}>
        <Card style={{ padding: 20 }}>
          <SectionHeader title="Recent Service Requests" action="Projects" onAction={() => onNavigate?.("jobs")} />
          <TableWrapper
            headers={["Customer", "Service", "Technician", "Status", "Created"]}
            rows={recentJobs.map((job) => (
              <tr key={job.id} onClick={() => onNavigate?.("jobs")} style={{ borderBottom: "1px solid #f8fafc", cursor: "pointer" }}>
                <td style={TD_STYLE}>
                  <div style={{ fontWeight: 700, color: "#0f172a" }}>{job.customerName || "Client"}</div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>{job.location}</div>
                </td>
                <td style={TD_STYLE}>{job.title}</td>
                <td style={TD_STYLE}>{job.technicianName || "Unassigned"}</td>
                <td style={TD_STYLE}><StatusBadge status={job.status} /></td>
                <td style={TD_STYLE}>{formatDate(job.createdAt)}</td>
              </tr>
            ))}
          />
          {!loading && recentJobs.length === 0 ? <EmptyText text="No service requests available yet." /> : null}
        </Card>

        <Card style={{ padding: 20 }}>
          <SectionHeader title="Recent Reviews" action="Reviews" onAction={() => onNavigate?.("reviews")} />
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {recentReviews.length ? recentReviews.slice(0, 5).map((review) => (
              <button key={review.id} type="button" onClick={() => onNavigate?.("reviews")} style={{ padding: "14px 16px", borderRadius: 14, background: "#fff7ed", border: "1px solid #fed7aa", cursor: "pointer", textAlign: "left" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#9a3412" }}>{review.technicianName}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#ea580c" }}>{review.rating}/5</div>
                </div>
                <div style={{ fontSize: 12, color: "#7c2d12", marginBottom: 4 }}>{review.comment || "No written feedback"}</div>
                <div style={{ fontSize: 11, color: "#9a3412" }}>{review.clientName || "Anonymous"} • {formatDate(review.createdAt)}</div>
              </button>
            )) : <EmptyText text="No review activity yet." />}
          </div>
        </Card>
      </div>
    </div>
  );
}

function ActionCard({ title, subtitle, color, onClick }) {
  return (
    <button onClick={onClick} style={{ border: "1px solid #e2e8f0", borderRadius: 18, background: "#fff", padding: 18, cursor: "pointer", textAlign: "left", boxShadow: "0 4px 12px rgba(15,23,42,0.04)" }}>
      <div style={{ width: 40, height: 40, borderRadius: 12, background: `${color}15`, color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, marginBottom: 12 }}>
        GO
      </div>
      <div style={{ fontSize: 15, fontWeight: 800, color: "#0f172a", marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 12, color: "#64748b", lineHeight: 1.5 }}>{subtitle}</div>
    </button>
  );
}

function EmptyText({ text }) {
  return <div style={{ paddingTop: 16, fontSize: 12, color: "#94a3b8" }}>{text}</div>;
}

function formatDate(value) {
  if (!value) {
    return "—";
  }

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const TD_STYLE = { padding: "12px 14px", fontSize: 12.5, color: "#475569", verticalAlign: "top" };
