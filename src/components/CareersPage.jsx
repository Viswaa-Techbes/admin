"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { PageHeader, Card, useToast } from "./UI";
import { apiFetch, RENDER_BACKEND_URL } from "../lib/apiClient";

const STATUS_OPTIONS = [
  { value: "new", label: "New", bg: "#dbeafe", color: "#1d4ed8", border: "#bfdbfe" },
  { value: "shortlisted", label: "Shortlisted", bg: "#fef3c7", color: "#b45309", border: "#fde68a" },
  { value: "interview", label: "Interview", bg: "#ede9fe", color: "#6d28d9", border: "#ddd6fe" },
  { value: "hired", label: "Hired", bg: "#dcfce7", color: "#15803d", border: "#bbf7d0" },
  { value: "rejected", label: "Rejected", bg: "#fee2e2", color: "#b91c1c", border: "#fecaca" },
];

function getStatusStyle(status) {
  const normalized = status === "applied" ? "new" : (status || "new").toLowerCase();
  return STATUS_OPTIONS.find((s) => s.value === normalized) || STATUS_OPTIONS[0];
}

export function CareersPage() {
  const toast = useToast();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState(null);

  const loadApplications = useCallback(async () => {
    try {
      setLoading(true);
      const { payload } = await apiFetch("/api/v2/admin/careers");
      setApplications(Array.isArray(payload?.data) ? payload.data : []);
      setError("");
    } catch (err) {
      setError(err.message || "Failed to load career applications");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const handleStatusChange = async (id, newStatus) => {
    try {
      setUpdatingId(id);
      const { payload } = await apiFetch(`/api/v2/admin/careers/${id}/status`, {
        method: "PATCH",
        body: { status: newStatus },
      });
      if (payload?.success) {
        setApplications((prev) =>
          prev.map((app) => (app._id === id ? { ...app, status: newStatus } : app))
        );
        toast.show(`Status updated to ${newStatus}`, "success");
      }
    } catch (err) {
      toast.show(err.message || "Failed to update status", "error");
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredApplications = useMemo(() => {
    return applications.filter((app) => {
      const normalizedStatus = app.status === "applied" ? "new" : (app.status || "new");
      if (statusFilter !== "all" && normalizedStatus !== statusFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = (app.fullName || app.name || "").toLowerCase();
        const role = (app.role || app.roleApplied || "").toLowerCase();
        const phone = (app.phone || "").toLowerCase();
        const email = (app.email || "").toLowerCase();
        const city = (app.city || "").toLowerCase();
        if (
          !name.includes(q) &&
          !role.includes(q) &&
          !phone.includes(q) &&
          !email.includes(q) &&
          !city.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [applications, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const counts = { total: applications.length, new: 0, shortlisted: 0, interview: 0, hired: 0 };
    applications.forEach((a) => {
      const st = a.status === "applied" ? "new" : (a.status || "new");
      if (counts[st] !== undefined) counts[st] += 1;
    });
    return counts;
  }, [applications]);

  const getResumeHref = (resumeUrl) => {
    if (!resumeUrl) return "#";
    if (/^https?:\/\//i.test(resumeUrl)) return resumeUrl;
    const base = RENDER_BACKEND_URL.replace(/\/$/, "");
    return `${base}${resumeUrl.startsWith("/") ? "" : "/"}${resumeUrl}`;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <PageHeader
        title="Careers & Resumes"
        subtitle="Review job applications, download candidate resumes, and track hiring stages."
        actions={
          <button
            type="button"
            onClick={loadApplications}
            style={{
              padding: "9px 16px",
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              color: "#1e293b",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Refresh
          </button>
        }
      />

      {/* Summary Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14 }}>
        {[
          { label: "Total Applications", value: stats.total, color: "#0f172a" },
          { label: "New", value: stats.new, color: "#1d4ed8" },
          { label: "Shortlisted", value: stats.shortlisted, color: "#b45309" },
          { label: "Interview", value: stats.interview, color: "#6d28d9" },
          { label: "Hired", value: stats.hired, color: "#15803d" },
        ].map((s) => (
          <Card key={s.label} style={{ padding: "16px 18px" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              {s.label}
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: s.color, marginTop: 4 }}>{s.value}</div>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card style={{ padding: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by applicant name, role, phone, email, or city..."
            style={{
              flex: "1 1 280px",
              padding: "9px 14px",
              borderRadius: 10,
              border: "1px solid #e2e8f0",
              fontSize: 13,
              outline: "none",
            }}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              padding: "9px 14px",
              borderRadius: 10,
              border: "1px solid #e2e8f0",
              fontSize: 13,
              fontWeight: 600,
              background: "#fff",
              color: "#334155",
            }}
          >
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Applications Table */}
      <Card style={{ overflow: "hidden" }}>
        {loading ? (
          <div style={{ padding: 48, textAlign: "center", color: "#64748b", fontSize: 13 }}>
            Loading applications...
          </div>
        ) : error ? (
          <div style={{ padding: 32, textAlign: "center", color: "#b91c1c", fontSize: 13 }}>
            {error}
          </div>
        ) : filteredApplications.length === 0 ? (
          <div style={{ padding: 48, textAlign: "center", color: "#64748b", fontSize: 13 }}>
            No career applications found.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
                  {["Applicant", "Role Applied", "Contact", "Experience & City", "Resume", "Status", "Applied On"].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "13px 16px",
                        fontSize: 11,
                        fontWeight: 800,
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                        color: "#64748b",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredApplications.map((app) => {
                  const currentStatus = app.status === "applied" ? "new" : (app.status || "new");
                  const statusStyle = getStatusStyle(currentStatus);
                  const resumeHref = getResumeHref(app.resumeUrl);
                  const appliedDate = app.createdAt
                    ? new Date(app.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "—";

                  return (
                    <tr key={app._id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "14px 16px", verticalAlign: "top" }}>
                        <div style={{ fontSize: 13, fontWeight: 750, color: "#0f172a" }}>
                          {app.fullName || app.name || "Unnamed"}
                        </div>
                        {app.notes && (
                          <div style={{ fontSize: 11, color: "#64748b", marginTop: 3, maxWidth: 240 }}>
                            {app.notes}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "14px 16px", verticalAlign: "top" }}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "4px 10px",
                            borderRadius: 999,
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            border: "1px solid #bfdbfe",
                            fontSize: 11,
                            fontWeight: 700,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {app.role || app.roleApplied || "General"}
                        </span>
                      </td>
                      <td style={{ padding: "14px 16px", verticalAlign: "top", fontSize: 12, color: "#334155" }}>
                        <div style={{ fontWeight: 600 }}>{app.phone || "—"}</div>
                        <div style={{ color: "#64748b", fontSize: 11 }}>{app.email || "—"}</div>
                      </td>
                      <td style={{ padding: "14px 16px", verticalAlign: "top", fontSize: 12, color: "#334155" }}>
                        <div style={{ fontWeight: 600 }}>{app.experience || "0"} yrs</div>
                        <div style={{ color: "#64748b", fontSize: 11 }}>{app.city || "Bangalore"}</div>
                      </td>
                      <td style={{ padding: "14px 16px", verticalAlign: "top" }}>
                        {app.resumeUrl ? (
                          <a
                            href={resumeHref}
                            target="_blank"
                            rel="noreferrer"
                            download={app.resumeOriginalName || undefined}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              padding: "6px 12px",
                              borderRadius: 8,
                              background: "#0f172a",
                              color: "#ffffff",
                              fontSize: 11,
                              fontWeight: 700,
                              textDecoration: "none",
                              whiteSpace: "nowrap",
                            }}
                          >
                            View / Download Resume
                          </a>
                        ) : (
                          <span style={{ fontSize: 11, color: "#94a3b8" }}>No file</span>
                        )}
                      </td>
                      <td style={{ padding: "14px 16px", verticalAlign: "top" }}>
                        <select
                          value={currentStatus}
                          disabled={updatingId === app._id}
                          onChange={(e) => handleStatusChange(app._id, e.target.value)}
                          style={{
                            padding: "5px 10px",
                            borderRadius: 8,
                            border: `1px solid ${statusStyle.border}`,
                            background: statusStyle.bg,
                            color: statusStyle.color,
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: "pointer",
                          }}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td style={{ padding: "14px 16px", verticalAlign: "top", fontSize: 12, color: "#64748b", whiteSpace: "nowrap" }}>
                        {appliedDate}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
