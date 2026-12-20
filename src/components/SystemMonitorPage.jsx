"use client";

import React, { useState, useEffect, useCallback } from "react";
import { apiFetch } from "../lib/apiClient";

function getBarColor(percent) {
  if (percent >= 85) return "#ef4444";
  if (percent >= 65) return "#f59e0b";
  return "#10b981";
}

function StatusBadge({ status }) {
  const normalized = String(status || "").toLowerCase();
  const isUp = normalized === "online" || normalized === "active" || normalized === "ok";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "3px 10px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        background: isUp ? "#ecfdf5" : "#fef2f2",
        color: isUp ? "#047857" : "#b91c1c",
        border: `1px solid ${isUp ? "#a7f3d0" : "#fecaca"}`,
      }}
    >
      <span
        style={{
          width: 7,
          height: 7,
          borderRadius: "50%",
          background: isUp ? "#10b981" : "#ef4444",
        }}
      />
      {isUp ? (normalized === "active" ? "ACTIVE" : "ONLINE") : normalized || "DOWN"}
    </span>
  );
}

function ProgressBar({ percent }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <div
      style={{
        width: "100%",
        height: 8,
        borderRadius: 999,
        background: "#e2e8f0",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          width: `${clamped}%`,
          height: "100%",
          borderRadius: 999,
          background: getBarColor(clamped),
          transition: "width 0.35s ease",
        }}
      />
    </div>
  );
}

export function SystemMonitorPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [restartingService, setRestartingService] = useState(null);
  const [notice, setNotice] = useState(null);

  const fetchMonitorData = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const res = await apiFetch("/api/v2/admin/system-monitor", {
        timeoutMs: 12000,
      });
      setData(res?.data || null);
    } catch (err) {
      setError(err?.message || "Failed to load system monitor data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMonitorData();
  }, [fetchMonitorData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      fetchMonitorData({ silent: true });
    }, 10000);
    return () => clearInterval(timer);
  }, [autoRefresh, fetchMonitorData]);

  const handleRestart = async (serviceName) => {
    setRestartingService(serviceName);
    setNotice(null);
    try {
      const res = await apiFetch("/api/v2/admin/system-monitor/restart", {
        method: "POST",
        body: { service: serviceName },
        timeoutMs: 20000,
      });
      setNotice({
        type: "success",
        message: res?.message || `${serviceName} restarted successfully`,
      });
      if (res?.data?.services || res?.data?.watchdogLogs) {
        setData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            services: {
              ...prev.services,
              pm2: res.data.services || prev.services.pm2,
            },
            watchdogLogs: res.data.watchdogLogs || prev.watchdogLogs,
          };
        });
      }
      await fetchMonitorData({ silent: true });
    } catch (err) {
      setNotice({
        type: "error",
        message: err?.message || `Failed to restart ${serviceName}`,
      });
    } finally {
      setRestartingService(null);
    }
  };

  const overview = data?.overview;
  const cpu = overview?.cpu || { usagePercent: 0, cores: 0, loadAvg: [0, 0, 0] };
  const ram = overview?.ram || { usedGb: 0, totalGb: 0, freeGb: 0, usedMb: 0, totalMb: 0, availableMb: 0, usagePercent: 0 };
  const disk = overview?.disk || { used: "N/A", free: "N/A", total: "N/A", usagePercent: 0, mount: "/" };
  const uptime = overview?.uptime || { label: "—" };
  const pm2Services = data?.services?.pm2 || [];
  const nginxService = data?.services?.nginx || { name: "nginx", status: "unknown", restartable: false };
  const storage = data?.storage || [];
  const bootUp = data?.lifecycle?.bootUp || [];
  const scheduled = data?.lifecycle?.scheduled || [];
  const watchdogLogs = data?.watchdogLogs || [];

  const cardStyle = {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 14,
    padding: 18,
    boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Header Toolbar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.02em" }}>
            System Monitor
          </h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "#64748b" }}>
            Live VPS health, storage breakdown, PM2 services &amp; watchdog logs
            {data?.collectedAt ? ` · Updated ${new Date(data.collectedAt).toLocaleTimeString()}` : ""}
            {data?.hostname ? ` · Host: ${data.hostname}` : ""}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "7px 12px",
              borderRadius: 10,
              border: "1px solid #e2e8f0",
              background: autoRefresh ? "#eef2ff" : "#ffffff",
              color: autoRefresh ? "#4338ca" : "#334155",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
              userSelect: "none",
            }}
          >
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              style={{ accentColor: "#4f46e5" }}
            />
            Auto-refresh (10s)
          </label>

          <button
            type="button"
            onClick={() => fetchMonitorData({ silent: Boolean(data) })}
            disabled={loading || refreshing}
            style={{
              padding: "8px 14px",
              borderRadius: 10,
              border: "none",
              background: "#4f46e5",
              color: "#ffffff",
              fontSize: 13,
              fontWeight: 600,
              cursor: loading || refreshing ? "not-allowed" : "pointer",
              opacity: loading || refreshing ? 0.7 : 1,
            }}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      {/* Notifications */}
      {notice && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 600,
            background: notice.type === "success" ? "#ecfdf5" : "#fef2f2",
            color: notice.type === "success" ? "#047857" : "#b91c1c",
            border: `1px solid ${notice.type === "success" ? "#a7f3d0" : "#fecaca"}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 12,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}

      {loading && !data ? (
        <div style={{ ...cardStyle, textAlign: "center", padding: 48, color: "#64748b", fontSize: 14 }}>
          Loading live server metrics…
        </div>
      ) : (
        <>
          {/* Server Overview Cards */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 14,
            }}
          >
            <div style={cardStyle}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                CPU Usage
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#0f172a", margin: "8px 0" }}>
                {cpu.usagePercent}%
              </div>
              <ProgressBar percent={cpu.usagePercent} />
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 8 }}>
                {cpu.cores} cores · Load {Array.isArray(cpu.loadAvg) ? cpu.loadAvg.join(" / ") : "—"}
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                RAM Memory
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#0f172a", margin: "8px 0" }}>
                {ram.usagePercent}%
              </div>
              <ProgressBar percent={ram.usagePercent} />
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 8 }}>
                {ram.usedGb} GB / {ram.totalGb} GB used ({ram.freeGb} GB free)
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Disk Storage ({disk.mount})
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#0f172a", margin: "8px 0" }}>
                {disk.usagePercent}%
              </div>
              <ProgressBar percent={disk.usagePercent} />
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 8 }}>
                {disk.used} / {disk.total} used ({disk.free} free)
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Server Uptime
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#0f172a", margin: "8px 0" }}>
                {uptime.label}
              </div>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 14 }}>
                Host: {data?.hostname || "—"}
              </div>
            </div>
          </div>

          {/* Services Status Cards */}
          <div>
            <h2 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
              Services Status (PM2 &amp; Nginx)
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: 14,
              }}
            >
              {pm2Services.map((svc) => (
                <div key={svc.name} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: "#0f172a" }}>{svc.name}</div>
                      <div style={{ fontSize: 11, color: "#64748b" }}>PM2 · PID {svc.pid || "—"}</div>
                    </div>
                    <StatusBadge status={svc.status} />
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(4, 1fr)",
                      gap: 8,
                      padding: "10px 0",
                      borderTop: "1px solid #f1f5f9",
                      borderBottom: "1px solid #f1f5f9",
                      textAlign: "center",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase" }}>CPU</div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{svc.cpuPercent}%</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase" }}>RAM</div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{svc.memoryMb} MB</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase" }}>Uptime</div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{svc.uptimeLabel}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase" }}>Restarts</div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{svc.restarts}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRestart(svc.name)}
                    disabled={restartingService !== null}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: 9,
                      border: "1px solid #cbd5e1",
                      background: restartingService === svc.name ? "#f1f5f9" : "#ffffff",
                      color: "#0f172a",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: restartingService !== null ? "not-allowed" : "pointer",
                      opacity: restartingService !== null && restartingService !== svc.name ? 0.6 : 1,
                    }}
                  >
                    {restartingService === svc.name ? `Restarting ${svc.name}…` : "1-Click Restart"}
                  </button>
                </div>
              ))}

              {/* Nginx Card (read-only status) */}
              <div style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: "#0f172a" }}>nginx</div>
                    <div style={{ fontSize: 11, color: "#64748b" }}>systemd · Reverse Proxy</div>
                  </div>
                  <StatusBadge status={nginxService.status} />
                </div>
                <div
                  style={{
                    padding: "12px 0",
                    borderTop: "1px solid #f1f5f9",
                    borderBottom: "1px solid #f1f5f9",
                    fontSize: 12,
                    color: "#475569",
                  }}
                >
                  Handles HTTPS termination and routes traffic to local PM2 apps (`5000`, `3000`, `3002`).
                </div>
                <div style={{ fontSize: 11, color: "#64748b", textAlign: "center", padding: "6px 0" }}>
                  Read-only system service
                </div>
              </div>
            </div>
          </div>

          {/* Storage Breakdown + Boot-up vs Delayed Services */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
              gap: 14,
            }}
          >
            {/* Storage Breakdown Table (Read-only) */}
            <div style={cardStyle}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
                  Storage Breakdown
                </h2>
                <span style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>Read-only</span>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid #e2e8f0", textAlign: "left", color: "#64748b", fontSize: 11, textTransform: "uppercase" }}>
                      <th style={{ padding: "8px 6px" }}>Folder Path</th>
                      <th style={{ padding: "8px 6px", textAlign: "right" }}>Size Used</th>
                    </tr>
                  </thead>
                  <tbody>
                    {storage.map((item) => (
                      <tr key={item.path} style={{ borderBottom: "1px solid #f1f5f9" }}>
                        <td style={{ padding: "10px 6px" }}>
                          <div style={{ fontWeight: 600, color: "#0f172a", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 12 }}>
                            {item.path}
                          </div>
                          <div style={{ fontSize: 11, color: "#64748b" }}>{item.label}</div>
                        </td>
                        <td style={{ padding: "10px 6px", textAlign: "right", fontWeight: 700, color: "#0f172a", whiteSpace: "nowrap" }}>
                          {item.size}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Boot-up vs Delayed Services */}
            <div style={cardStyle}>
              <h2 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
                Boot-up vs. Delayed Services
              </h2>

              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 8 }}>
                  Immediate Boot-up Services
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {bootUp.map((item) => (
                    <div
                      key={item.name}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        padding: "8px 10px",
                        borderRadius: 10,
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{item.label}</div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>{item.detail}</div>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 8 }}>
                  Scheduled / Delayed Services
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {scheduled.map((item) => (
                    <div
                      key={item.name}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        padding: "8px 10px",
                        borderRadius: 10,
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{item.label}</div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>{item.detail}</div>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Watchdog Logs */}
          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
                  Auto-Restart / Watchdog Logs
                </h2>
                <div style={{ fontSize: 11, color: "#64748b" }}>
                  Last 50 lines from /var/log/techbes-watchdog.log
                </div>
              </div>
              <button
                type="button"
                onClick={() => fetchMonitorData({ silent: true })}
                disabled={refreshing}
                style={{
                  padding: "6px 12px",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  color: "#0f172a",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: refreshing ? "not-allowed" : "pointer",
                }}
              >
                {refreshing ? "Refreshing…" : "Refresh Logs"}
              </button>
            </div>

            <div
              style={{
                background: "#0f172a",
                color: "#e2e8f0",
                borderRadius: 10,
                padding: 14,
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                fontSize: 12,
                lineHeight: 1.6,
                maxHeight: 320,
                overflowY: "auto",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {watchdogLogs.length === 0 ? (
                <span style={{ color: "#94a3b8" }}>No watchdog log entries yet.</span>
              ) : (
                watchdogLogs.map((line, idx) => {
                  const isFailed = line.includes("FAILED") || line.includes("status=000");
                  const isRestart = line.includes("RESTART");
                  const color = isFailed ? "#fca5a5" : isRestart ? "#fcd34d" : "#86efac";
                  return (
                    <div key={`${idx}-${line.slice(0, 20)}`} style={{ color }}>
                      {line}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
