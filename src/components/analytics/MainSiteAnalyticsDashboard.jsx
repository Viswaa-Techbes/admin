"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, PageHeader, SectionHeader, TableWrapper, ActionBtn } from "../UI";
import { apiFetch } from "../../lib/apiClient";

const RANGE_OPTIONS = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "all", label: "All Time" },
];

const DEVICE_COLORS = {
  Mobile: "#6366f1",
  Desktop: "#06b6d4",
  Tablet: "#10b981",
  Unknown: "#94a3b8",
};

function formatRelativeTime(isoDate) {
  if (!isoDate) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 15) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function formatReferrer(ref) {
  if (!ref) return "Direct";
  try {
    const url = new URL(ref);
    return url.hostname.replace(/^www\./, "") || "Direct";
  } catch {
    return ref.slice(0, 32);
  }
}

export default function MainSiteAnalyticsDashboard() {
  const [range, setRange] = useState("7d");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async (selectedRange, isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError("");
      const { payload } = await apiFetch(`/api/v2/admin/analytics/main?range=${encodeURIComponent(selectedRange)}`);
      setData(payload.data || payload);
    } catch (err) {
      setError(err.message || "Failed to load main site analytics");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(range, false);
  }, [range, loadAnalytics]);

  const kpis = data?.kpis || {
    totalPageViews: 0,
    uniqueVisitors: 0,
    liveActiveVisitors: 0,
    topCity: "N/A",
    mobileSharePercent: 0,
  };
  const locations = data?.locations || [];
  const dailyTrend = data?.dailyTrend || [];
  const topPages = data?.topPages || [];
  const devices = data?.devices || [];
  const browsers = data?.browsers || [];
  const recentVisitors = data?.recentVisitors || [];

  const maxLocationViews = Math.max(1, ...locations.map((l) => l.pageViews || 0));
  const maxPageViews = Math.max(1, ...topPages.map((p) => p.views || 0));

  return (
    <div className="reports-container" style={{ display: "grid", gap: 20 }}>
      <PageHeader
        title="Main Website Visitor & Location Analytics"
        subtitle="Self-hosted real-time traffic, city/state geo-location & device insights for techbes.co.in"
        actions={
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div
              style={{
                display: "inline-flex",
                background: "#f1f5f9",
                padding: 4,
                borderRadius: 12,
                border: "1px solid #e2e8f0",
                gap: 4,
              }}
            >
              {RANGE_OPTIONS.map((opt) => {
                const active = range === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setRange(opt.key)}
                    style={{
                      padding: "7px 14px",
                      borderRadius: 9,
                      border: "none",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                      background: active ? "#ffffff" : "transparent",
                      color: active ? "#4f46e5" : "#64748b",
                      boxShadow: active ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <ActionBtn
              label={refreshing ? "Refreshing..." : "Refresh"}
              primary
              onClick={() => loadAnalytics(range, true)}
            />
          </div>
        }
      />

      {error && (
        <Card style={{ padding: 20, borderColor: "#fecaca", background: "#fef2f2" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div style={{ color: "#b91c1c", fontSize: 14, fontWeight: 600 }}>{error}</div>
            <ActionBtn label="Retry" onClick={() => loadAnalytics(range, true)} />
          </div>
        </Card>
      )}

      {loading && !data ? (
        <Card style={{ padding: 40, textAlign: "center", color: "#64748b", fontSize: 14 }}>
          Loading visitor & geo-location analytics...
        </Card>
      ) : (
        <>
          {/* KPI Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 16 }}>
            <Card style={{ padding: 20 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: ".04em" }}>
                  Live Visitors (15m)
                </span>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    background: "#10b981",
                    boxShadow: "0 0 0 4px rgba(16, 185, 129, 0.2)",
                  }}
                />
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, color: "#0f172a", marginTop: 8 }}>
                {kpis.liveActiveVisitors ?? 0}
              </div>
              <div style={{ fontSize: 12, color: "#10b981", fontWeight: 600, marginTop: 4 }}>
                Active right now
              </div>
            </Card>

            <Card style={{ padding: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: ".04em" }}>
                Total Page Views
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, color: "#0f172a", marginTop: 8 }}>
                {(kpis.totalPageViews ?? 0).toLocaleString()}
              </div>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                Across techbes.co.in
              </div>
            </Card>

            <Card style={{ padding: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: ".04em" }}>
                Unique Visitors
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, color: "#4f46e5", marginTop: 8 }}>
                {(kpis.uniqueVisitors ?? 0).toLocaleString()}
              </div>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                Distinct browser visitors
              </div>
            </Card>

            <Card style={{ padding: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: ".04em" }}>
                Top Visitor City
              </div>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 800,
                  color: "#0f172a",
                  marginTop: 10,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {kpis.topCity || "N/A"}
              </div>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>
                Highest traffic location
              </div>
            </Card>

            <Card style={{ padding: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: ".04em" }}>
                Mobile Traffic %
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, color: "#06b6d4", marginTop: 8 }}>
                {kpis.mobileSharePercent ?? 0}%
              </div>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                Share of mobile visits
              </div>
            </Card>
          </div>

          {/* Daily Traffic Trend + Device Split */}
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 16 }}>
            <Card style={{ padding: 20 }}>
              <SectionHeader title="Daily Traffic Trend" />
              <div style={{ height: 270 }}>
                {dailyTrend.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dailyTrend} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                      <defs>
                        <linearGradient id="pvGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="uvGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 12,
                          border: "1px solid #e2e8f0",
                          boxShadow: "0 10px 15px -3px rgba(0,0,0,0.08)",
                          fontSize: 12,
                        }}
                      />
                      <Area type="monotone" dataKey="pageViews" name="Page Views" stroke="#6366f1" strokeWidth={2.5} fill="url(#pvGrad)" />
                      <Area type="monotone" dataKey="uniqueVisitors" name="Unique Visitors" stroke="#06b6d4" strokeWidth={2.5} fill="url(#uvGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 13 }}>
                    No traffic trend data for this range yet.
                  </div>
                )}
              </div>
            </Card>

            <Card style={{ padding: 20 }}>
              <SectionHeader title="Device & Browser Split" />
              <div style={{ height: 170 }}>
                {devices.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={devices}
                        dataKey="count"
                        nameKey="deviceType"
                        cx="50%"
                        cy="50%"
                        innerRadius={44}
                        outerRadius={70}
                        paddingAngle={3}
                      >
                        {devices.map((entry, idx) => (
                          <Cell key={idx} fill={DEVICE_COLORS[entry.deviceType] || "#6366f1"} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 13 }}>
                    No device data yet.
                  </div>
                )}
              </div>
              <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
                {devices.map((d) => (
                  <div key={d.deviceType} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "#334155", fontWeight: 600 }}>
                      <span style={{ width: 9, height: 9, borderRadius: "50%", background: DEVICE_COLORS[d.deviceType] || "#6366f1" }} />
                      {d.deviceType}
                    </span>
                    <span style={{ color: "#64748b", fontWeight: 700 }}>{d.count}</span>
                  </div>
                ))}
                {browsers.length > 0 && (
                  <div style={{ borderTop: "1px solid #f1f5f9", paddingTop: 10, marginTop: 4, display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {browsers.slice(0, 5).map((b) => (
                      <span
                        key={b.browser}
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          padding: "3px 9px",
                          borderRadius: 99,
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          color: "#475569",
                        }}
                      >
                        {b.browser}: {b.count}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Location Breakdown + Top Pages */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: 16 }}>
            <Card style={{ padding: 20 }}>
              <SectionHeader title="Visitors by Location (City & State)" />
              {locations.length === 0 ? (
                <div style={{ padding: "24px 0", color: "#94a3b8", fontSize: 13, textAlign: "center" }}>
                  No location data recorded yet.
                </div>
              ) : (
                <div style={{ display: "grid", gap: 12 }}>
                  {locations.slice(0, 10).map((loc, idx) => {
                    const pctWidth = Math.max(6, Math.round((loc.pageViews / maxLocationViews) * 100));
                    const label = [loc.city, loc.region, loc.country]
                      .filter((v, i, arr) => v && v !== "Unknown" && arr.indexOf(v) === i)
                      .join(", ") || "Local / Unknown";
                    return (
                      <div key={`${loc.city}-${loc.region}-${idx}`} style={{ display: "grid", gap: 6 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
                          <span style={{ fontWeight: 600, color: "#1e293b" }}>{label}</span>
                          <span style={{ color: "#64748b", fontWeight: 600, fontSize: 12 }}>
                            {loc.pageViews} views · {loc.uniqueVisitors} visitors ({loc.sharePercent}%)
                          </span>
                        </div>
                        <div style={{ height: 7, borderRadius: 99, background: "#f1f5f9", overflow: "hidden" }}>
                          <div
                            style={{
                              width: `${pctWidth}%`,
                              height: "100%",
                              borderRadius: 99,
                              background: "linear-gradient(90deg, #6366f1, #06b6d4)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card style={{ padding: 20 }}>
              <SectionHeader title="Top Visited Pages" />
              {topPages.length === 0 ? (
                <div style={{ padding: "24px 0", color: "#94a3b8", fontSize: 13, textAlign: "center" }}>
                  No page views recorded yet.
                </div>
              ) : (
                <div style={{ display: "grid", gap: 12 }}>
                  {topPages.slice(0, 10).map((page) => {
                    const pctWidth = Math.max(6, Math.round((page.views / maxPageViews) * 100));
                    return (
                      <div key={page.path} style={{ display: "grid", gap: 6 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, gap: 12 }}>
                          <span
                            style={{
                              fontWeight: 600,
                              color: "#1e293b",
                              fontFamily: "monospace",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {page.path}
                          </span>
                          <span style={{ color: "#64748b", fontWeight: 600, fontSize: 12, whiteSpace: "nowrap" }}>
                            {page.views} views · {page.uniqueVisitors} unique
                          </span>
                        </div>
                        <div style={{ height: 7, borderRadius: 99, background: "#f1f5f9", overflow: "hidden" }}>
                          <div
                            style={{
                              width: `${pctWidth}%`,
                              height: "100%",
                              borderRadius: 99,
                              background: "linear-gradient(90deg, #4f46e5, #8b5cf6)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* Live Recent Visitors Table */}
          <Card style={{ padding: 20 }}>
            <SectionHeader title="Live Recent Visitors (Latest 25 Hits)" />
            <TableWrapper
              headers={["Location", "Page Visited", "Device / Browser", "Referrer", "Time"]}
              rows={
                recentVisitors.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ padding: 24, textAlign: "center", color: "#94a3b8", fontSize: 13 }}>
                      No visitor activity recorded yet. Visit https://techbes.co.in to see live hits appear here.
                    </td>
                  </tr>
                ) : (
                  recentVisitors.map((v, idx) => {
                    const locLabel =
                      [v.city, v.region]
                        .filter((val) => val && val !== "Unknown")
                        .join(", ") || "Unknown";
                    return (
                      <tr key={v._id || idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                        <td style={{ padding: "14px 20px", fontSize: 13 }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              padding: "4px 10px",
                              borderRadius: 99,
                              fontSize: 12,
                              fontWeight: 600,
                              background: locLabel === "Unknown" ? "#f1f5f9" : "#eef2ff",
                              color: locLabel === "Unknown" ? "#64748b" : "#4338ca",
                            }}
                          >
                            {locLabel}
                            {v.country && v.country !== "Unknown" ? ` (${v.country})` : ""}
                          </span>
                        </td>
                        <td style={{ padding: "14px 20px", fontSize: 13, fontWeight: 600, color: "#0f172a", fontFamily: "monospace" }}>
                          {v.path}
                        </td>
                        <td style={{ padding: "14px 20px", fontSize: 13, color: "#475569" }}>
                          {v.deviceType || "Desktop"} · {v.browser || "Other"}
                          {v.os && v.os !== "Other" ? ` (${v.os})` : ""}
                        </td>
                        <td style={{ padding: "14px 20px", fontSize: 13, color: "#64748b" }}>
                          {formatReferrer(v.referrer)}
                        </td>
                        <td style={{ padding: "14px 20px", fontSize: 12, color: "#64748b", fontWeight: 600, whiteSpace: "nowrap" }}>
                          {formatRelativeTime(v.createdAt)}
                        </td>
                      </tr>
                    );
                  })
                )
              }
            />
          </Card>
        </>
      )}
    </div>
  );
}
