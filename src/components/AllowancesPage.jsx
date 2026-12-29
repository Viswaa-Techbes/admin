"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Card, PageHeader, SectionHeader, Modal, useToast } from "./UI";
import { apiFetch } from "../lib/apiClient";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const formatInr = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatDisplayDate = (dateStr) => {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
};

const statusColors = {
  Approved: { bg: "#dcfce7", color: "#15803d", border: "#86efac" },
  Rejected: { bg: "#fee2e2", color: "#b91c1c", border: "#fca5a5" },
  Pending: { bg: "#fef3c7", color: "#b45309", border: "#fcd34d" },
};

export function AllowancesPage() {
  const toast = useToast();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const [employees, setEmployees] = useState([]);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [selectedEmpId, setSelectedEmpId] = useState("");
  const [empSearch, setEmpSearch] = useState("");
  const [togglingId, setTogglingId] = useState(null);

  const [register, setRegister] = useState(null);
  const [loadingRegister, setLoadingRegister] = useState(false);

  const [lunchCap, setLunchCap] = useState(100);
  const [editingCap, setEditingCap] = useState(false);
  const [capInput, setCapInput] = useState("100");
  const [savingCap, setSavingCap] = useState(false);

  // Inline remarks/status drafts keyed by date
  const [drafts, setDrafts] = useState({});
  const [savingDate, setSavingDate] = useState(null);

  // Entry edit modal (to add/edit any day's figures from admin)
  const [editModalRow, setEditModalRow] = useState(null);
  const [entryForm, setEntryForm] = useState({
    fromLocation: "",
    workSiteTo: "",
    lunchClaimed: "",
    lunchApproved: "",
    travel: "",
    toll: "",
    other: "",
    kilometers: "",
    expenseDetails: "",
    managerStatus: "Pending",
    remarks: "",
  });
  const [savingModal, setSavingModal] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadEmployees = useCallback(async () => {
    try {
      setLoadingEmployees(true);
      const res = await apiFetch(`/api/v2/admin/allowances/employees?month=${month}&year=${year}`);
      const list = Array.isArray(res?.data) ? res.data : [];
      setEmployees(list);
      if (res?.meta?.lunchCap !== undefined) {
        setLunchCap(res.meta.lunchCap);
        setCapInput(String(res.meta.lunchCap));
      }
      setSelectedEmpId((prev) => {
        if (prev && list.some((e) => e.id === prev)) return prev;
        return list.length > 0 ? list[0].id : "";
      });
    } catch (err) {
      toast.show(err.message || "Failed to load employees", "error");
    } finally {
      setLoadingEmployees(false);
    }
  }, [month, year, toast]);

  const loadRegister = useCallback(async (empId = selectedEmpId) => {
    if (!empId) {
      setRegister(null);
      return;
    }
    try {
      setLoadingRegister(true);
      const res = await apiFetch(
        `/api/v2/admin/allowances/register?employeeId=${encodeURIComponent(empId)}&month=${month}&year=${year}`
      );
      if (res?.data) {
        setRegister(res.data);
        if (res.data.lunchCap !== undefined) {
          setLunchCap(res.data.lunchCap);
          setCapInput(String(res.data.lunchCap));
        }
        const nextDrafts = {};
        (res.data.rows || []).forEach((r) => {
          if (r.hasEntry) {
            nextDrafts[r.date] = {
              managerStatus: r.managerStatus || "Pending",
              remarks: r.remarks || "",
            };
          }
        });
        setDrafts(nextDrafts);
      }
    } catch (err) {
      toast.show(err.message || "Failed to load allowance register", "error");
    } finally {
      setLoadingRegister(false);
    }
  }, [selectedEmpId, month, year, toast]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  useEffect(() => {
    if (selectedEmpId) {
      loadRegister(selectedEmpId);
    }
  }, [selectedEmpId, month, year, loadRegister]);

  const handleToggleEmployee = async (emp) => {
    const nextVal = !emp.travelAllowanceEnabled;
    try {
      setTogglingId(emp.id);
      const res = await apiFetch(`/api/v2/admin/allowances/employees/${emp.id}/toggle`, {
        method: "PATCH",
        body: { enabled: nextVal },
      });
      setEmployees((prev) =>
        prev.map((e) => (e.id === emp.id ? { ...e, travelAllowanceEnabled: nextVal } : e))
      );
      if (register?.employee?.id === emp.id) {
        setRegister((prev) =>
          prev ? { ...prev, employee: { ...prev.employee, travelAllowanceEnabled: nextVal } } : prev
        );
      }
      toast.show(res?.message || `Travel allowance ${nextVal ? "enabled" : "disabled"}`, "success");
    } catch (err) {
      toast.show(err.message || "Failed to toggle travel allowance", "error");
    } finally {
      setTogglingId(null);
    }
  };

  const handleSaveCap = async () => {
    const parsed = Number(capInput);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 5000) {
      toast.show("Lunch cap must be between ₹0 and ₹5,000", "error");
      return;
    }
    try {
      setSavingCap(true);
      await apiFetch("/api/v2/admin/allowances/config", {
        method: "PATCH",
        body: { lunchAllowanceCap: parsed },
      });
      setLunchCap(parsed);
      setEditingCap(false);
      toast.show(`Lunch cap updated to ₹${parsed}/day`, "success");
      loadRegister(selectedEmpId);
    } catch (err) {
      toast.show(err.message || "Failed to update lunch cap", "error");
    } finally {
      setSavingCap(false);
    }
  };

  const handleInlineStatusSave = async (row) => {
    const draft = drafts[row.date] || {
      managerStatus: row.managerStatus || "Pending",
      remarks: row.remarks || "",
    };
    if (!row._id) return;
    try {
      setSavingDate(row.date);
      await apiFetch(`/api/v2/admin/allowances/entry/${row._id}/status`, {
        method: "PATCH",
        body: {
          managerStatus: draft.managerStatus,
          remarks: draft.remarks,
        },
      });
      toast.show(`Updated ${formatDisplayDate(row.date)} to ${draft.managerStatus}`, "success");
      loadRegister(selectedEmpId);
      loadEmployees();
    } catch (err) {
      toast.show(err.message || "Failed to update status", "error");
    } finally {
      setSavingDate(null);
    }
  };

  const openEditModal = (row) => {
    setEditModalRow(row);
    setEntryForm({
      fromLocation: row.fromLocation || "",
      workSiteTo: row.workSiteTo || "",
      lunchClaimed: row.hasEntry ? String(row.lunchClaimed || "") : "",
      lunchApproved: row.hasEntry ? String(row.lunchApproved || "") : "",
      travel: row.hasEntry ? String(row.travel || "") : "",
      toll: row.hasEntry ? String(row.toll || "") : "",
      other: row.hasEntry ? String(row.other || "") : "",
      kilometers: row.hasEntry ? String(row.kilometers || "") : "",
      expenseDetails: row.expenseDetails || "",
      managerStatus: row.managerStatus || "Pending",
      remarks: row.remarks || "",
    });
  };

  const handleSaveModalEntry = async (e) => {
    e.preventDefault();
    if (!editModalRow || !selectedEmpId) return;
    try {
      setSavingModal(true);
      await apiFetch("/api/v2/admin/allowances/entry", {
        method: "PUT",
        body: {
          employeeId: selectedEmpId,
          date: editModalRow.date,
          fromLocation: entryForm.fromLocation,
          workSiteTo: entryForm.workSiteTo,
          lunchClaimed: Number(entryForm.lunchClaimed) || 0,
          lunchApproved: entryForm.lunchApproved === "" ? undefined : Number(entryForm.lunchApproved),
          travel: Number(entryForm.travel) || 0,
          toll: Number(entryForm.toll) || 0,
          other: Number(entryForm.other) || 0,
          kilometers: Number(entryForm.kilometers) || 0,
          expenseDetails: entryForm.expenseDetails,
          managerStatus: entryForm.managerStatus,
          remarks: entryForm.remarks,
        },
      });
      toast.show(`Saved entry for ${formatDisplayDate(editModalRow.date)}`, "success");
      setEditModalRow(null);
      loadRegister(selectedEmpId);
      loadEmployees();
    } catch (err) {
      toast.show(err.message || "Failed to save entry", "error");
    } finally {
      setSavingModal(false);
    }
  };

  const handleExportExcel = async () => {
    if (!selectedEmpId) {
      toast.show("Select an employee first", "error");
      return;
    }
    try {
      setExporting(true);
      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("token") || localStorage.getItem("auth-token")
          : null;
      const res = await fetch(
        `/api/v2/admin/allowances/export?employeeId=${encodeURIComponent(selectedEmpId)}&month=${month}&year=${year}`,
        {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(txt || `Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const empName = (register?.employee?.name || "Employee").replace(/[^a-zA-Z0-9_-]+/g, "_");
      const filename = `TechBes_${MONTH_NAMES[month - 1]}${year}_${empName}_Allowance.xlsx`;
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.show(`Downloaded ${filename}`, "success");
    } catch (err) {
      toast.show(err.message || "Failed to export Excel workbook", "error");
    } finally {
      setExporting(false);
    }
  };

  const filteredEmployees = employees.filter((e) => {
    if (!empSearch.trim()) return true;
    const q = empSearch.toLowerCase();
    return (
      (e.name || "").toLowerCase().includes(q) ||
      (e.employeeCode || "").toLowerCase().includes(q) ||
      (e.employeeId || "").toLowerCase().includes(q) ||
      (e.mobileNumber || "").toLowerCase().includes(q)
    );
  });

  const years = [];
  for (let y = now.getFullYear() - 2; y <= now.getFullYear() + 2; y++) years.push(y);

  const thStyle = {
    padding: "10px 8px",
    fontSize: 11,
    fontWeight: 700,
    color: "#ffffff",
    background: "#4472C4",
    borderBottom: "1px solid #335ca8",
    borderRight: "1px solid rgba(255,255,255,0.2)",
    whiteSpace: "nowrap",
    textAlign: "center",
  };
  const tdStyle = {
    padding: "7px 8px",
    fontSize: 12,
    borderBottom: "1px solid #e2e8f0",
    borderRight: "1px solid #f1f5f9",
    verticalAlign: "middle",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <PageHeader
        title="Travel & Daily Allowances"
        subtitle="Manage employee allowance access, review daily expense registers, and export 3-sheet Excel reports"
        actions={
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            {/* Month / Year selector */}
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", fontWeight: 600, fontSize: 13 }}
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx + 1}>{m}</option>
              ))}
            </select>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", fontWeight: 600, fontSize: 13 }}
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>

            {/* Export Excel */}
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!selectedEmpId || exporting}
              style={{
                padding: "9px 16px",
                borderRadius: 10,
                border: "none",
                background: exporting ? "#94a3b8" : "linear-gradient(135deg,#17365D,#4472C4)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 13,
                cursor: !selectedEmpId || exporting ? "not-allowed" : "pointer",
                boxShadow: "0 4px 12px rgba(23,54,93,0.22)",
              }}
            >
              {exporting ? "Exporting..." : "Export Excel (.xlsx)"}
            </button>
          </div>
        }
      />

      {/* Lunch Cap Policy Bar */}
      <Card style={{ padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ padding: "6px 12px", borderRadius: 8, background: "#dbeafe", color: "#1d4ed8", fontWeight: 800, fontSize: 12 }}>
            POLICY
          </div>
          <div style={{ fontSize: 13, color: "#334155", fontWeight: 600 }}>
            Daily Lunch Allowance Cap: <strong style={{ color: "#0f172a" }}>₹{lunchCap}/day</strong>
            <span style={{ color: "#64748b", fontWeight: 400 }}> — Lunch Approved auto-caps at this company limit.</span>
          </div>
        </div>
        {editingCap ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input
              type="number"
              min="0"
              max="5000"
              value={capInput}
              onChange={(e) => setCapInput(e.target.value)}
              style={{ width: 90, padding: "6px 10px", borderRadius: 8, border: "1px solid #94a3b8", fontSize: 13, fontWeight: 700 }}
            />
            <button
              type="button"
              onClick={handleSaveCap}
              disabled={savingCap}
              style={{ padding: "6px 14px", borderRadius: 8, border: "none", background: "#10b981", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
            >
              {savingCap ? "Saving..." : "Save"}
            </button>
            <button
              type="button"
              onClick={() => { setEditingCap(false); setCapInput(String(lunchCap)); }}
              style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", color: "#475569", fontWeight: 600, fontSize: 12, cursor: "pointer" }}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditingCap(true)}
            style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", color: "#1e3a8a", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
          >
            Edit Cap
          </button>
        )}
      </Card>

      {/* Employee Access Toggle List */}
      <Card style={{ padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
          <SectionHeader title={`Employee Travel Allowance Access (${employees.filter((e) => e.travelAllowanceEnabled).length} Enabled / ${employees.length} Total)`} />
          <input
            type="text"
            placeholder="Search employee name / ID..."
            value={empSearch}
            onChange={(e) => setEmpSearch(e.target.value)}
            style={{ padding: "7px 12px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 13, minWidth: 230 }}
          />
        </div>

        {loadingEmployees ? (
          <div style={{ padding: 24, textAlign: "center", color: "#64748b" }}>Loading employees...</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                  <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, color: "#475569" }}>Employee</th>
                  <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, color: "#475569" }}>ID / Code</th>
                  <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 700, color: "#475569" }}>Role</th>
                  <th style={{ padding: "10px 12px", textAlign: "right", fontWeight: 700, color: "#475569" }}>{MONTH_NAMES[month - 1]} Claimed</th>
                  <th style={{ padding: "10px 12px", textAlign: "right", fontWeight: 700, color: "#475569" }}>Review Amount</th>
                  <th style={{ padding: "10px 12px", textAlign: "center", fontWeight: 700, color: "#475569" }}>App Access Toggle</th>
                  <th style={{ padding: "10px 12px", textAlign: "center", fontWeight: 700, color: "#475569" }}>Register</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((emp) => {
                  const isSelected = emp.id === selectedEmpId;
                  const enabled = Boolean(emp.travelAllowanceEnabled);
                  return (
                    <tr
                      key={emp.id}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        background: isSelected ? "#eff6ff" : "#fff",
                      }}
                    >
                      <td style={{ padding: "10px 12px", fontWeight: 700, color: "#0f172a" }}>
                        {emp.name}
                        <div style={{ fontSize: 11, color: "#64748b", fontWeight: 400 }}>{emp.mobileNumber}</div>
                      </td>
                      <td style={{ padding: "10px 12px", color: "#475569", fontFamily: "monospace", fontSize: 12 }}>
                        {emp.employeeCode || emp.employeeId || "—"}
                      </td>
                      <td style={{ padding: "10px 12px", textTransform: "uppercase", fontSize: 11, fontWeight: 700, color: "#475569" }}>
                        {emp.role}
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "right", fontWeight: 600 }}>
                        {formatInr(emp.monthStats?.totalClaimed || 0)}
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "right", fontWeight: 700, color: "#17365D" }}>
                        {formatInr(emp.monthStats?.totalReview || 0)}
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "center" }}>
                        <button
                          type="button"
                          disabled={togglingId === emp.id}
                          onClick={() => handleToggleEmployee(emp)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "5px 12px",
                            borderRadius: 99,
                            border: `1px solid ${enabled ? "#86efac" : "#cbd5e1"}`,
                            background: enabled ? "#dcfce7" : "#f1f5f9",
                            color: enabled ? "#15803d" : "#475569",
                            fontWeight: 700,
                            fontSize: 11.5,
                            cursor: togglingId === emp.id ? "wait" : "pointer",
                          }}
                        >
                          <span
                            style={{
                              width: 28,
                              height: 16,
                              borderRadius: 99,
                              background: enabled ? "#16a34a" : "#94a3b8",
                              position: "relative",
                              display: "inline-block",
                              transition: "background 0.15s",
                            }}
                          >
                            <span
                              style={{
                                width: 12,
                                height: 12,
                                borderRadius: "50%",
                                background: "#fff",
                                position: "absolute",
                                top: 2,
                                left: enabled ? 14 : 2,
                                transition: "left 0.15s",
                              }}
                            />
                          </span>
                          {enabled ? "Enabled" : "Disabled"}
                        </button>
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "center" }}>
                        <button
                          type="button"
                          onClick={() => setSelectedEmpId(emp.id)}
                          style={{
                            padding: "5px 12px",
                            borderRadius: 8,
                            border: isSelected ? "none" : "1px solid #cbd5e1",
                            background: isSelected ? "#4f46e5" : "#fff",
                            color: isSelected ? "#fff" : "#334155",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {isSelected ? "Viewing" : "View Register"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredEmployees.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ padding: 24, textAlign: "center", color: "#94a3b8" }}>
                      No matching employees found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Selected Employee Monthly Summary & Weekly Breakdown */}
      {register && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(300px, 1fr) minmax(420px, 2fr)", gap: 16 }}>
          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#17365D", textTransform: "uppercase", marginBottom: 4 }}>
              Monthly Summary — {register.monthName} {register.year}
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#0f172a", marginBottom: 14 }}>
              {register.employee?.name} <span style={{ fontSize: 12, fontWeight: 500, color: "#64748b" }}>({register.employee?.employeeCode})</span>
            </div>

            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "#4472C4", color: "#fff" }}>
                  <th style={{ padding: "8px 10px", textAlign: "left" }}>Expense Head</th>
                  <th style={{ padding: "8px 10px", textAlign: "right" }}>Claimed (₹)</th>
                  <th style={{ padding: "8px 10px", textAlign: "right" }}>Approved (₹)</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Lunch", register.totals?.lunchClaimed, register.totals?.lunchApproved],
                  ["Travel", register.totals?.travel, register.totals?.travel],
                  ["Toll", register.totals?.toll, register.totals?.toll],
                  ["Other", register.totals?.other, register.totals?.other],
                ].map(([label, claimed, approved]) => (
                  <tr key={label} style={{ borderBottom: "1px solid #e2e8f0" }}>
                    <td style={{ padding: "8px 10px", fontWeight: 600 }}>{label}</td>
                    <td style={{ padding: "8px 10px", textAlign: "right" }}>{formatInr(claimed)}</td>
                    <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700, color: "#17365D" }}>{formatInr(approved)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, color: "#334155", padding: "8px 10px", background: "#f8fafc", borderRadius: 8 }}>
                <span>Total claimed</span>
                <span>{formatInr(register.totals?.totalClaimed)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, fontWeight: 800, color: "#fff", padding: "10px 12px", background: "#17365D", borderRadius: 8 }}>
                <span>Total review amount</span>
                <span>{formatInr(register.totals?.totalReviewAmount)}</span>
              </div>
            </div>
          </Card>

          <Card style={{ padding: 20 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#17365D", textTransform: "uppercase", marginBottom: 12 }}>
              Weekly Breakdown (Calendar-Day Buckets)
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ background: "#4472C4", color: "#fff" }}>
                    <th style={{ padding: "8px 10px", textAlign: "left" }}>Week</th>
                    <th style={{ padding: "8px 8px", textAlign: "right" }}>Lunch Clm</th>
                    <th style={{ padding: "8px 8px", textAlign: "right" }}>Lunch Apr</th>
                    <th style={{ padding: "8px 8px", textAlign: "right" }}>Travel</th>
                    <th style={{ padding: "8px 8px", textAlign: "right" }}>Toll</th>
                    <th style={{ padding: "8px 8px", textAlign: "right" }}>Other</th>
                    <th style={{ padding: "8px 8px", textAlign: "right" }}>Total Claimed</th>
                    <th style={{ padding: "8px 10px", textAlign: "right" }}>Payable (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {(register.weeklyBreakdown || []).map((b, i) => (
                    <tr key={b.key} style={{ borderBottom: "1px solid #e2e8f0", background: i % 2 === 1 ? "#f3f6fa" : "#fff" }}>
                      <td style={{ padding: "8px 10px", fontWeight: 600, whiteSpace: "nowrap" }}>{b.label}</td>
                      <td style={{ padding: "8px 8px", textAlign: "right" }}>{b.lunchClaimed.toFixed(2)}</td>
                      <td style={{ padding: "8px 8px", textAlign: "right" }}>{b.lunchApproved.toFixed(2)}</td>
                      <td style={{ padding: "8px 8px", textAlign: "right" }}>{b.travel.toFixed(2)}</td>
                      <td style={{ padding: "8px 8px", textAlign: "right" }}>{b.toll.toFixed(2)}</td>
                      <td style={{ padding: "8px 8px", textAlign: "right" }}>{b.other.toFixed(2)}</td>
                      <td style={{ padding: "8px 8px", textAlign: "right", fontWeight: 600 }}>{b.totalClaimed.toFixed(2)}</td>
                      <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 800, color: "#17365D" }}>{formatInr(b.totalPayable)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* 12-Column Daily Allowance Register Table */}
      <Card style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ background: "#17365D", color: "#fff", padding: "14px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 14, letterSpacing: "0.3px" }}>
              TECHBES – MONTHLY EMPLOYEE ALLOWANCE &amp; EXPENSE REGISTER
            </div>
            <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 2 }}>
              {register?.employee?.name || "Select Employee"} • {MONTH_NAMES[month - 1]} {year} • Lunch Cap: ₹{lunchCap}/day
            </div>
          </div>
          {register && (
            <div style={{ fontSize: 12, color: "#e2e8f0" }}>
              Entries Logged: <strong>{register.totals?.entryCount || 0}</strong> / {register.daysInMonth} days
            </div>
          )}
        </div>

        {loadingRegister ? (
          <div style={{ padding: 40, textAlign: "center", color: "#64748b" }}>Loading monthly allowance register...</div>
        ) : !register ? (
          <div style={{ padding: 40, textAlign: "center", color: "#94a3b8" }}>Select an employee above to view their monthly register.</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1180 }}>
              <thead>
                <tr>
                  <th style={thStyle}>Date</th>
                  <th style={thStyle}>Day</th>
                  <th style={thStyle}>From</th>
                  <th style={thStyle}>Work Site / To</th>
                  <th style={thStyle}>Lunch Claimed (₹)</th>
                  <th style={thStyle}>Lunch Approved (₹)</th>
                  <th style={thStyle}>Travel (₹)</th>
                  <th style={thStyle}>Toll (₹)</th>
                  <th style={thStyle}>Other (₹)</th>
                  <th style={thStyle}>Expense Details / Bill Ref</th>
                  <th style={thStyle}>Total Claimed (₹)</th>
                  <th style={thStyle}>Manager Status / Remarks</th>
                </tr>
              </thead>
              <tbody>
                {(register.rows || []).map((row, idx) => {
                  const rowBg = row.isSunday ? "#fff1f2" : idx % 2 === 1 ? "#f8fafc" : "#fff";
                  const dateBg = row.isSunday ? "#ffc7ce" : "#eaf2f8";
                  const draft = drafts[row.date] || { managerStatus: row.managerStatus || "Pending", remarks: row.remarks || "" };
                  const sc = statusColors[draft.managerStatus] || statusColors.Pending;

                  return (
                    <tr key={row.date} style={{ background: rowBg }}>
                      <td style={{ ...tdStyle, background: dateBg, fontWeight: 600, whiteSpace: "nowrap", textAlign: "center" }}>
                        {formatDisplayDate(row.date)}
                      </td>
                      <td style={{ ...tdStyle, background: dateBg, textAlign: "center", fontWeight: row.isSunday ? 700 : 500, color: row.isSunday ? "#991b1b" : "#334155" }}>
                        {row.day}
                      </td>
                      <td style={tdStyle}>{row.fromLocation || <span style={{ color: "#cbd5e1" }}>—</span>}</td>
                      <td style={tdStyle}>{row.workSiteTo || <span style={{ color: "#cbd5e1" }}>—</span>}</td>
                      <td style={{ ...tdStyle, textAlign: "right" }}>{row.hasEntry && row.lunchClaimed > 0 ? row.lunchClaimed.toFixed(2) : ""}</td>
                      <td style={{ ...tdStyle, textAlign: "right", fontWeight: row.hasEntry ? 700 : 400, color: "#17365D" }}>
                        {row.hasEntry && row.lunchClaimed > 0 ? row.lunchApproved.toFixed(2) : ""}
                      </td>
                      <td style={{ ...tdStyle, textAlign: "right" }}>{row.hasEntry && row.travel > 0 ? row.travel.toFixed(2) : ""}</td>
                      <td style={{ ...tdStyle, textAlign: "right" }}>{row.hasEntry && row.toll > 0 ? row.toll.toFixed(2) : ""}</td>
                      <td style={{ ...tdStyle, textAlign: "right" }}>{row.hasEntry && row.other > 0 ? row.other.toFixed(2) : ""}</td>
                      <td style={{ ...tdStyle, maxWidth: 200 }}>
                        <div>{row.expenseDetails}</div>
                        {row.kilometers > 0 && (
                          <div style={{ fontSize: 10.5, color: "#2563eb", fontWeight: 600 }}>{row.kilometers} km logged</div>
                        )}
                      </td>
                      <td style={{ ...tdStyle, textAlign: "right", fontWeight: 700 }}>
                        {row.totalClaimed > 0 ? row.totalClaimed.toFixed(2) : "0.00"}
                      </td>
                      <td style={{ ...tdStyle, minWidth: 245 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "nowrap" }}>
                          {row.hasEntry ? (
                            <>
                              <select
                                value={draft.managerStatus}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [row.date]: { ...draft, managerStatus: e.target.value },
                                  }))
                                }
                                style={{
                                  padding: "4px 6px",
                                  borderRadius: 6,
                                  border: `1px solid ${sc.border}`,
                                  background: sc.bg,
                                  color: sc.color,
                                  fontWeight: 700,
                                  fontSize: 11,
                                }}
                              >
                                <option value="Pending">Pending</option>
                                <option value="Approved">Approved</option>
                                <option value="Rejected">Rejected</option>
                              </select>
                              <input
                                type="text"
                                placeholder="Remarks..."
                                value={draft.remarks}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [row.date]: { ...draft, remarks: e.target.value },
                                  }))
                                }
                                style={{
                                  width: 100,
                                  padding: "4px 6px",
                                  borderRadius: 6,
                                  border: "1px solid #cbd5e1",
                                  fontSize: 11,
                                }}
                              />
                              <button
                                type="button"
                                disabled={savingDate === row.date}
                                onClick={() => handleInlineStatusSave(row)}
                                style={{
                                  padding: "4px 8px",
                                  borderRadius: 6,
                                  border: "none",
                                  background: "#17365D",
                                  color: "#fff",
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {savingDate === row.date ? "..." : "Save"}
                              </button>
                            </>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            title={row.hasEntry ? "Edit entry" : "Add entry"}
                            style={{
                              padding: "4px 8px",
                              borderRadius: 6,
                              border: "1px solid #cbd5e1",
                              background: "#fff",
                              color: "#334155",
                              fontSize: 10.5,
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            {row.hasEntry ? "Edit" : "+ Add"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ background: "#17365D", color: "#fff", fontWeight: 800, fontSize: 12.5 }}>
                  <td colSpan={4} style={{ padding: "10px 12px" }}></td>
                  <td style={{ padding: "10px 8px", textAlign: "right" }}>{Number(register.totals?.lunchClaimed || 0).toFixed(2)}</td>
                  <td style={{ padding: "10px 8px", textAlign: "right" }}>{Number(register.totals?.lunchApproved || 0).toFixed(2)}</td>
                  <td style={{ padding: "10px 8px", textAlign: "right" }}>{Number(register.totals?.travel || 0).toFixed(2)}</td>
                  <td style={{ padding: "10px 8px", textAlign: "right" }}>{Number(register.totals?.toll || 0).toFixed(2)}</td>
                  <td style={{ padding: "10px 8px", textAlign: "right" }}>{Number(register.totals?.other || 0).toFixed(2)}</td>
                  <td style={{ padding: "10px 8px", textAlign: "center", letterSpacing: "0.5px" }}>MONTH TOTAL</td>
                  <td style={{ padding: "10px 8px", textAlign: "right" }}>{Number(register.totals?.totalClaimed || 0).toFixed(2)}</td>
                  <td style={{ padding: "10px 8px", textAlign: "center", fontSize: 11 }}>
                    Review: {formatInr(register.totals?.totalReviewAmount || 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      {/* Admin Add / Edit Entry Modal */}
      {editModalRow && (
        <Modal
          open={true}
          onClose={() => setEditModalRow(null)}
          title={`${editModalRow.hasEntry ? "Edit" : "Add"} Allowance Entry — ${formatDisplayDate(editModalRow.date)} (${editModalRow.day})`}
          width="min(620px, 95%)"
        >
          <form onSubmit={handleSaveModalEntry} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                From Location
                <input
                  type="text"
                  value={entryForm.fromLocation}
                  onChange={(e) => setEntryForm((f) => ({ ...f, fromLocation: e.target.value }))}
                  style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13 }}
                />
              </label>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                Work Site / To
                <input
                  type="text"
                  value={entryForm.workSiteTo}
                  onChange={(e) => setEntryForm((f) => ({ ...f, workSiteTo: e.target.value }))}
                  style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13 }}
                />
              </label>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                Lunch Claimed (₹)
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={entryForm.lunchClaimed}
                  onChange={(e) => {
                    const val = e.target.value;
                    const capped = val === "" ? "" : String(Math.min(Number(val) || 0, lunchCap));
                    setEntryForm((f) => ({ ...f, lunchClaimed: val, lunchApproved: capped }));
                  }}
                  style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13 }}
                />
              </label>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                Lunch Approved (₹ — max ₹{lunchCap})
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={lunchCap}
                  value={entryForm.lunchApproved}
                  onChange={(e) => setEntryForm((f) => ({ ...f, lunchApproved: e.target.value }))}
                  style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13 }}
                />
              </label>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                Travel (₹)
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={entryForm.travel}
                  onChange={(e) => setEntryForm((f) => ({ ...f, travel: e.target.value }))}
                  style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13 }}
                />
              </label>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                Toll (₹)
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={entryForm.toll}
                  onChange={(e) => setEntryForm((f) => ({ ...f, toll: e.target.value }))}
                  style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13 }}
                />
              </label>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                Other (₹)
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={entryForm.other}
                  onChange={(e) => setEntryForm((f) => ({ ...f, other: e.target.value }))}
                  style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13 }}
                />
              </label>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                Kilometers (optional)
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={entryForm.kilometers}
                  onChange={(e) => setEntryForm((f) => ({ ...f, kilometers: e.target.value }))}
                  style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13 }}
                />
              </label>
            </div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
              Expense Details / Bill Ref
              <input
                type="text"
                value={entryForm.expenseDetails}
                onChange={(e) => setEntryForm((f) => ({ ...f, expenseDetails: e.target.value }))}
                placeholder="e.g. Toll bill #1234, Client site visit"
                style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13 }}
              />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 12 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                Manager Status
                <select
                  value={entryForm.managerStatus}
                  onChange={(e) => setEntryForm((f) => ({ ...f, managerStatus: e.target.value }))}
                  style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13 }}
                >
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </label>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                Remarks
                <input
                  type="text"
                  value={entryForm.remarks}
                  onChange={(e) => setEntryForm((f) => ({ ...f, remarks: e.target.value }))}
                  placeholder="Manager review note..."
                  style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13 }}
                />
              </label>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
              <button
                type="button"
                onClick={() => setEditModalRow(null)}
                style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontWeight: 600, cursor: "pointer" }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingModal}
                style={{ padding: "8px 18px", borderRadius: 8, border: "none", background: "#17365D", color: "#fff", fontWeight: 700, cursor: "pointer" }}
              >
                {savingModal ? "Saving..." : "Save Entry"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
