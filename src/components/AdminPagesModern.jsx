"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from 'next/dynamic';
import { io } from 'socket.io-client';
import { PlusIcon, EditIcon, TrashIcon, KeyIcon } from "./Icons";
import { PageHeader, SearchFilter, Card, TableWrapper, Avatar, StatusBadge, ActionBtn, StarRating, SectionHeader, useToast, Modal } from "./UI";
import { apiFetch } from "../lib/apiClient";
import AllApplicationsPage from './admission/AllApplicationsPage';
import AdmissionStudentProfilesPage from './admission/StudentProfilesPage';
import AdmissionPaymentStatusPage from './admission/PaymentStatusPage';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, Legend } from "recharts";
import { MONTHLY_TREND, SERVICE_DIST, TECH_PERF } from "../lib/data";
import { KycProofModal } from "./KycApprovalsPage";

const LiveMap = dynamic(() => import('./LiveMap'), { ssr: false });
const RouteMap = dynamic(() => import('./RouteMap'), { ssr: false });


function useApiData(url, initial = []) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    try {
      setLoading(true);
      const { payload } = await apiFetch(url);
      setData(payload.data ?? payload ?? []);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [url]);

  return { data, setData, loading, error, refresh: load };
}

export function CustomersPage() {
  const { data: leads, setData: setLeads, loading, error, refresh: refreshLeads } = useApiData("/api/v2/admin/leads");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [viewMode, setViewMode] = useState("list"); // list | kanban
  const [serviceFilter, setServiceFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", pincode: "", status: "New", lostReason: "", requiredService: "", budget: 0, priority: "medium", remarks: "" });
  const [formError, setFormError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      setSaving(true);
      setFormError("");

      if (form.status === "Lost" && (!form.lostReason || form.lostReason.trim() === "")) {
        setFormError("Lost Reason is mandatory when status is Lost");
        setSaving(false);
        return;
      }

      const url = editingId ? `/api/v2/admin/leads/${editingId}` : "/api/v2/admin/leads";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.message || "Failed to save lead");
      
      await refreshLeads(); // Refresh to ensure DB state
      setShowForm(false);
      setEditingId(null);
      setForm({ name: "", email: "", phone: "", pincode: "", status: "New", lostReason: "", requiredService: "", budget: 0, priority: "medium", remarks: "" });
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEdit(lead) {
    setEditingId(lead._id || lead.id);
    setForm({
      name: lead.name || "",
      email: lead.email || "",
      phone: lead.phone || "",
      pincode: lead.pincode || "",
      status: lead.status || "New",
      lostReason: lead.lostReason || "",
      requiredService: lead.requiredService || lead.plan || lead.service || "",
      budget: lead.budget || 0,
      priority: lead.priority || "medium",
      remarks: lead.remarks || "",
    });
    setShowForm(true);
  }

  const filteredLeads = useMemo(() => leads.filter((lead) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      (lead.name || "").toLowerCase().includes(query) ||
      (lead.email || "").toLowerCase().includes(query) ||
      (lead.phone || "").toLowerCase().includes(query) ||
      String(lead.pincode || "").toLowerCase().includes(query);
    const matchesStatus = statusFilter === "All" || lead.status === statusFilter;
    const plan = lead.plan || lead.service || lead.requiredService || "";
    const matchesService = serviceFilter === "All" || plan.toLowerCase().includes(serviceFilter.toLowerCase());
    return matchesSearch && matchesStatus && matchesService;
  }), [leads, searchQuery, serviceFilter, statusFilter]);

  async function handleDelete(id) {
    if (!window.confirm("Are you sure you want to delete this lead?")) return;
    try {
      const res = await fetch(`/api/v2/admin/leads/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete lead");
      await refreshLeads(); // Persists state
    } catch (err) {
      alert(err.message);
    }
  }

  const rows = filteredLeads.map((lead, index) => leadRow(lead, index, handleDelete, startEdit));

  return (
    <div className="font-[family-name:var(--font-geist-sans)] max-w-[1400px] mx-auto">
      <PageHeader title="Lead Management" subtitle={`${filteredLeads.length} leads available`} actions={<ActionBtn icon={<PlusIcon />} onClick={() => { setShowForm(!showForm); setEditingId(null); setForm({ name: "", email: "", phone: "", pincode: "", status: "New", lostReason: "", requiredService: "", budget: 0, priority: "medium", remarks: "" }); }} label={showForm ? "Close Form" : "Add Lead"} primary />} />
      
      {showForm && (
        <Card style={{ padding: 20, marginBottom: 20 }}>
          <SectionHeader title={editingId ? "Edit Lead" : "Add New Lead"} />
          <form onSubmit={handleSubmit} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <Field label="Full Name" value={form.name} onChange={(v) => setForm({...form, name: v})} />
            <Field label="Email" value={form.email} onChange={(v) => setForm({...form, email: v})} />
            <Field label="Phone" value={form.phone} onChange={(v) => setForm({...form, phone: v})} />
            <Field label="Pincode" value={form.pincode} onChange={(v) => setForm({...form, pincode: v})} />
            <Field label="Required Service" value={form.requiredService} onChange={(v) => setForm({...form, requiredService: v})} />
            <Field label="Budget" type="number" value={form.budget} onChange={(v) => setForm({...form, budget: Number(v)})} />
            
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={LABEL_STYLE}>Priority</label>
              <select value={form.priority} onChange={(e) => setForm({...form, priority: e.target.value})} style={INPUT_STYLE}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={LABEL_STYLE}>Status</label>
              <select value={form.status} onChange={(e) => setForm({...form, status: e.target.value})} style={INPUT_STYLE}>
                <option value="New">New</option>
                <option value="Contacted">Contacted</option>
                <option value="Qualified">Qualified</option>
                <option value="Proposal Sent">Proposal Sent</option>
                <option value="Negotiation">Negotiation</option>
                <option value="Won">Won</option>
                <option value="Lost">Lost</option>
                <option value="Project Created">Project Created</option>
              </select>
            </div>

            {form.status === "Lost" && (
              <div style={{ gridColumn: "1 / -1" }}>
                <Field label="Lost Reason (Mandatory)" value={form.lostReason || ""} onChange={(v) => setForm({...form, lostReason: v})} />
              </div>
            )}

            <div style={{ gridColumn: "1 / -1" }}>
              <Field label="Remarks / Notes" value={form.remarks} onChange={(v) => setForm({...form, remarks: v})} />
            </div>
            
            <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: "#f43f5e", fontSize: 12 }}>{formError}</span>
              <button type="submit" disabled={saving} style={primaryButton}>{saving ? "Saving..." : (editingId ? "Update Lead" : "Create Lead")}</button>
            </div>
          </form>
        </Card>
      )}

      <SearchFilter
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        serviceFilter={serviceFilter}
        onServiceChange={setServiceFilter}
        placeholder="Search by name, email, phone or pincode..."
      />
      <DataCard loading={loading} error={error} empty={!filteredLeads.length} emptyText="No leads found.">
        <TableWrapper headers={["Customer", "Contact", "Plan", "Pincode", "Date", "Status", "Actions"]} rows={rows} />
      </DataCard>
    </div>
  );
}

function leadRow(lead, index, onDelete, onEdit) {
  const id = lead._id || lead.id;
  return (
    <tr key={id} style={{ borderBottom: "1px solid #f8fafc" }}>
      <td style={TD_STYLE}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Avatar initials={(lead.name || "?").charAt(0).toUpperCase()} size={36} />
          <div>
            <div style={{ fontWeight: 700, color: "#0f172a" }}>{lead.name || "Anonymous"}</div>
            <div style={{ fontSize: 11, color: "#94a3b8" }}>{lead.role || "user"}</div>
          </div>
        </div>
      </td>
      <td style={TD_STYLE}>
        <div>{lead.email}</div>
        <div style={{ fontSize: 12, color: "#94a3b8" }}>{lead.phone}</div>
      </td>
      <td style={TD_STYLE}>{lead.plan || lead.service || "—"}</td>
      <td style={TD_STYLE}>{lead.pincode || "—"}</td>
      <td style={TD_STYLE}>{formatDate(lead.createdAt)}</td>
      <td style={TD_STYLE}><StatusBadge status={lead.status || "Active"} /></td>
      <td style={TD_STYLE}>
        <div style={{ display: "flex", gap: 8 }}>
          <button title="Edit" onClick={() => onEdit(lead)} style={{ border: "none", background: "none", cursor: "pointer", color: "#64748b" }}><EditIcon /></button>
          <button title="Delete" onClick={() => onDelete(id)} style={{ border: "none", background: "none", cursor: "pointer", color: "#f43f5e" }}><TrashIcon /></button>
        </div>
      </td>
    </tr>
  );
}

export function EmployeeManagementPage() {
  const { data: users, loading, error, refresh: refreshUsers } = useApiData("/api/v2/admin/users");
  const { data: kycCandidates, refresh: refreshKycCandidates } = useApiData("/api/v2/admin/kyc/unregistered-approved");
  const toast = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [kycModalTech, setKycModalTech] = useState(null);
  const [selectedKycId, setSelectedKycId] = useState("");
  const [form, setForm] = useState({
    name: "", mobileNumber: "", password: "", role: "technician", specialty: "",
    address: "", pincode: "", skills: "", joiningDate: new Date().toISOString().split('T')[0],
    employeeStatus: "Active", kycId: ""
  });
  const [formError, setFormError] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeDetails, setEmployeeDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [modalTab, setModalTab] = useState("overview"); // overview | jobs | performance

  // Reset Password Modal State
  const [resetModalEmployee, setResetModalEmployee] = useState(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [resetShowPassword, setResetShowPassword] = useState(true);
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState("");

  // Credentials Created Modal & Manager Permissions Modal
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [permissionsModalEmp, setPermissionsModalEmp] = useState(null);
  const [permissionsForm, setPermissionsForm] = useState({
    canAssignJobs: true,
    canVerifyWork: true,
    canViewAttendance: true,
    canApproveExpenses: true,
    canManageQuotes: false,
  });
  const [savingPermissions, setSavingPermissions] = useState(false);

  function generateStrongPassword() {
    const uppers = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lowers = "abcdefghjkmnpqrstuvwxyz";
    const digits = "23456789";
    const specials = "!@#$%&*";
    const all = uppers + lowers + digits + specials;
    let pwd = "";
    pwd += uppers[Math.floor(Math.random() * uppers.length)];
    pwd += lowers[Math.floor(Math.random() * lowers.length)];
    pwd += digits[Math.floor(Math.random() * digits.length)];
    pwd += specials[Math.floor(Math.random() * specials.length)];
    for (let i = 0; i < 6; i++) {
      pwd += all[Math.floor(Math.random() * all.length)];
    }
    return pwd.split('').sort(() => 0.5 - Math.random()).join('');
  }

  function openResetPasswordModal(emp) {
    setResetModalEmployee(emp);
    setResetPasswordValue(generateStrongPassword());
    setResetShowPassword(true);
    setResetError("");
  }

  async function handleResetPasswordSubmit(e) {
    if (e) e.preventDefault();
    if (!resetModalEmployee) return;
    if (!resetPasswordValue || resetPasswordValue.length < 6) {
      setResetError("Password must be at least 6 characters long");
      return;
    }
    try {
      setResetSubmitting(true);
      setResetError("");
      const empId = resetModalEmployee._id || resetModalEmployee.id;
      const res = await fetch(`/api/v2/admin/employees/${empId}/reset-password`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: resetPasswordValue }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to reset password");
      }
      toast(data.message || `Password reset successfully for ${resetModalEmployee.name}`, { type: "success" });
      setResetModalEmployee(null);
    } catch (err) {
      setResetError(err.message);
      toast(err.message || "Failed to reset password", { type: "error" });
    } finally {
      setResetSubmitting(false);
    }
  }

  // Filter for staff members (technician, manager, admin)
  const employees = useMemo(() => {
    return users.filter(u => ['technician', 'manager', 'admin'].includes(u.role) && ((u.userType || 'member') === 'member' || u.isApproved === true));
  }, [users]);

  // Load employee profile popup details
  async function viewEmployeeProfile(employee) {
    setSelectedEmployee(employee);
    setModalTab("overview");
    setLoadingDetails(true);
    try {
      const res = await fetch(`/api/v2/admin/users/${employee._id || employee.id}`, { credentials: "include" });
      const payload = await res.json();
      if (res.ok) {
        setEmployeeDetails(payload.data);
      } else {
        alert(payload.message || "Failed to load employee profile details");
      }
    } catch (err) {
      alert("Error loading profile details: " + err.message);
    } finally {
      setLoadingDetails(false);
    }
  }

  async function toggleEmployeeStatus(emp) {
    const nextStatus = (emp.employeeStatus || 'Active') === 'Active' ? 'Inactive' : 'Active';
    try {
      const { payload } = await apiFetch(`/api/v2/admin/users/${emp._id || emp.id}`, {
        method: "PUT",
        body: { employeeStatus: nextStatus }
      });
      alert(`Employee status updated to ${nextStatus}`);
      await refreshUsers();
      // Reload details inside modal
      const detailsRes = await fetch(`/api/v2/admin/users/${emp._id || emp.id}`, { credentials: "include" });
      const detailsPayload = await detailsRes.json();
      if (detailsRes.ok) {
        setEmployeeDetails(detailsPayload.data);
      }
    } catch (err) {
      alert("Error updating status: " + err.message);
    }
  }

  async function toggleAccountApproval(emp) {
    const nextApproved = !Boolean(emp.isApproved);
    try {
      const { payload } = await apiFetch(`/api/v2/admin/employees/${emp._id || emp.id}/approve`, {
        method: "PATCH",
        body: { isApproved: nextApproved }
      });
      alert(payload?.message || (nextApproved ? "Account approved" : "Account approval revoked"));
      await refreshUsers();
      if (employeeDetails && (employeeDetails._id === emp._id || employeeDetails.id === emp.id)) {
        setEmployeeDetails((prev) => prev ? { ...prev, isApproved: nextApproved } : prev);
      }
    } catch (err) {
      alert("Error updating approval: " + err.message);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      setSaving(true);
      setFormError("");
      const url = editingId ? `/api/v2/admin/users/${editingId}` : "/api/v2/admin/users";
      const method = editingId ? "PUT" : "POST";
      
      const payload = {
        ...form,
        skills: form.skills.split(',').map(s => s.trim()).filter(Boolean),
        serviceCategories: form.specialty ? [form.specialty] : [],
        userType: 'member'
      };

      if (editingId && (!form.password || !form.password.trim())) {
        delete payload.password;
      }

      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to save user");
      
      if (!editingId) {
        toast(`Employee registered! Mobile: ${data.data?.mobileNumber || form.mobileNumber}`, { type: "success" });
        setCreatedCredentials({
          name: data.data?.name || form.name,
          role: data.data?.role || form.role,
          employeeCode: data.data?.employeeCode || data.data?.employeeId || "Generated",
          mobileNumber: data.data?.mobileNumber || form.mobileNumber,
          password: form.password,
        });
      } else {
        toast("Employee account updated successfully", { type: "success" });
      }
      
      await refreshUsers();
      await refreshKycCandidates();
      setSelectedKycId("");
      setShowForm(false);
      setEditingId(null);
      setForm({
        name: "", mobileNumber: "", password: "", role: "technician", specialty: "",
        address: "", pincode: "", skills: "", joiningDate: new Date().toISOString().split('T')[0],
        employeeStatus: "Active", kycId: ""
      });
    } catch (err) {
      setFormError(err.message);
      toast(err.message || "Failed to save employee", { type: "error" });
    } finally {
      setSaving(false);
    }
  }

  function startEdit(emp) {
    setEditingId(emp._id || emp.id);
    setForm({
      name: emp.name,
      mobileNumber: emp.mobileNumber,
      role: emp.role,
      password: "",
      specialty: emp.specialty || "",
      address: emp.address || "",
      pincode: emp.pincode || "",
      skills: (emp.skills || []).join(', '),
      joiningDate: emp.joiningDate ? new Date(emp.joiningDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      employeeStatus: emp.employeeStatus || "Active"
    });
    setShowForm(true);
  }

  async function handleDelete(id) {
    if (!window.confirm("Are you sure you want to delete this employee?")) return;
    try {
      const res = await fetch(`/api/v2/admin/users/${id}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("Failed to delete user");
      await refreshUsers();
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div>
      <PageHeader 
        title="Employee Management" 
        subtitle={`${employees.length} staff members registered`} 
        actions={<ActionBtn icon={<PlusIcon />} onClick={() => { setShowForm(!showForm); setEditingId(null); setForm({ name: "", mobileNumber: "", password: "", role: "technician", specialty: "", address: "", pincode: "", skills: "", joiningDate: new Date().toISOString().split('T')[0], employeeStatus: "Active" }); }} label={showForm ? "Close Form" : "Register Employee"} primary />} 
      />

      {showForm && (
        <Card style={{ padding: 20, marginBottom: 20 }}>
          <SectionHeader title={editingId ? "Edit Employee Account" : "Register New Employee"} />
          {!editingId && (
            <div style={{ marginBottom: 16, padding: 14, borderRadius: 12, background: "#eff6ff", border: "1px solid #bfdbfe" }}>
              <label style={{ ...LABEL_STYLE, color: "#1e3a8a", display: "block", marginBottom: 6 }}>
                Select KYC-Approved Candidate (Auto-Fill)
              </label>
              <select
                value={selectedKycId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setSelectedKycId(cid);
                  if (!cid) {
                    setForm((prev) => ({ ...prev, kycId: "" }));
                    return;
                  }
                  const cand = (kycCandidates || []).find((c) => (c.kycId || c.id) === cid);
                  if (cand) {
                    setForm((prev) => ({
                      ...prev,
                      kycId: cand.kycId || cand.id,
                      name: cand.fullName || prev.name,
                      mobileNumber: cand.mobileNumber || prev.mobileNumber,
                      specialty: cand.specialty || prev.specialty,
                      address: cand.address || prev.address,
                      pincode: cand.pincode || prev.pincode,
                      skills: Array.isArray(cand.skills) ? cand.skills.join(", ") : (cand.skills || prev.skills),
                    }));
                  }
                }}
                style={{ ...INPUT_STYLE, width: "100%", background: "#fff" }}
              >
                <option value="">
                  {kycCandidates && kycCandidates.length > 0
                    ? `-- Choose from ${kycCandidates.length} KYC-Approved Candidate(s) --`
                    : "-- No unregistered KYC-approved candidates available --"}
                </option>
                {(kycCandidates || []).map((c) => (
                  <option key={c.kycId || c.id} value={c.kycId || c.id}>
                    {c.fullName || "Unnamed"} — {c.mobileNumber} ({c.specialty || (c.skills && c.skills[0]) || "Technician"})
                  </option>
                ))}
              </select>
            </div>
          )}
          <form onSubmit={handleSubmit} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <Field label="Full Name" value={form.name} onChange={(v) => setForm({...form, name: v})} />
            <Field label="Mobile Number" value={form.mobileNumber} onChange={(v) => setForm({...form, mobileNumber: v})} />
            <Field
              label={editingId ? "New Password (leave blank to keep current)" : "Password"}
              value={form.password}
              type="text"
              placeholder={editingId ? "Leave blank to keep current" : "Enter password"}
              onChange={(v) => setForm({...form, password: v})}
            />
            <Field label="Specialty / Category" value={form.specialty} onChange={(v) => setForm({...form, specialty: v})} />
            <Field label="Address" value={form.address} onChange={(v) => setForm({...form, address: v})} />
            <Field label="Pincode" value={form.pincode} onChange={(v) => setForm({...form, pincode: v})} />
            <Field label="Skills (Comma Separated)" value={form.skills} onChange={(v) => setForm({...form, skills: v})} />
            <Field label="Joining Date" type="date" value={form.joiningDate} onChange={(v) => setForm({...form, joiningDate: v})} />
            
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={LABEL_STYLE}>Role</label>
              <select value={form.role} onChange={(e) => setForm({...form, role: e.target.value})} style={INPUT_STYLE}>
                <option value="technician">Technician</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={LABEL_STYLE}>Employee Status</label>
              <select value={form.employeeStatus} onChange={(e) => setForm({...form, employeeStatus: e.target.value})} style={INPUT_STYLE}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: "#f43f5e", fontSize: 12 }}>{formError}</span>
              <button type="submit" disabled={saving} style={primaryButton}>{saving ? "Saving..." : (editingId ? "Update Employee" : "Register Employee")}</button>
            </div>
          </form>
        </Card>
      )}

      <DataCard loading={loading} error={error} empty={!employees.length} emptyText="No employees found.">
        <TableWrapper
          headers={["Employee ID / Code", "Employee Details", "Role", "Specialty", "Availability", "Status", "Actions"]}
          rows={employees.map((u) => (
            <tr key={u._id || u.id} style={{ borderBottom: "1px solid #f8fafc" }}>
              <td style={TD_STYLE}>
                <div style={{ fontWeight: 800, color: "#1e293b" }}>{u.employeeId || "—"}</div>
                <div style={{ fontSize: 11, color: "#64748b" }}>Code: {u.employeeCode || "—"}</div>
              </td>
              <td style={TD_STYLE}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <Avatar initials={(u.name || "?").charAt(0)} size={34} />
                  <div>
                    <div style={{ fontWeight: 700, color: "#0f172a", cursor: "pointer", textDecoration: "underline" }} onClick={() => viewEmployeeProfile(u)}>{u.name}</div>
                    <div style={{ fontSize: 12, color: "#64748b" }}>{u.mobileNumber}</div>
                  </div>
                </div>
              </td>
              <td style={TD_STYLE}><span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: u.role === "manager" ? "#6366f1" : (u.role === "admin" ? "#ef4444" : "#10b981") }}>{u.role}</span></td>
              <td style={TD_STYLE}>{u.specialty || "—"}</td>
              <td style={TD_STYLE}>
                <span style={{
                  padding: "4px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700,
                  background: u.availabilityStatus === 'ONLINE' ? '#dcfce7' : (u.availabilityStatus === 'BUSY' ? '#fef9c3' : '#f1f5f9'),
                  color: u.availabilityStatus === 'ONLINE' ? '#15803d' : (u.availabilityStatus === 'BUSY' ? '#854d0e' : '#475569')
                }}>
                  {u.availabilityStatus || 'OFFLINE'}
                </span>
              </td>
              <td style={TD_STYLE}>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  <span style={{
                    padding: "4px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700,
                    background: (u.employeeStatus || u.status) === 'Active' ? '#dcfce7' : '#fee2e2',
                    color: (u.employeeStatus || u.status) === 'Active' ? '#15803d' : '#b91c1c'
                  }}>
                    {u.employeeStatus || 'Active'}
                  </span>
                  {['technician', 'manager'].includes(u.role) && (
                    <span style={{
                      padding: "4px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700,
                      background: u.isApproved ? '#dbeafe' : '#fef3c7',
                      color: u.isApproved ? '#1d4ed8' : '#b45309'
                    }}>
                      {u.isApproved ? 'Approved' : 'Pending Approval'}
                    </span>
                  )}
                </div>
              </td>
              <td style={TD_STYLE}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  {['technician', 'manager'].includes(u.role) && (
                    <button
                      type="button"
                      onClick={() => toggleAccountApproval(u)}
                      style={{
                        border: "none",
                        borderRadius: 6,
                        padding: "4px 10px",
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                        background: u.isApproved ? "#fee2e2" : "#16a34a",
                        color: u.isApproved ? "#b91c1c" : "#ffffff",
                      }}
                    >
                      {u.isApproved ? "Revoke Approval" : "Approve Account"}
                    </button>
                  )}
                  <button title="View Profile" onClick={() => viewEmployeeProfile(u)} style={{ border: "none", background: "none", cursor: "pointer", color: "#6366f1", fontSize: 12, fontWeight: 700 }}>Profile</button>
                  <button title="KYC Proofs" onClick={() => setKycModalTech(u)} style={{ border: "1px solid #cbd5e1", borderRadius: 6, padding: "3px 8px", background: "#f8fafc", cursor: "pointer", color: "#334155", fontSize: 11, fontWeight: 700 }}>KYC Proofs</button>
                  {u.role === "manager" && (
                    <button
                      type="button"
                      onClick={() => {
                        setPermissionsModalEmp(u);
                        setPermissionsForm({
                          canAssignJobs: u.managerPermissions?.canAssignJobs !== false,
                          canVerifyWork: u.managerPermissions?.canVerifyWork !== false,
                          canViewAttendance: u.managerPermissions?.canViewAttendance !== false,
                          canApproveExpenses: u.managerPermissions?.canApproveExpenses !== false,
                          canManageQuotes: Boolean(u.managerPermissions?.canManageQuotes),
                        });
                      }}
                      style={{ border: "1px solid #c7d2fe", borderRadius: 6, padding: "3px 8px", background: "#eef2ff", cursor: "pointer", color: "#4338ca", fontSize: 11, fontWeight: 700 }}
                    >
                      Permissions
                    </button>
                  )}
                  <button title="Edit" onClick={() => startEdit(u)} style={{ border: "none", background: "none", cursor: "pointer", color: "#64748b" }}><EditIcon /></button>
                  <button title="Reset Password" onClick={() => openResetPasswordModal(u)} style={{ border: "none", background: "none", cursor: "pointer", color: "#d97706", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><KeyIcon /></button>
                  {u.role !== 'admin' && (
                    <button title="Delete" onClick={() => handleDelete(u._id || u.id)} style={{ border: "none", background: "none", cursor: "pointer", color: "#f43f5e" }}><TrashIcon /></button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        />
      </DataCard>

      {/* Employee Profile Popup Modal */}
      {createdCredentials && (
        <Modal open={true} title="Credentials Created" onClose={() => setCreatedCredentials(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 12, padding: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#166534", marginBottom: 8 }}>
                Employee Account Ready for {createdCredentials.name} ({createdCredentials.role})
              </div>
              <div style={{ fontSize: 13, color: "#0f172a", display: "grid", gap: 6 }}>
                <div><strong>Employee ID / Code:</strong> <span style={{ fontFamily: "monospace", fontWeight: 800 }}>{createdCredentials.employeeCode}</span></div>
                <div><strong>Mobile Number (Login ID):</strong> <span style={{ fontFamily: "monospace", fontWeight: 800 }}>{createdCredentials.mobileNumber}</span></div>
                <div><strong>Password:</strong> <span style={{ fontFamily: "monospace", fontWeight: 800 }}>{createdCredentials.password}</span></div>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                onClick={() => {
                  const text = `TechBes Login Credentials\nName: ${createdCredentials.name}\nEmployee ID: ${createdCredentials.employeeCode}\nMobile (Login ID): ${createdCredentials.mobileNumber}\nPassword: ${createdCredentials.password}`;
                  navigator.clipboard?.writeText(text);
                  toast("Credentials copied to clipboard!");
                }}
                style={primaryButton}
              >
                Copy Credentials to Share
              </button>
              <button
                type="button"
                onClick={() => setCreatedCredentials(null)}
                style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontWeight: 700 }}
              >
                Done
              </button>
            </div>
          </div>
        </Modal>
      )}

      {permissionsModalEmp && (
        <Modal open={true} title={`Manager Permissions — ${permissionsModalEmp.name}`} onClose={() => setPermissionsModalEmp(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {[
              { key: "canAssignJobs", label: "Dispatch & Assign Jobs (canAssignJobs)" },
              { key: "canVerifyWork", label: "Verify Completion & Work Proofs (canVerifyWork)" },
              { key: "canViewAttendance", label: "View Team Status & Attendance (canViewAttendance)" },
              { key: "canApproveExpenses", label: "Review & Approve Expenses (canApproveExpenses)" },
              { key: "canManageQuotes", label: "Manage Customer Quotes (canManageQuotes)" },
            ].map((item) => (
              <label key={item.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", borderRadius: 10, border: "1px solid #e2e8f0", background: "#f8fafc", cursor: "pointer" }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(permissionsForm[item.key])}
                  onChange={(e) => setPermissionsForm({ ...permissionsForm, [item.key]: e.target.checked })}
                  style={{ width: 18, height: 18 }}
                />
              </label>
            ))}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
              <button type="button" onClick={() => setPermissionsModalEmp(null)} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontWeight: 600 }}>Cancel</button>
              <button
                type="button"
                disabled={savingPermissions}
                onClick={async () => {
                  try {
                    setSavingPermissions(true);
                    await apiFetch(`/api/v2/admin/employees/${permissionsModalEmp._id || permissionsModalEmp.id}/permissions`, {
                      method: "PATCH",
                      body: { managerPermissions: permissionsForm },
                    });
                    toast("Manager permissions updated!");
                    setPermissionsModalEmp(null);
                    await refreshUsers();
                  } catch (err) {
                    toast(err.message || "Failed to update permissions", { duration: 4000 });
                  } finally {
                    setSavingPermissions(false);
                  }
                }}
                style={primaryButton}
              >
                {savingPermissions ? "Saving..." : "Save Permissions"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {kycModalTech && (
        <KycProofModal tech={kycModalTech} onClose={() => setKycModalTech(null)} />
      )}
      {selectedEmployee && (
        <Modal open={!!selectedEmployee} onClose={() => setSelectedEmployee(null)} title={`Employee Profile: ${selectedEmployee.name}`}>
          {loadingDetails ? (
            <div style={{ padding: 40, textAlign: "center", color: "#64748b" }}>Loading detailed employee records...</div>
          ) : employeeDetails ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 20, maxHeight: "80vh", overflowY: "auto", paddingRight: 10 }}>
              {/* Header card */}
              <div style={{ display: "flex", gap: 16, background: "#f8fafc", padding: 16, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                <Avatar initials={(employeeDetails.name || "?").charAt(0)} size={60} />
                <div style={{ flex: 1 }}>
                  <h3 style={{ margin: 0, color: "#0f172a", fontSize: 18, fontWeight: 800 }}>{employeeDetails.name}</h3>
                  <div style={{ fontSize: 13, color: "#475569", marginTop: 4 }}>ID: <strong>{employeeDetails.employeeId || "—"}</strong> | Code: <strong>{employeeDetails.employeeCode || "—"}</strong></div>
                  <div style={{ fontSize: 13, color: "#64748b" }}>Joined on: {employeeDetails.joiningDate ? formatDate(employeeDetails.joiningDate) : "—"}</div>
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 4, background: "#e0e7ff", color: "#4338ca", textTransform: "uppercase" }}>{employeeDetails.role}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 4, background: employeeDetails.availabilityStatus === 'ONLINE' ? '#dcfce7' : (employeeDetails.availabilityStatus === 'BUSY' ? '#fef9c3' : '#f1f5f9'), color: employeeDetails.availabilityStatus === 'ONLINE' ? '#15803d' : (employeeDetails.availabilityStatus === 'BUSY' ? '#854d0e' : '#475569') }}>{employeeDetails.availabilityStatus || 'OFFLINE'}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 4, background: (employeeDetails.employeeStatus || 'Active') === 'Active' ? '#dcfce7' : '#fee2e2', color: (employeeDetails.employeeStatus || 'Active') === 'Active' ? '#15803d' : '#b91c1c' }}>{(employeeDetails.employeeStatus || 'Active')}</span>
                  </div>
                </div>
              </div>

              {/* Tab Navigation */}
              <div style={{ display: "flex", gap: 10, borderBottom: "1px solid #cbd5e1", paddingBottom: 10 }}>
                <button type="button" onClick={() => setModalTab("overview")} style={{
                  padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 13,
                  background: modalTab === "overview" ? "#4f46e5" : "none", color: modalTab === "overview" ? "#fff" : "#475569"
                }}>Overview</button>
                <button type="button" onClick={() => setModalTab("jobs")} style={{
                  padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 13,
                  background: modalTab === "jobs" ? "#4f46e5" : "none", color: modalTab === "jobs" ? "#fff" : "#475569"
                }}>Job History</button>
                <button type="button" onClick={() => setModalTab("performance")} style={{
                  padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 13,
                  background: modalTab === "performance" ? "#4f46e5" : "none", color: modalTab === "performance" ? "#fff" : "#475569"
                }}>Performance & Attendance</button>
              </div>

              {/* Tab Content */}
              {modalTab === "overview" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                    <DetailField label="Employee ID" value={employeeDetails.employeeId} />
                    <DetailField label="Employee Code" value={employeeDetails.employeeCode} />
                    <DetailField label="Full Name" value={employeeDetails.name} />
                    <DetailField label="Mobile Number" value={employeeDetails.mobileNumber} />
                    <DetailField label="Email Address" value={employeeDetails.email} />
                    <DetailField label="Role" value={employeeDetails.role} />
                    <DetailField label="Specialty" value={employeeDetails.specialty || "None"} />
                    <DetailField label="Availability Status" value={employeeDetails.availabilityStatus || 'OFFLINE'} />
                    <DetailField label="Active/Inactive Status" value={employeeDetails.employeeStatus || "Active"} />
                    <DetailField label="Joined Date" value={employeeDetails.joiningDate ? formatDate(employeeDetails.joiningDate) : "—"} />
                    <DetailField label="Last Active Time" value={employeeDetails.lastSeen ? new Date(employeeDetails.lastSeen).toLocaleString("en-IN") : "—"} />
                  </div>

                  {/* Skills and Specialty */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#475569" }}>Skills:</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {(employeeDetails.skills || []).map((s, idx) => (
                        <span key={idx} style={{ padding: "4px 10px", background: "#f1f5f9", borderRadius: 8, fontSize: 12, color: "#334155", fontWeight: 600 }}>{s}</span>
                      ))}
                      {(!employeeDetails.skills || employeeDetails.skills.length === 0) && <span style={{ fontSize: 12, color: "#94a3b8" }}>None specified</span>}
                    </div>
                  </div>

                  {/* Address and Coverage */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 12, color: "#64748b", fontWeight: 700 }}>Residential Address</div>
                      <div style={{ fontSize: 13, color: "#334155", marginTop: 4 }}>{employeeDetails.address || "No address stored"}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: "#64748b", fontWeight: 700 }}>Pincode Coverage</div>
                      <div style={{ fontSize: 13, color: "#334155", marginTop: 4 }}>{employeeDetails.pincode || "—"}</div>
                    </div>
                  </div>

                  {/* Current Active Job */}
                  <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", padding: 16, borderRadius: 12 }}>
                    <h4 style={{ margin: "0 0 8px 0", fontSize: 14, color: "#1e3a8a", fontWeight: 700 }}>Current Active Job</h4>
                    {(() => {
                      const activeJob = (employeeDetails.jobs || []).find(j => 
                        j._id === employeeDetails.activeJobId || 
                        (typeof employeeDetails.activeJobId === 'object' && employeeDetails.activeJobId?._id === j._id) ||
                        ['accepted', 'travelling', 'arrived', 'working', 'in_progress', 'started'].includes(j.status)
                      );
                      if (activeJob) {
                        return (
                          <div>
                            <div style={{ fontWeight: 700, color: "#1e40af", fontSize: 13 }}>{activeJob.title || activeJob.serviceName}</div>
                            <div style={{ fontSize: 12, color: "#3b82f6", marginTop: 4 }}>
                              Booking ID: <strong>{activeJob.bookingNumber || activeJob.bookingId || activeJob._id}</strong> | Status: <StatusBadge status={activeJob.status} />
                            </div>
                          </div>
                        );
                      }
                      return <div style={{ fontSize: 13, color: "#1e40af" }}>No active job currently assigned.</div>;
                    })()}
                  </div>

                  {/* Action buttons inside Overview */}
                  <div style={{ display: "flex", gap: 12, marginTop: 10, flexWrap: "wrap" }}>
                    <button type="button" onClick={() => { startEdit(employeeDetails); setSelectedEmployee(null); }} style={primaryButton}>Edit Employee</button>
                    <button type="button" onClick={() => toggleEmployeeStatus(employeeDetails)} style={{
                      border: "none", borderRadius: 12, fontWeight: 700, padding: "10px 16px", cursor: "pointer",
                      background: (employeeDetails.employeeStatus || 'Active') === 'Active' ? '#fee2e2' : '#dcfce7',
                      color: (employeeDetails.employeeStatus || 'Active') === 'Active' ? '#b91c1c' : '#15803d'
                    }}>
                      {(employeeDetails.employeeStatus || 'Active') === 'Active' ? "Disable Employee" : "Enable Employee"}
                    </button>
                    {['technician', 'manager'].includes(employeeDetails.role) && (
                      <button type="button" onClick={() => toggleAccountApproval(employeeDetails)} style={{
                        border: "none", borderRadius: 12, fontWeight: 700, padding: "10px 16px", cursor: "pointer",
                        background: employeeDetails.isApproved ? '#fee2e2' : '#16a34a',
                        color: employeeDetails.isApproved ? '#b91c1c' : '#ffffff'
                      }}>
                        {employeeDetails.isApproved ? "Revoke Approval" : "Approve Account"}
                      </button>
                    )}
                    <button type="button" onClick={() => setModalTab("jobs")} style={{ border: "1px solid #cbd5e1", borderRadius: 12, background: "#fff", color: "#475569", fontWeight: 700, padding: "10px 16px", cursor: "pointer" }}>View Job History</button>
                    <button type="button" onClick={() => setModalTab("performance")} style={{ border: "1px solid #cbd5e1", borderRadius: 12, background: "#fff", color: "#475569", fontWeight: 700, padding: "10px 16px", cursor: "pointer" }}>View Performance History</button>
                  </div>
                </div>
              )}

              {modalTab === "jobs" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {/* Grid statistics */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 12, borderRadius: 8, textAlign: "center" }}>
                      <div style={{ fontSize: 12, color: "#64748b" }}>Assigned Jobs</div>
                      <div style={{ fontSize: 20, fontWeight: 800, color: "#0f172a", marginTop: 4 }}>{employeeDetails.stats?.assignedJobs || 0}</div>
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 12, borderRadius: 8, textAlign: "center" }}>
                      <div style={{ fontSize: 12, color: "#64748b" }}>Completed Jobs</div>
                      <div style={{ fontSize: 20, fontWeight: 800, color: "#16a34a", marginTop: 4 }}>{employeeDetails.stats?.completedJobs || 0}</div>
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 12, borderRadius: 8, textAlign: "center" }}>
                      <div style={{ fontSize: 12, color: "#64748b" }}>Cancelled Jobs</div>
                      <div style={{ fontSize: 20, fontWeight: 800, color: "#dc2626", marginTop: 4 }}>
                        {(employeeDetails.jobs || []).filter(j => j.status === 'cancelled').length}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 style={{ margin: "0 0 10px 0", fontSize: 14, color: "#0f172a", borderBottom: "1px solid #e2e8f0", paddingBottom: 6 }}>Assigned & Completed Jobs</h4>
                    <div style={{ maxHeight: 300, overflowY: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                        <thead>
                          <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", color: "#64748b", fontWeight: 700 }}>
                            <th style={{ padding: 8, textAlign: "left" }}>Booking #</th>
                            <th style={{ padding: 8, textAlign: "left" }}>Service</th>
                            <th style={{ padding: 8, textAlign: "left" }}>Status</th>
                            <th style={{ padding: 8, textAlign: "left" }}>Completed Date</th>
                            <th style={{ padding: 8, textAlign: "right" }}>Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(employeeDetails.jobs || []).map((j, idx) => (
                            <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                              <td style={{ padding: 8, fontWeight: 700 }}>{j.bookingNumber || j.bookingId || "—"}</td>
                              <td style={{ padding: 8 }}>{j.serviceName || j.title}</td>
                              <td style={{ padding: 8 }}><StatusBadge status={j.status} /></td>
                              <td style={{ padding: 8 }}>{j.completedAt ? formatDate(j.completedAt) : "—"}</td>
                              <td style={{ padding: 8, textAlign: "right", fontWeight: 700 }}>₹{j.price || j.amount || 0}</td>
                            </tr>
                          ))}
                          {(!employeeDetails.jobs || employeeDetails.jobs.length === 0) && (
                            <tr>
                              <td colSpan={5} style={{ padding: 12, textAlign: "center", color: "#94a3b8" }}>No jobs assigned yet.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {modalTab === "performance" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                  {/* Grid metrics */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 12, borderRadius: 8, textAlign: "center" }}>
                      <div style={{ fontSize: 12, color: "#64748b" }}>Performance Score</div>
                      <div style={{ fontSize: 20, fontWeight: 800, color: (employeeDetails.performanceScore || 100) >= 80 ? "#16a34a" : ((employeeDetails.performanceScore || 100) >= 50 ? "#eab308" : "#dc2626"), marginTop: 4 }}>
                        {employeeDetails.performanceScore ?? 100}
                      </div>
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 12, borderRadius: 8, textAlign: "center" }}>
                      <div style={{ fontSize: 12, color: "#64748b" }}>Customer Ratings</div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: "#eab308", marginTop: 4, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                        ★ {employeeDetails.stats?.rating || "5.0"}
                      </div>
                    </div>
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 12, borderRadius: 8, textAlign: "center" }}>
                      <div style={{ fontSize: 12, color: "#64748b" }}>Penalty Points</div>
                      <div style={{ fontSize: 20, fontWeight: 800, color: (employeeDetails.penaltyPoints || 0) > 0 ? "#dc2626" : "#475569", marginTop: 4 }}>
                        {employeeDetails.penaltyPoints ?? 0}
                      </div>
                    </div>
                  </div>

                  {/* Attendance log */}
                  <div>
                    <h4 style={{ margin: "0 0 10px 0", fontSize: 14, color: "#0f172a", borderBottom: "1px solid #e2e8f0", paddingBottom: 6 }}>Attendance Log</h4>
                    <div style={{ maxHeight: 150, overflowY: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                        <thead>
                          <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", color: "#64748b", fontWeight: 700 }}>
                            <th style={{ padding: 6, textAlign: "left" }}>Date</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Clock In</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Clock Out</th>
                            <th style={{ padding: 6, textAlign: "right" }}>Working Hours</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(employeeDetails.attendanceHistory || []).map((att, idx) => (
                            <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                              <td style={{ padding: 6 }}>{att.date}</td>
                              <td style={{ padding: 6 }}>{new Date(att.loginTime).toLocaleTimeString()}</td>
                              <td style={{ padding: 6 }}>{att.logoutTime ? new Date(att.logoutTime).toLocaleTimeString() : "—"}</td>
                              <td style={{ padding: 6, textAlign: "right" }}>{att.workingHours?.toFixed(1) || 0} hrs</td>
                            </tr>
                          ))}
                          {(!employeeDetails.attendanceHistory || employeeDetails.attendanceHistory.length === 0) && (
                            <tr>
                              <td colSpan={4} style={{ padding: 12, textAlign: "center", color: "#94a3b8" }}>No attendance history recorded.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Penalties */}
                  <div>
                    <h4 style={{ margin: "0 0 10px 0", fontSize: 14, color: "#0f172a", borderBottom: "1px solid #e2e8f0", paddingBottom: 6 }}>Penalties List</h4>
                    <div style={{ maxHeight: 120, overflowY: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                        <thead>
                          <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", color: "#64748b", fontWeight: 700 }}>
                            <th style={{ padding: 6, textAlign: "left" }}>Date</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Reason</th>
                            <th style={{ padding: 6, textAlign: "right" }}>Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(employeeDetails.penalties || []).map((p, idx) => (
                            <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                              <td style={{ padding: 6 }}>{p.penaltyDate ? new Date(p.penaltyDate).toLocaleDateString() : "—"}</td>
                              <td style={{ padding: 6 }}>{p.reason || "Auto Penalty"}</td>
                              <td style={{ padding: 6, textAlign: "right", color: "#dc2626", fontWeight: 700 }}>₹{p.amount || 0}</td>
                            </tr>
                          ))}
                          {(!employeeDetails.penalties || employeeDetails.penalties.length === 0) && (
                            <tr>
                              <td colSpan={3} style={{ padding: 12, textAlign: "center", color: "#94a3b8" }}>No penalties issued.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Feedbacks / Reviews */}
                  <div>
                    <h4 style={{ margin: "0 0 10px 0", fontSize: 14, color: "#0f172a", borderBottom: "1px solid #e2e8f0", paddingBottom: 6 }}>Customer Reviews</h4>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 150, overflowY: "auto" }}>
                      {(employeeDetails.reviews || []).map((f, idx) => (
                        <div key={idx} style={{ border: "1px solid #e2e8f0", padding: 10, borderRadius: 8, fontSize: 13 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                            <span>Rating: <strong style={{ color: "#eab308" }}>★ {f.rating}</strong></span>
                            <span style={{ color: "#94a3b8", fontSize: 11 }}>{f.createdAt ? formatDate(f.createdAt) : "—"}</span>
                          </div>
                          <div style={{ color: "#475569", marginTop: 4 }}>{f.comment || "No comment left"}</div>
                        </div>
                      ))}
                      {(!employeeDetails.reviews || employeeDetails.reviews.length === 0) && (
                        <div style={{ fontSize: 12, color: "#94a3b8", padding: 4, textAlign: "center" }}>No reviews submitted yet.</div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: 40, textAlign: "center", color: "#ef4444" }}>Failed to load profile.</div>
          )}
        </Modal>
      )}

      {/* Reset Password Modal */}
      {resetModalEmployee && (
        <Modal open={!!resetModalEmployee} onClose={() => setResetModalEmployee(null)} title="Reset Employee Password">
          <form onSubmit={handleResetPasswordSubmit} style={{ display: "flex", flexDirection: "column", gap: 16, padding: "8px 4px" }}>
            {/* Employee Summary Card */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" }}>
              <Avatar initials={(resetModalEmployee.name || "?").charAt(0)} size={42} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: "#0f172a" }}>{resetModalEmployee.name}</div>
                <div style={{ fontSize: 12, color: "#64748b" }}>Mobile: <strong style={{ color: "#334155" }}>{resetModalEmployee.mobileNumber}</strong></div>
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", padding: "3px 8px", borderRadius: 4, background: resetModalEmployee.role === "manager" ? "#e0e7ff" : (resetModalEmployee.role === "admin" ? "#fee2e2" : "#dcfce7"), color: resetModalEmployee.role === "manager" ? "#4338ca" : (resetModalEmployee.role === "admin" ? "#b91c1c" : "#15803d") }}>
                {resetModalEmployee.role}
              </span>
            </div>

            {/* Password input & controls */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label style={LABEL_STYLE}>New Password</label>
                <button
                  type="button"
                  onClick={() => setResetPasswordValue(generateStrongPassword())}
                  style={{ background: "none", border: "none", color: "#6366f1", fontSize: 12, fontWeight: 600, cursor: "pointer", textDecoration: "underline" }}
                >
                  ⚡ Generate Strong Password
                </button>
              </div>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input
                  type={resetShowPassword ? "text" : "password"}
                  value={resetPasswordValue}
                  onChange={(e) => setResetPasswordValue(e.target.value)}
                  placeholder="Enter at least 6 characters"
                  style={{ ...INPUT_STYLE, paddingRight: 80 }}
                />
                <div style={{ position: "absolute", right: 8, display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    title={resetShowPassword ? "Hide password" : "Show password"}
                    onClick={() => setResetShowPassword(!resetShowPassword)}
                    style={{ border: "none", background: "none", cursor: "pointer", color: "#64748b", fontSize: 12, padding: "2px 4px" }}
                  >
                    {resetShowPassword ? "Hide" : "Show"}
                  </button>
                  <button
                    type="button"
                    title="Copy to clipboard"
                    onClick={() => {
                      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                        navigator.clipboard.writeText(resetPasswordValue);
                        toast("Password copied to clipboard!", { type: "info" });
                      }
                    }}
                    style={{ border: "none", background: "none", cursor: "pointer", color: "#6366f1", fontSize: 12, padding: "2px 4px" }}
                  >
                    Copy
                  </button>
                </div>
              </div>
              <span style={{ fontSize: 11, color: "#64748b" }}>Minimum 6 characters. The employee can immediately log into the app with this password.</span>
            </div>

            {resetError && (
              <div style={{ padding: "8px 12px", background: "#fee2e2", border: "1px solid #fecaca", borderRadius: 6, color: "#b91c1c", fontSize: 12 }}>
                {resetError}
              </div>
            )}

            {/* Modal Footer Actions */}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
              <button
                type="button"
                onClick={() => setResetModalEmployee(null)}
                style={{ padding: "8px 16px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", color: "#475569", fontWeight: 600, fontSize: 13, cursor: "pointer" }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetSubmitting}
                style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#d97706", color: "#fff", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
              >
                {resetSubmitting ? "Resetting..." : "Confirm Reset Password"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function StatusChip({ status }) {
  const styles = {
    submitted: { bg: "#fef3c7", text: "#d97706" }, // Amber
    approved: { bg: "#d1fae5", text: "#059669" }, // Emerald
    draft: { bg: "#f1f5f9", text: "#475569" }, // Gray
    in_progress: { bg: "#eff6ff", text: "#2563eb" }, // Blue
  };
  const current = styles[status] || styles.draft;
  return (
    <span style={{
      padding: "4px 10px",
      borderRadius: "9999px",
      fontSize: "11px",
      fontWeight: 700,
      background: current.bg,
      color: current.text,
      textTransform: "uppercase",
      letterSpacing: "0.5px"
    }}>
      {status === "in_progress" ? "In Progress" : status}
    </span>
  );
}

function PhotoCategoryBox({ title, urls, onView }) {
  const photo = urls && urls.length > 0 ? urls[0] : null;
  return (
    <div style={{ border: "1px solid #e2e8f0", padding: "10px", borderRadius: "12px", background: "#f8fafc", textAlign: "center" }}>
      <span style={{ fontSize: "10px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", display: "block", marginBottom: "8px" }}>{title}</span>
      {photo ? (
        <div 
          onClick={() => onView(photo)}
          style={{ height: "100px", borderRadius: "8px", overflow: "hidden", cursor: "pointer", background: "#fff", border: "1px solid #e2e8f0" }}
        >
          <img src={photo} alt={title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
      ) : (
        <div style={{ height: "100px", border: "1px dashed #cbd5e1", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: "11px" }}>
          No photo
        </div>
      )}
    </div>
  );
}

export function CustomerManagementPage() {
  const { data: customers, loading, error, refresh: refreshCustomers } = useApiData("/api/v2/admin/customers");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", mobileNumber: "", pincode: "", address: "" });
  const [formError, setFormError] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerDetails, setCustomerDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [customerModalTab, setCustomerModalTab] = useState("overview"); // overview | bookings | timeline
  const [activeWorksheet, setActiveWorksheet] = useState(null);
  const [activePhoto, setActivePhoto] = useState(null);

  async function viewCustomerProfile(cust) {
    setSelectedCustomer(cust);
    setCustomerModalTab("overview");
    setLoadingDetails(true);
    try {
      const res = await fetch(`/api/v2/admin/customers/${cust._id || cust.id}`, { credentials: "include" });
      const payload = await res.json();
      if (res.ok) {
        setCustomerDetails(payload.data);
      } else {
        alert(payload.message || "Failed to load customer profile");
      }
    } catch (err) {
      alert("Error loading customer profile: " + err.message);
    } finally {
      setLoadingDetails(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      setSaving(true);
      setFormError("");
      const url = editingId ? `/api/v2/admin/customers/${editingId}` : "/api/v2/admin/customers";
      const method = editingId ? "PUT" : "POST";
      
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to save customer");
      
      await refreshCustomers();
      setShowForm(false);
      setEditingId(null);
      setForm({ name: "", email: "", mobileNumber: "", pincode: "", address: "" });
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEdit(cust) {
    setEditingId(cust._id || cust.id);
    setForm({
      name: cust.name,
      email: cust.email || "",
      mobileNumber: cust.mobileNumber,
      pincode: "",
      address: ""
    });
    setShowForm(true);
  }

  async function handleDelete(id) {
    if (!window.confirm("Are you sure you want to delete this customer record?")) return;
    try {
      const res = await fetch(`/api/v2/admin/customers/${id}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("Failed to delete customer");
      await refreshCustomers();
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div>
      <PageHeader 
        title="Customer Management" 
        subtitle={`${customers.length} registered customers`} 
        actions={<ActionBtn icon={<PlusIcon />} onClick={() => { setShowForm(!showForm); setEditingId(null); setForm({ name: "", email: "", mobileNumber: "", pincode: "", address: "" }); }} label={showForm ? "Close Form" : "Create Customer"} primary />} 
      />

      {showForm && (
        <Card style={{ padding: 20, marginBottom: 20 }}>
          <SectionHeader title={editingId ? "Edit Customer Record" : "Register New Customer"} />
          <form onSubmit={handleSubmit} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <Field label="Full Name" value={form.name} onChange={(v) => setForm({...form, name: v})} />
            <Field label="Mobile Number" value={form.mobileNumber} onChange={(v) => setForm({...form, mobileNumber: v})} />
            <Field label="Email" value={form.email} onChange={(v) => setForm({...form, email: v})} />
            {!editingId && <Field label="Residential Address" value={form.address} onChange={(v) => setForm({...form, address: v})} />}
            {!editingId && <Field label="Pincode" value={form.pincode} onChange={(v) => setForm({...form, pincode: v})} />}
            
            <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: "#f43f5e", fontSize: 12 }}>{formError}</span>
              <button type="submit" disabled={saving} style={primaryButton}>{saving ? "Saving..." : (editingId ? "Update Record" : "Create Customer")}</button>
            </div>
          </form>
        </Card>
      )}

      <DataCard loading={loading} error={error} empty={!customers.length} emptyText="No customers found.">
        <TableWrapper
          headers={["Customer ID", "Customer Details", "Registered Email", "Registered On", "Actions"]}
          rows={customers.map((c) => (
            <tr key={c._id || c.id} style={{ borderBottom: "1px solid #f8fafc" }}>
              <td style={TD_STYLE}>
                <span style={{ fontWeight: 800, color: "#6366f1", cursor: "pointer", textDecoration: "underline" }} onClick={() => viewCustomerProfile(c)}>{c.customerId || "—"}</span>
              </td>
              <td style={TD_STYLE}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <Avatar initials={(c.name || "?").charAt(0)} size={34} />
                  <div>
                    <div style={{ fontWeight: 700, color: "#0f172a", cursor: "pointer" }} onClick={() => viewCustomerProfile(c)}>{c.name}</div>
                    <div style={{ fontSize: 12, color: "#64748b" }}>{c.mobileNumber}</div>
                  </div>
                </div>
              </td>
              <td style={TD_STYLE}>{c.email || "—"}</td>
              <td style={TD_STYLE}>{c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "—"}</td>
              <td style={TD_STYLE}>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <button title="View Details" onClick={() => viewCustomerProfile(c)} style={{ border: "none", background: "none", cursor: "pointer", color: "#6366f1", fontSize: 12, fontWeight: 700 }}>History</button>
                  <button title="Edit" onClick={() => startEdit(c)} style={{ border: "none", background: "none", cursor: "pointer", color: "#64748b" }}><EditIcon /></button>
                  <button title="Delete" onClick={() => handleDelete(c._id || c.id)} style={{ border: "none", background: "none", cursor: "pointer", color: "#f43f5e" }}><TrashIcon /></button>
                </div>
              </td>
            </tr>
          ))}
        />
      </DataCard>

      {/* Customer profile / history Popup Modal */}
      {selectedCustomer && (
        <Modal open={!!selectedCustomer} onClose={() => setSelectedCustomer(null)} title={`Customer Details: ${selectedCustomer.name}`}>
          {loadingDetails ? (
            <div style={{ padding: 40, textAlign: "center", color: "#64748b" }}>Loading customer history log...</div>
          ) : customerDetails ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 20, maxHeight: "80vh", overflowY: "auto", paddingRight: 10 }}>
              {/* Header card */}
              <div style={{ display: "flex", gap: 16, background: "#f8fafc", padding: 16, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                <Avatar initials={(customerDetails.name || "?").charAt(0)} size={60} />
                <div style={{ flex: 1 }}>
                  <h3 style={{ margin: 0, color: "#0f172a", fontSize: 18, fontWeight: 800 }}>{customerDetails.name}</h3>
                  <div style={{ fontSize: 13, color: "#475569", marginTop: 4 }}>ID: <strong>{customerDetails.customerId || "—"}</strong></div>
                  <div style={{ fontSize: 13, color: "#64748b", marginTop: 2 }}>Phone: {customerDetails.mobileNumber} | Email: {customerDetails.email || "—"}</div>
                  <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>Registered: {customerDetails.createdAt ? formatDate(customerDetails.createdAt) : "—"}</div>
                </div>
              </div>

              {/* Tab Navigation */}
              <div style={{ display: "flex", gap: 10, borderBottom: "1px solid #cbd5e1", paddingBottom: 10 }}>
                <button type="button" onClick={() => setCustomerModalTab("overview")} style={{
                  padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 13,
                  background: customerModalTab === "overview" ? "#4f46e5" : "none", color: customerModalTab === "overview" ? "#fff" : "#475569"
                }}>Customer Info & Financials</button>
                <button type="button" onClick={() => setCustomerModalTab("bookings")} style={{
                  padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 13,
                  background: customerModalTab === "bookings" ? "#4f46e5" : "none", color: customerModalTab === "bookings" ? "#fff" : "#475569"
                }}>Bookings & Reports</button>
                <button type="button" onClick={() => setCustomerModalTab("timeline")} style={{
                  padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 13,
                  background: customerModalTab === "timeline" ? "#4f46e5" : "none", color: customerModalTab === "timeline" ? "#fff" : "#475569"
                }}>Activity Timeline</button>
              </div>

              {/* Tab Content */}
              {customerModalTab === "overview" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                  
                  {/* Financial Summary */}
                  <div>
                    <h4 style={{ margin: "0 0 10px 0", fontSize: 14, color: "#0f172a", borderBottom: "1px solid #e2e8f0", paddingBottom: 6 }}>Financial Summary</h4>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
                      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 12, borderRadius: 8, textAlign: "center" }}>
                        <div style={{ fontSize: 12, color: "#64748b" }}>Total Bookings</div>
                        <div style={{ fontSize: 20, fontWeight: 800, color: "#0f172a", marginTop: 4 }}>
                          {customerDetails.financialSummary?.totalBookings || 0}
                        </div>
                      </div>
                      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 12, borderRadius: 8, textAlign: "center" }}>
                        <div style={{ fontSize: 12, color: "#64748b" }}>Total Revenue</div>
                        <div style={{ fontSize: 20, fontWeight: 800, color: "#16a34a", marginTop: 4 }}>
                          ₹{customerDetails.financialSummary?.totalRevenueGenerated || 0}
                        </div>
                      </div>
                      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 12, borderRadius: 8, textAlign: "center" }}>
                        <div style={{ fontSize: 12, color: "#64748b" }}>Pending Payments</div>
                        <div style={{ fontSize: 20, fontWeight: 800, color: (customerDetails.financialSummary?.pendingPayments || 0) > 0 ? "#dc2626" : "#475569", marginTop: 4 }}>
                          ₹{customerDetails.financialSummary?.pendingPayments || 0}
                        </div>
                      </div>
                      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 12, borderRadius: 8, textAlign: "center" }}>
                        <div style={{ fontSize: 12, color: "#64748b" }}>Refunds</div>
                        <div style={{ fontSize: 20, fontWeight: 800, color: "#475569", marginTop: 4 }}>
                          ₹{customerDetails.financialSummary?.refunds || 0}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Customer Details info */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                    <DetailField label="Customer ID" value={customerDetails.customerId} />
                    <DetailField label="Full Name" value={customerDetails.name} />
                    <DetailField label="Phone Number" value={customerDetails.mobileNumber} />
                    <DetailField label="Email Address" value={customerDetails.email} />
                    <DetailField label="Registration Date" value={customerDetails.createdAt ? formatDate(customerDetails.createdAt) : "—"} />
                  </div>

                  {/* Addresses List */}
                  <div>
                    <h4 style={{ margin: "0 0 8px 0", fontSize: 14, color: "#0f172a", borderBottom: "1px solid #e2e8f0", paddingBottom: 6 }}>Stored Addresses</h4>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {(customerDetails.addresses || []).map((addr, idx) => (
                        <div key={idx} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "8px 12px", borderRadius: 8, fontSize: 13, color: "#334155" }}>
                          {addr.address || addr.addressLine1} {addr.city ? `, ${addr.city}` : ''} {addr.pincode ? ` - ${addr.pincode}` : ''}
                        </div>
                      ))}
                      {(!customerDetails.addresses || customerDetails.addresses.length === 0) && (
                        <div style={{ fontSize: 12, color: "#94a3b8", padding: 4 }}>No stored addresses.</div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {customerModalTab === "bookings" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                  {/* Booking History Table */}
                  <div>
                    <h4 style={{ margin: "0 0 10px 0", fontSize: 14, color: "#0f172a", borderBottom: "1px solid #e2e8f0", paddingBottom: 6 }}>Booking History</h4>
                    <div style={{ maxHeight: 200, overflowY: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                        <thead>
                          <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", color: "#64748b", fontWeight: 700 }}>
                            <th style={{ padding: 6, textAlign: "left" }}>Booking ID</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Service</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Booking Date</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Scheduled Date</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Payment Status</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Status</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Assigned Tech</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Completion Date</th>
                            <th style={{ padding: 6, textAlign: "right" }}>Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(customerDetails.bookingHistory || []).map((b, idx) => (
                            <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                              <td style={{ padding: 6, fontWeight: 700 }}>{b.bookingNumber || b.bookingId}</td>
                              <td style={{ padding: 6 }}>{b.serviceName || b.title}</td>
                              <td style={{ padding: 6 }}>{b.createdAt ? formatDate(b.createdAt) : "—"}</td>
                              <td style={{ padding: 6 }}>{b.scheduledTime || b.scheduledDate || "ASAP"}</td>
                              <td style={{ padding: 6 }}>
                                <span style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700, color: b.paymentStatus === 'paid' ? '#16a34a' : '#ef4444' }}>
                                  {b.paymentStatus || 'pending'}
                                </span>
                              </td>
                              <td style={{ padding: 6 }}><StatusBadge status={b.status} /></td>
                              <td style={{ padding: 6 }}>{b.assignedTechnician?.name || "Unassigned"}</td>
                              <td style={{ padding: 6 }}>{b.completedAt ? formatDate(b.completedAt) : "—"}</td>
                              <td style={{ padding: 6, textAlign: "right", fontWeight: 700 }}>₹{b.price || b.amount || 0}</td>
                            </tr>
                          ))}
                          {(!customerDetails.bookingHistory || customerDetails.bookingHistory.length === 0) && (
                            <tr>
                              <td colSpan={9} style={{ padding: 12, textAlign: "center", color: "#94a3b8" }}>No bookings recorded.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Service Reports (Worksheets) */}
                  <div>
                    <h4 style={{ margin: "0 0 10px 0", fontSize: 14, color: "#0f172a", borderBottom: "1px solid #e2e8f0", paddingBottom: 6 }}>Service Reports (Worksheets)</h4>
                    <div style={{ maxHeight: 200, overflowY: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                        <thead>
                          <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", color: "#64748b", fontWeight: 700 }}>
                            <th style={{ padding: 6, textAlign: "left" }}>Worksheet #</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Service</th>
                            <th style={{ padding: 6, textAlign: "left" }}>Status</th>
                            <th style={{ padding: 6, textAlign: "center" }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(customerDetails.worksheets || []).map((ws, idx) => (
                            <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                              <td style={{ padding: 6, fontWeight: 700 }}>{ws.worksheetNumber}</td>
                              <td style={{ padding: 6 }}>{ws.serviceCategory || ws.serviceType}</td>
                              <td style={{ padding: 6 }}>
                                <StatusChip status={ws.status} />
                              </td>
                              <td style={{ padding: 6, textAlign: "center" }}>
                                <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                                  <button type="button" onClick={() => setActiveWorksheet(ws)} style={{ border: "none", background: "none", cursor: "pointer", color: "#6366f1", fontSize: 12, fontWeight: 700 }}>View Worksheet</button>
                                  <button type="button" onClick={() => {
                                    if (ws.pdfUrl) {
                                      window.open(ws.pdfUrl, '_blank');
                                    } else {
                                      alert("PDF report is not available for this worksheet (needs status APPROVED)");
                                    }
                                  }} style={{ border: "none", background: "none", cursor: "pointer", color: ws.pdfUrl ? "#10b981" : "#94a3b8", fontSize: 12, fontWeight: 700 }} disabled={!ws.pdfUrl}>View PDF</button>
                                  <button type="button" onClick={() => {
                                    if (ws.pdfUrl) {
                                      const link = document.createElement('a');
                                      link.href = ws.pdfUrl;
                                      link.target = '_blank';
                                      link.download = `Worksheet_${ws.worksheetNumber}.pdf`;
                                      link.click();
                                    } else {
                                      alert("PDF report is not available for this worksheet (needs status APPROVED)");
                                    }
                                  }} style={{ border: "none", background: "none", cursor: "pointer", color: ws.pdfUrl ? "#059669" : "#94a3b8", fontSize: 12, fontWeight: 700 }} disabled={!ws.pdfUrl}>Download</button>
                                </div>
                              </td>
                            </tr>
                          ))}
                          {(!customerDetails.worksheets || customerDetails.worksheets.length === 0) && (
                            <tr>
                              <td colSpan={4} style={{ padding: 12, textAlign: "center", color: "#94a3b8" }}>No worksheets generated for this customer.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {customerModalTab === "timeline" && (
                <div>
                  <h4 style={{ margin: "0 0 16px 0", fontSize: 14, color: "#0f172a", borderBottom: "1px solid #e2e8f0", paddingBottom: 6 }}>Customer Activity Timeline</h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: 16, paddingLeft: 12, borderLeft: "2px solid #e2e8f0", position: "relative" }}>
                    {(customerDetails.timeline || []).map((t, idx) => (
                      <div key={idx} style={{ position: "relative", marginBottom: 6 }}>
                        {/* Bullet */}
                        <div style={{
                          width: 8, height: 8, borderRadius: "50%", background: "#4f46e5",
                          position: "absolute", left: -17, top: 5, border: "2px solid #fff"
                        }} />
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                          <span style={{ fontWeight: 700, fontSize: 13, color: "#1e293b" }}>{t.type}</span>
                          <span style={{ fontSize: 11, color: "#94a3b8" }}>{t.date ? new Date(t.date).toLocaleString("en-IN") : "—"}</span>
                        </div>
                        <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>{t.description}</div>
                      </div>
                    ))}
                    {(!customerDetails.timeline || customerDetails.timeline.length === 0) && (
                      <div style={{ fontSize: 12, color: "#94a3b8", textAlign: "center" }}>No activity recorded yet.</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: 40, textAlign: "center", color: "#ef4444" }}>Failed to load profile.</div>
          )}
        </Modal>
      )}

      {/* Nested Service Worksheet viewer */}
      {activeWorksheet && (
        <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "rgba(15,23,42,0.6)", backdropFilter: "blur(4px)", display: "flex", justifyContent: "center", alignItems: "center", padding: "24px" }}>
          <div style={{ background: "#fff", width: "100%", maxWidth: "800px", maxHeight: "90vh", borderRadius: "24px", overflowY: "auto", display: "flex", flexDirection: "column", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)" }}>
            
            {/* Modal Header */}
            <div style={{ background: "#0f172a", color: "#fff", padding: "20px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h3 style={{ fontSize: "18px", fontWeight: 700, margin: 0 }}>Worksheet {activeWorksheet.worksheetNumber}</h3>
                <span style={{ fontSize: "12px", color: "#94a3b8" }}>Booking Reference: {activeWorksheet.bookingId}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveWorksheet(null)}
                style={{ background: "none", border: "none", color: "#fff", fontSize: "20px", cursor: "pointer", outline: "none" }}
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: "24px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "24px", fontSize: "13px" }}>
              
              {/* Customer and Technician Details */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "16px", border: "1px solid #f1f5f9" }}>
                  <h4 style={{ fontWeight: 700, color: "#475569", marginBottom: "8px", textTransform: "uppercase", fontSize: "11px", letterSpacing: "1px" }}>Customer Details</h4>
                  <p style={{ margin: "4px 0" }}><strong>Name:</strong> {activeWorksheet.customerName}</p>
                  <p style={{ margin: "4px 0" }}><strong>Mobile:</strong> {activeWorksheet.customerMobile}</p>
                  <p style={{ margin: "4px 0" }}><strong>Address:</strong> {activeWorksheet.customerAddress}</p>
                </div>

                <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "16px", border: "1px solid #f1f5f9" }}>
                  <h4 style={{ fontWeight: 700, color: "#475569", marginBottom: "8px", textTransform: "uppercase", fontSize: "11px", letterSpacing: "1px" }}>Technician Details</h4>
                  <p style={{ margin: "4px 0" }}><strong>Name:</strong> {activeWorksheet.technicianId?.name || "N/A"}</p>
                  <p style={{ margin: "4px 0" }}><strong>Phone:</strong> {activeWorksheet.technicianId?.phone || activeWorksheet.technicianId?.mobileNumber || "N/A"}</p>
                  <p style={{ margin: "4px 0" }}><strong>Specialty:</strong> {activeWorksheet.technicianId?.specialty || "N/A"}</p>
                </div>
              </div>

              {/* Service description findings */}
              <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "16px", border: "1px solid #f1f5f9" }}>
                <h4 style={{ fontWeight: 700, color: "#475569", marginBottom: "8px", textTransform: "uppercase", fontSize: "11px", letterSpacing: "1px" }}>Service Description & Field Observations</h4>
                <div style={{ marginBottom: "12px" }}>
                  <strong style={{ fontSize: "11px", color: "#64748b" }}>Requested Description:</strong>
                  <p style={{ margin: "4px 0 0", color: "#1e293b", background: "#fff", padding: "8px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>{activeWorksheet.requestedWorkDescription || "N/A"}</p>
                </div>
                <div>
                  <strong style={{ fontSize: "11px", color: "#64748b" }}>Field Findings:</strong>
                  <p style={{ margin: "4px 0 0", color: "#1e293b", background: "#fff", padding: "8px", borderRadius: "8px", border: "1px solid #e2e8f0", fontWeight: 500 }}>{activeWorksheet.technicianObservations || "N/A"}</p>
                </div>
              </div>

              {/* Materials Table */}
              <div>
                <h4 style={{ fontWeight: 700, color: "#0f172a", marginBottom: "12px", fontSize: "14px" }}>Materials Used</h4>
                <div style={{ border: "1px solid #e2e8f0", borderRadius: "12px", overflow: "hidden" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "12px" }}>
                    <thead>
                      <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                        <th style={{ padding: "8px 12px" }}>Item Name</th>
                        <th style={{ padding: "8px 12px" }}>Category</th>
                        <th style={{ padding: "8px 12px", textAlign: "center" }}>Qty</th>
                        <th style={{ padding: "8px 12px" }}>Unit</th>
                        <th style={{ padding: "8px 12px", textAlign: "right" }}>Unit Price</th>
                        <th style={{ padding: "8px 12px", textAlign: "right" }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(!activeWorksheet.materialsUsed || activeWorksheet.materialsUsed.length === 0) ? (
                        <tr>
                          <td colSpan={6} style={{ padding: "16px", textAlign: "center", color: "#94a3b8" }}>No materials reported.</td>
                        </tr>
                      ) : (
                        activeWorksheet.materialsUsed.map((m, idx) => (
                          <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                            <td style={{ padding: "8px 12px", fontWeight: 600 }}>{m.name}</td>
                            <td style={{ padding: "8px 12px" }}>{m.category || m.brand || "-"}</td>
                            <td style={{ padding: "8px 12px", textAlign: "center" }}>{m.quantity}</td>
                            <td style={{ padding: "8px 12px" }}>{m.unit || "Piece"}</td>
                            <td style={{ padding: "8px 12px", textAlign: "right" }}>₹{m.unitPrice || m.unitCost || 0}</td>
                            <td style={{ padding: "8px 12px", textAlign: "right", fontWeight: 700 }}>₹{m.total || m.totalCost || 0}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Photos Gallery */}
              <div>
                <h4 style={{ fontWeight: 700, color: "#0f172a", marginBottom: "12px", fontSize: "14px" }}>Site Photos Gallery</h4>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                  <PhotoCategoryBox 
                    title="Before Work" 
                    urls={activeWorksheet.beforePhotos} 
                    onView={setActivePhoto} 
                  />
                  <PhotoCategoryBox 
                    title="During Work" 
                    urls={activeWorksheet.duringPhotos} 
                    onView={setActivePhoto} 
                  />
                  <PhotoCategoryBox 
                    title="After Work" 
                    urls={activeWorksheet.afterPhotos} 
                    onView={setActivePhoto} 
                  />
                </div>
              </div>

              {/* Signatures display */}
              <div>
                <h4 style={{ fontWeight: 700, color: "#0f172a", marginBottom: "12px", fontSize: "14px" }}>Signatures</h4>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div style={{ border: "1px solid #e2e8f0", padding: "12px", borderRadius: "12px", background: "#f8fafc", textAlign: "center" }}>
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "#64748b", textTransform: "uppercase", display: "block", marginBottom: "8px" }}>Customer</span>
                    {activeWorksheet.customerSignatureUrl ? (
                      <img src={activeWorksheet.customerSignatureUrl} alt="Customer Signature" style={{ height: "60px", margin: "0 auto", objectFit: "contain" }} />
                    ) : (
                      <span style={{ color: "#ef4444", fontSize: "11px" }}>Awaiting customer signature</span>
                    )}
                  </div>
                  <div style={{ border: "1px solid #e2e8f0", padding: "12px", borderRadius: "12px", background: "#f8fafc", textAlign: "center" }}>
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "#64748b", textTransform: "uppercase", display: "block", marginBottom: "8px" }}>Technician</span>
                    {activeWorksheet.technicianSignatureUrl ? (
                      <img src={activeWorksheet.technicianSignatureUrl} alt="Technician Signature" style={{ height: "60px", margin: "0 auto", objectFit: "contain" }} />
                    ) : (
                      <span style={{ color: "#ef4444", fontSize: "11px" }}>Awaiting technician signature</span>
                    )}
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Active Photo Zoom Modal */}
      {activePhoto && (
        <div 
          onClick={() => setActivePhoto(null)}
          style={{ position: "fixed", inset: 0, zIndex: 4000, background: "rgba(15,23,42,0.8)", display: "flex", justifyContent: "center", alignItems: "center", padding: "24px" }}
        >
          <div style={{ maxWidth: "800px", maxHeight: "80vh", position: "relative" }}>
            <img src={activePhoto} alt="Zoomed View" style={{ maxWidth: "100%", maxHeight: "80vh", borderRadius: "8px", objectFit: "contain", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.55)" }} />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Admissions / Course Management Pages ───────────────────────────────────

export function AdmissionsPage({ selectedId, onSelect }) {
  if (selectedId) {
    return <AdmissionDetail id={selectedId} onBack={() => onSelect && onSelect(null)} />;
  }

  return <AllApplicationsPage onView={onSelect} />;
}

function AdmissionDetail({ id, onBack }) {
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isMobile, setIsMobile] = useState(false);
  const [activity, setActivity] = useState([]);
  const [payments, setPayments] = useState([]);
  const [assignmentHistory, setAssignmentHistory] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [docType, setDocType] = useState('aadhaar');
  const [assignCourse, setAssignCourse] = useState('');
  const [assignInternship, setAssignInternship] = useState('');
  const showToast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(null);

  function openConfirm(action, message) {
    setConfirmAction({ action, message });
    setConfirmOpen(true);
  }

  async function load() {
    try {
      setLoading(true);
      const res = await fetch(`/api/v2/admission/${id}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load application');
      const payload = await res.json();
      const data = payload.data || payload;
      setItem(data);
      setFormData(data);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally { setLoading(false); }
  }

  async function handleSave() {
    try {
      const res = await fetch(`/api/v2/admission/${id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (!res.ok) throw new Error('Failed to save changes');
      await load();
      setIsEditing(false);
      showToast('Profile updated successfully');
    } catch (e) {
      showToast(e.message || 'Save failed');
    }
  }

  async function handleDelete() {
    if (!window.confirm("Permanently delete this student profile? This action cannot be undone.")) return;
    try {
      const res = await fetch(`/api/v2/admission/${id}`, { method: 'DELETE', credentials: 'include' });
      if (!res.ok) throw new Error('Failed to delete profile');
      showToast('Profile deleted');
      onBack();
    } catch (e) {
      showToast(e.message || 'Delete failed');
    }
  }

  useEffect(() => { load(); }, [id]);

  useEffect(() => {
    function check() { setIsMobile(typeof window !== 'undefined' && window.innerWidth <= 880); }
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadExtras() {
      try {
        setLoadingActivity(true);
        // fetch activity stream (if backend provides)
        const [aRes, pRes, asRes] = await Promise.all([
          fetch(`/api/v2/admission/${id}/activity`, { credentials: 'include' }).catch(() => null),
          fetch(`/api/v2/admission/${id}/payments`, { credentials: 'include' }).catch(() => null),
          fetch(`/api/v2/admission/${id}/assignment/history`, { credentials: 'include' }).catch(() => null),
        ]);
        if (!active) return;
        if (aRes && aRes.ok) { const j = await aRes.json().catch(() => ({})); setActivity(j.data || j || []); }
        if (pRes && pRes.ok) { const j = await pRes.json().catch(() => ({})); setPayments(j.data || j || []); }
        if (asRes && asRes.ok) { const j = await asRes.json().catch(() => ({})); setAssignmentHistory(j.data || j || []); }
        // load courses for assign select
        try {
          const cRes = await fetch('/api/v2/courses', { credentials: 'include' }).catch(() => null);
          if (cRes && cRes.ok) {
            const cj = await cRes.json().catch(() => ({}));
            if (active) setCourses(cj.data || cj.courses || cj || []);
          }
        } catch (e) {}
      } catch (e) {
        // ignore — extras are best-effort
      } finally { if (active) setLoadingActivity(false); }
    }
    loadExtras();
    return () => { active = false; };
  }, [id]);

  if (loading) return <div><Card style={{ padding: 20 }}>Loading application…</Card></div>;
  if (error) return <div><Card style={{ padding: 20, color: '#b91c1c' }}>{error}</Card></div>;
  if (!item) return <div><Card style={{ padding: 20 }}>Application not found.</Card></div>;

  async function updateStatus(status) {
    try {
      const res = await fetch(`/api/v2/admission/${id}/status`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ admissionStatus: status }) });
      if (!res.ok) throw new Error('Failed to update status');
      await load();
      showToast('Status updated');
    } catch (e) { showToast(e.message || 'Failed', { duration: 4000 }); }
  }

  async function addNote() {
    try {
      const res = await fetch(`/api/v2/admission/${id}`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ internalNote: noteText }) });
      if (!res.ok) throw new Error('Failed to add note');
      setNoteText('');
      await load();
      showToast('Note added');
    } catch (e) { showToast(e.message || 'Failed', { duration: 4000 }); }
  }

  async function uploadDocument() {
    try {
      const res = await fetch(`/api/v2/admission/${id}/documents`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ documentType: docType, fileUrl: docUrl }) });
      if (!res.ok) throw new Error('Failed to upload document');
      setDocUrl(''); setDocType('aadhaar');
      await load();
      showToast('Document uploaded');
    } catch (e) { showToast(e.message || 'Failed', { duration: 4000 }); }
  }

  async function upsertPayment(e) {
    e.preventDefault();
    try {
      const form = new FormData(e.target);
      const payload = {
        totalFees: Number(form.get('totalFees') || 0),
        paidAmount: Number(form.get('paidAmount') || 0),
        pendingAmount: Number(form.get('pendingAmount') || 0),
        paymentStatus: form.get('paymentStatus') || 'pending',
        adminNote: form.get('adminNote') || ''
      };
      const res = await fetch(`/api/v2/admission/${id}/payment`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error('Failed to update payment');
        await load();
        showToast('Payment updated');
    } catch (e) { showToast(e.message || 'Failed to update payment', { duration: 4000 }); }
  }

  async function assign() {
    try {
      const res = await fetch(`/api/v2/admission/${id}/assignment`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ assignedCourse: assignCourse, assignedInternship: assignInternship }) });
      if (!res.ok) throw new Error('Failed to assign');
      await load();
      showToast('Assignment updated');
    } catch (e) { alert(e.message); }
  }

  return (
    <div>
      <div style={{ position: 'sticky', top: 0, zIndex: 30, background: '#fff', padding: 12, boxShadow: '0 2px 8px rgba(2,6,23,0.06)', marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button onClick={onBack} style={{ marginRight: 8 }}>← Back</button>
            <Avatar initials={(item.fullName||'?').charAt(0).toUpperCase()} size={64} />
            <div>
              <h2 style={{ margin: 0 }}>{item.fullName}</h2>
              <div style={{ color: '#64748b' }}>{item.email} • {item.phone}</div>
              <div style={{ marginTop: 6, color: '#94a3b8' }}>Application ID: {item._id || item.id}</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 8 }}>
              {!isEditing ? (
                <button 
                  onClick={() => setIsEditing(true)} 
                  style={{ ...pillButton(false), background: '#f1f5f9', color: '#475569' }}
                >
                  Edit Profile
                </button>
              ) : (
                <>
                  <button onClick={() => { setIsEditing(false); setFormData(item); }} style={{ ...pillButton(false), background: '#fff', color: '#64748b' }}>Cancel</button>
                  <button onClick={handleSave} style={{ ...pillButton(true), background: '#6366f1' }}>Save Changes</button>
                </>
              )}
              <div style={{ width: 1, height: 24, background: '#e2e8f0', margin: '0 8px' }} />
              <button style={approveButton} onClick={() => openConfirm('approved', `Approve application for ${item.fullName}?`)}>Approve</button>
              <button style={rejectButton} onClick={() => openConfirm('rejected', `Reject application for ${item.fullName}?`)}>Reject</button>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 420px', gap: 16 }}>
        <div>
          <Card style={{ padding: 16, marginBottom: 16 }}>
            <SectionHeader title="Personal Details" />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <DetailField label="Full Name" value={formData?.fullName} isEditing={isEditing} onChange={v => setFormData({...formData, fullName: v})} />
              <DetailField label="DOB" type="date" value={formData?.dateOfBirth?.split('T')[0]} isEditing={isEditing} onChange={v => setFormData({...formData, dateOfBirth: v})} />
              <DetailField label="Gender" type="select" options={['Male', 'Female', 'Other']} value={formData?.gender} isEditing={isEditing} onChange={v => setFormData({...formData, gender: v})} />
              <DetailField label="Aadhaar Number" value={formData?.aadhaarNumber} isEditing={isEditing} onChange={v => setFormData({...formData, aadhaarNumber: v})} />
              <DetailField label="Phone" value={formData?.phone} isEditing={isEditing} onChange={v => setFormData({...formData, phone: v})} />
              <DetailField label="Email" value={formData?.email} isEditing={isEditing} onChange={v => setFormData({...formData, email: v})} />
              <div style={{ gridColumn: '1 / -1' }}>
                <DetailField label="Address" value={formData?.address} isEditing={isEditing} onChange={v => setFormData({...formData, address: v})} />
              </div>
            </div>
          </Card>

          <Card style={{ padding: 16, marginBottom: 16 }}>
            <SectionHeader title="Parent / Emergency" />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <DetailField label="Father Name" value={formData?.fatherName} isEditing={isEditing} onChange={v => setFormData({...formData, fatherName: v})} />
              <DetailField label="Mother Name" value={formData?.motherName} isEditing={isEditing} onChange={v => setFormData({...formData, motherName: v})} />
              <DetailField label="Parent Mobile" value={formData?.parentMobile} isEditing={isEditing} onChange={v => setFormData({...formData, parentMobile: v})} />
              <DetailField label="Emergency Contact" value={formData?.emergencyContact} isEditing={isEditing} onChange={v => setFormData({...formData, emergencyContact: v})} />
            </div>
          </Card>

          <Card style={{ padding: 16, marginBottom: 16 }}>
            <SectionHeader title="Education" />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <DetailField label="Qualification" value={formData?.qualification} isEditing={isEditing} onChange={v => setFormData({...formData, qualification: v})} />
              <DetailField label="College/School" value={formData?.collegeName} isEditing={isEditing} onChange={v => setFormData({...formData, collegeName: v})} />
              <DetailField label="Year of Passing" value={formData?.yearOfPassing} isEditing={isEditing} onChange={v => setFormData({...formData, yearOfPassing: v})} />
              <DetailField label="Skill Level" type="select" options={['Beginner', 'Intermediate', 'Advanced']} value={formData?.currentSkillLevel} isEditing={isEditing} onChange={v => setFormData({...formData, currentSkillLevel: v})} />
            </div>
          </Card>

          <Card style={{ padding: 16, marginBottom: 16 }}>
            <SectionHeader title="Financial Details" />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <DetailField label="Stability" type="select" options={['Stable', 'Low Income', 'Scholarship Needed']} value={formData?.financialStability} isEditing={isEditing} onChange={v => setFormData({...formData, financialStability: v})} />
              <DetailField label="Monthly Income" value={formData?.monthlyFamilyIncome} isEditing={isEditing} onChange={v => setFormData({...formData, monthlyFamilyIncome: v})} />
              <DetailField label="EMI Support" type="select" options={['Yes', 'No']} value={formData?.emiSupportRequired ? 'Yes' : 'No'} isEditing={isEditing} onChange={v => setFormData({...formData, emiSupportRequired: v === 'Yes'})} />
            </div>
          </Card>

          <Card style={{ padding: 16, marginBottom: 16 }}>
            <SectionHeader title="Internal Notes" />
            <div>
              {(item.internalNotes || []).map((n, i) => (
                <div key={i} style={{ padding: 8, borderBottom: '1px solid #eef2ff' }}>
                  <div style={{ fontSize: 13 }}>{n.note}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>{n.addedAt ? new Date(n.addedAt).toLocaleString() : ''}</div>
                </div>
              ))}
              <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
                <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add internal note..." style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid #e2e8f0' }} />
                <button onClick={addNote} style={primaryButton}>Add</button>
              </div>
            </div>
          </Card>
        </div>

        <div>
          <Card style={{ padding: 12, marginBottom: 16 }}>
            <SectionHeader title="Quick Actions" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button onClick={() => showToast('Message sent (placeholder)')} style={{ padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer' }}>Send Message</button>
              <button onClick={() => showToast('Task created (placeholder)')} style={{ padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer' }}>Create Task</button>
              <button onClick={() => showToast('Payment link sent (placeholder)')} style={{ padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer' }}>Send Payment Link</button>
              <button onClick={() => { const data = JSON.stringify(item); const blob = new Blob([data], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${item._id || 'profile'}.json`; a.click(); showToast('Exported profile'); }} style={{ padding: 10, borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer' }}>Export Profile</button>
              <div style={{ height: 1, background: '#f1f5f9', margin: '8px 0' }} />
              <button onClick={handleDelete} style={{ padding: 10, borderRadius: 8, background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', fontWeight: 600, cursor: 'pointer' }}>Delete Profile</button>
            </div>
          </Card>

          <Card style={{ padding: 16, marginBottom: 16 }}>
            <SectionHeader title="Status & Timeline" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <StatusBadge status={item.admissionStatus} />
                <div style={{ color: '#64748b' }}>Applied: {formatDate(item.createdAt)}</div>
                <div style={{ color: '#64748b' }}>Last updated: {formatDate(item.updatedAt)}</div>
              </div>

              {/* Status progression */}
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6 }}>
                {['applied','review','approved','enrolled','completed'].map((s, idx) => {
                  const active = (item.admissionStatus || '').toLowerCase() === s || (['approved','enrolled','completed'].includes(item.admissionStatus) && s==='review' && item.admissionStatus!=='applied');
                  return (
                    <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 12, height: 12, borderRadius: 99, background: active ? '#6366f1' : '#e2e8f0' }} />
                      <div style={{ fontSize: 12, color: active ? '#0f172a' : '#94a3b8' }}>{s.replace(/_/g,' ')}</div>
                      {idx < 4 && <div style={{ width: 24, height: 2, background: '#e2e8f0', margin: '0 8px' }} />}
                    </div>
                  );
                })}
              </div>

              {/* Timeline / activity feed */}
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Activity</div>
                {loadingActivity ? <div style={{ color: '#64748b' }}>Loading activity…</div> : null}
                {!loadingActivity && (activity && activity.length) ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {activity.map((a, i) => (
                      <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                        <div style={{ width: 8, height: 8, borderRadius: 99, background: '#06b6d4', marginTop: 6 }} />
                        <div>
                          <div style={{ fontSize: 13 }}>{a.message || a.type || JSON.stringify(a)}</div>
                          <div style={{ fontSize: 12, color: '#94a3b8' }}>{a.timestamp ? new Date(a.timestamp).toLocaleString() : ''}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (!loadingActivity ? <div style={{ color: '#94a3b8' }}>No activity recorded.</div> : null)}
              </div>
            </div>
          </Card>

          <Card style={{ padding: 16, marginBottom: 16 }}>
            <SectionHeader title="Assignment" />
            <div style={{ display: 'grid', gap: 8 }}>
              <div><strong>Assigned Course</strong><div style={{ color: '#64748b' }}>{item.assignedCourse || '—'}</div></div>
              <div><strong>Assigned Internship</strong><div style={{ color: '#64748b' }}>{item.assignedInternship || '—'}</div></div>
              <div style={{ display: 'flex', gap: 8 }}>
                <select value={assignCourse} onChange={(e) => setAssignCourse(e.target.value)} style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                  <option value="">-- Select course --</option>
                  {courses.map(c => <option key={c._id || c.id} value={c._id || c.id}>{c.title || c.name}</option>)}
                </select>
                <input value={assignInternship} onChange={(e) => setAssignInternship(e.target.value)} placeholder="Internship" style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid #e2e8f0' }} />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button onClick={assign} style={primaryButton}>Save Assignment</button>
              </div>
            </div>
          </Card>

          <Card style={{ padding: 16, marginBottom: 16 }}>
            <SectionHeader title="Payment" />
            <div>
              <div style={{ marginBottom: 8 }}><strong>Total Fees:</strong> {item.payment ? `₹${item.payment.totalFees}` : '—'}</div>
              <div style={{ marginBottom: 8 }}><strong>Paid:</strong> {item.payment ? `₹${item.payment.paidAmount}` : '—'}</div>
              <div style={{ marginBottom: 8 }}><strong>Pending:</strong> {item.payment ? `₹${item.payment.pendingAmount}` : '—'}</div>
              <form onSubmit={upsertPayment} style={{ display: 'grid', gap: 8 }}>
                <input name="totalFees" placeholder="Total Fees" defaultValue={item.payment?.totalFees || ''} style={{ padding: '8px', borderRadius: 8, border: '1px solid #e2e8f0' }} />
                <input name="paidAmount" placeholder="Paid Amount" defaultValue={item.payment?.paidAmount || ''} style={{ padding: '8px', borderRadius: 8, border: '1px solid #e2e8f0' }} />
                <input name="pendingAmount" placeholder="Pending Amount" defaultValue={item.payment?.pendingAmount || ''} style={{ padding: '8px', borderRadius: 8, border: '1px solid #e2e8f0' }} />
                <select name="paymentStatus" defaultValue={item.paymentStatus || 'pending'} style={{ padding: '8px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                  <option value="paid">Paid</option>
                  <option value="partially_paid">Partially Paid</option>
                  <option value="pending">Pending</option>
                </select>
                <textarea name="adminNote" placeholder="Admin note (optional)" style={{ padding: '8px', borderRadius: 8, border: '1px solid #e2e8f0' }} />
                <button type="submit" style={primaryButton}>Update Payment</button>
              </form>
            </div>
          </Card>

          <Card style={{ padding: 16, marginBottom: 16 }}>
            <SectionHeader title="Payment Ledger" />
            <div style={{ display: 'grid', gap: 8 }}>
              {payments && payments.length ? payments.map((p) => (
                <div key={p._id || p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: 8, borderBottom: '1px solid #eef2ff' }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{p.amount ? `₹${p.amount}` : p.description || 'Payment'}</div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>{p.method || p.paymentMethod || ''}</div>
                  </div>
                  <div style={{ color: '#94a3b8' }}>{p.date ? new Date(p.date).toLocaleString() : (p.createdAt ? formatDate(p.createdAt) : '')}</div>
                </div>
              )) : <div style={{ color: '#94a3b8' }}>No payment ledger entries.</div>}
            </div>
          </Card>

          <Card style={{ padding: 16, marginBottom: 16 }}>
            <SectionHeader title="Assignment History" />
            <div style={{ display: 'grid', gap: 8 }}>
              {assignmentHistory && assignmentHistory.length ? assignmentHistory.map((a, i) => (
                <div key={i} style={{ padding: 8, borderBottom: '1px solid #eef2ff' }}>
                  <div style={{ fontWeight: 700 }}>{a.assignedTo || a.assignedCourse || 'Assigned'}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>{a.note || a.reason || ''}</div>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>{a.date ? new Date(a.date).toLocaleString() : (a.at ? new Date(a.at).toLocaleString() : '')}</div>
                </div>
              )) : <div style={{ color: '#94a3b8' }}>No assignment history.</div>}
            </div>
          </Card>

          <Card style={{ padding: 16 }}>
            <SectionHeader title="Documents" />
            <div style={{ display: 'grid', gap: 8 }}>
              {(item.documents || []).map(d => (
                <div key={d._id} style={{ display: 'flex', justifyContent: 'space-between', padding: 8, borderBottom: '1px solid #eef2ff' }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{d.documentType}</div>
                    <div style={{ color: '#64748b' }}>{d.fileUrl}</div>
                  </div>
                  <div><button onClick={() => { setPreviewUrl(d.fileUrl); setPreviewOpen(true); }} style={{ border: 'none', background: 'none', color: '#6366f1', cursor: 'pointer' }}>Preview</button></div>
                </div>
              ))}

              <div style={{ display: 'flex', gap: 8 }}>
                <select value={docType} onChange={(e) => setDocType(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                  <option value="aadhaar">Aadhaar</option>
                  <option value="resume">Resume</option>
                  <option value="certificate">Certificate</option>
                  <option value="passport_photo">Passport Photo</option>
                  <option value="other">Other</option>
                </select>
                <input value={docUrl} onChange={(e) => setDocUrl(e.target.value)} placeholder="File URL" style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #e2e8f0' }} />
                <button onClick={uploadDocument} style={primaryButton}>Upload</button>
              </div>
            </div>
          </Card>

          <Modal open={!!previewOpen} onClose={() => { setPreviewOpen(false); setPreviewUrl(''); }} title="Document Preview">
            <div style={{ minHeight: 240 }}>
              {previewUrl ? <iframe src={previewUrl} style={{ width: '100%', height: 480, border: 0 }} /> : <div>No preview available</div>}
            </div>
          </Modal>

        </div>
      </div>
      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title={confirmAction?.message || 'Confirm'}>
        <div style={{ marginBottom: 12 }}>{confirmAction?.message}</div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button onClick={() => setConfirmOpen(false)} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #e2e8f0' }}>Cancel</button>
          <button onClick={async () => { setConfirmOpen(false); if (confirmAction) await updateStatus(confirmAction.action); }} style={primaryButton}>Confirm</button>
        </div>
      </Modal>
    </div>
  );
}

export function StudentProfilesPage({ onView }) {
  return <AdmissionStudentProfilesPage onView={onView} />;
}

export function AdmissionPaymentsPage({ onView }) {
  return <AdmissionPaymentStatusPage onView={onView} />;
}

export function CourseAssignmentPage() {
  const { data: items, loading, error, refresh } = useApiData('/api/v2/admission?limit=1000');
  const [courses, setCourses] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkCourse, setBulkCourse] = useState('');
  const [assigning, setAssigning] = useState(false);
  const showToast = useToast();

  useEffect(() => {
    fetch('/api/v2/courses').then(r=>r.json()).then(d=>setCourses(d.data || d.courses || d || [])).catch(()=>{});
  }, []);

  const list = Array.isArray(items) ? items : items?.items || [];
  const unassigned = list.filter(it => !it.assignedCourse && it.admissionStatus === 'approved');
  const assigned = list.filter(it => it.assignedCourse);

  const toggleSelect = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleAssign = async (ids, courseId) => {
    if (!courseId) return alert("Select a course");
    setAssigning(true);
    try {
      for (const id of ids) {
        await fetch(`/api/v2/admission/${id}/assignment`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ assignedCourse: courseId })
        });
      }
      showToast(`Successfully assigned ${ids.length} students`);
      setSelectedIds([]);
      setBulkCourse('');
      refresh();
    } catch (e) {
      alert("Error: " + e.message);
    } finally {
      setAssigning(false);
    }
  };

  const removeAssignment = async (id) => {
    if (!window.confirm("Remove course assignment for this student?")) return;
    try {
      await fetch(`/api/v2/admission/${id}/assignment`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedCourse: "" })
      });
      showToast('Assignment removed');
      refresh();
    } catch (e) { alert(e.message); }
  };

  return (
    <div>
      <PageHeader 
        title="Course Assignments" 
        subtitle="Manage student course allocations and bulk assignments" 
      />
      
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card style={{ padding: 20 }}>
            <SectionHeader title={`Pending Assignments (${unassigned.length})`} />
            <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center', background: '#f8fafc', padding: 12, borderRadius: 12 }}>
               <span style={{fontWeight: 700, fontSize: 13, color: '#475569'}}>Bulk Assignment:</span>
               <select value={bulkCourse} onChange={e=>setBulkCourse(e.target.value)} style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1', outline: 'none' }}>
                 <option value="">-- Select Course --</option>
                 {courses.map(c => <option key={c._id} value={c._id}>{c.title}</option>)}
               </select>
               <button 
                 onClick={() => handleAssign(selectedIds, bulkCourse)} 
                 disabled={assigning || !selectedIds.length || !bulkCourse} 
                 style={{...primaryButton, padding: '8px 16px', opacity: (!selectedIds.length || !bulkCourse) ? 0.5 : 1}}
               >
                 {assigning ? 'Assigning...' : `Assign Selected (${selectedIds.size || selectedIds.length})`}
               </button>
            </div>
            
            <TableWrapper 
              headers={["", "Student Name", "Course Preferred", "Payment Status", "Actions"]}
              rows={unassigned.map(u => (
                <tr key={u._id} style={{borderBottom: '1px solid #f1f5f9'}}>
                  <td style={TD_STYLE}><input type="checkbox" checked={selectedIds.includes(u._id)} onChange={() => toggleSelect(u._id)} /></td>
                  <td style={TD_STYLE}>
                    <div style={{fontWeight: 700, color: '#0f172a'}}>{u.fullName}</div>
                    <div style={{fontSize: 11, color: '#64748b'}}>{u.email}</div>
                  </td>
                  <td style={TD_STYLE}>{u.programType || '—'}</td>
                  <td style={TD_STYLE}><StatusBadge status={u.paymentStatus || (u.payment?.paymentStatus) || 'pending'} /></td>
                  <td style={TD_STYLE}>
                     <select 
                       onChange={(e) => handleAssign([u._id], e.target.value)} 
                       style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: 11 }}
                       value=""
                     >
                       <option value="">Quick Assign...</option>
                       {courses.map(c => <option key={c._id} value={c._id}>{c.title}</option>)}
                     </select>
                  </td>
                </tr>
              ))}
            />
            {unassigned.length === 0 && <div style={{padding: 40, textAlign: 'center', color: '#94a3b8'}}>No pending assignments.</div>}
          </Card>

          <Card style={{ padding: 20 }}>
            <SectionHeader title={`Active Enrollments (${assigned.length})`} />
            <TableWrapper 
              headers={["Student", "Assigned Course", "Status", "Date", "Actions"]}
              rows={assigned.map(u => (
                <tr key={u._id} style={{borderBottom: '1px solid #f1f5f9'}}>
                  <td style={TD_STYLE}>
                    <div style={{fontWeight: 700, color: '#0f172a'}}>{u.fullName}</div>
                    <div style={{fontSize: 11, color: '#64748b'}}>{u.email}</div>
                  </td>
                  <td style={TD_STYLE}>
                    <span style={{background: '#eef2ff', color: '#4f46e5', padding: '4px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700}}>{u.assignedCourse}</span>
                  </td>
                  <td style={TD_STYLE}><StatusBadge status={u.admissionStatus} /></td>
                  <td style={TD_STYLE}>{formatDate(u.updatedAt)}</td>
                  <td style={TD_STYLE}>
                    <button onClick={() => removeAssignment(u._id)} style={{ border: 'none', background: '#fee2e2', color: '#b91c1c', padding: '4px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>Remove</button>
                  </td>
                </tr>
              ))}
            />
          </Card>
        </div>

        <div>
          <Card style={{ padding: 20, position: 'sticky', top: 20 }}>
            <SectionHeader title="Staff Instructions" />
            <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.6 }}>
              <p style={{marginBottom: 12}}>• Students appear here only after <strong>Application Approval</strong>.</p>
              <p style={{marginBottom: 12}}>• Ensure <strong>Initial Payment</strong> is verified before course allocation.</p>
              <p style={{marginBottom: 12}}>• Use bulk assignment for batch processing intake groups.</p>
              <p>• Removing an assignment will move the student back to the pending list.</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function AdmissionAnalyticsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const res = await fetch('/api/v2/admission?limit=1000', { credentials: 'include' });
        if (!res.ok) throw new Error('Failed to load admissions');
        const payload = await res.json();
        if (active) setItems(payload.items || payload || []);
      } catch (e) { if (active) setError(e.message || 'Failed'); }
      finally { if (active) setLoading(false); }
    }
    load();
    return () => { active = false; };
  }, []);

  const total = items.length;
  const approved = items.filter(it => it.admissionStatus === 'approved').length;
  const rejected = items.filter(it => it.admissionStatus === 'rejected').length;
  const pending = items.filter(it => it.admissionStatus === 'pending' || it.admissionStatus === 'review').length;
  const byCourse = items.reduce((acc, it) => { const k = it.assignedCourse || it.programType || 'Unassigned'; acc[k] = (acc[k]||0)+1; return acc; }, {});
  const revenue = items.reduce((acc, it) => { const p = it.payment || {}; acc.totalFees = (acc.totalFees||0) + (Number(p.totalFees) || 0); acc.paid = (acc.paid||0) + (Number(p.paidAmount) || 0); return acc; }, {});

  const monthly = items.reduce((acc, it) => {
    const m = it.createdAt ? new Date(it.createdAt) : null;
    if (!m) return acc;
    const key = `${m.getFullYear()}-${String(m.getMonth()+1).padStart(2,'0')}`;
    acc[key] = (acc[key]||0) + 1;
    return acc;
  }, {});

  const byStatus = items.reduce((acc, it) => { acc[it.admissionStatus||'unknown'] = (acc[it.admissionStatus||'unknown']||0)+1; return acc; }, {});
  const statusData = Object.entries(byStatus).map(([k,v]) => ({ name: k, value: v }));

  const monthlyData = Object.entries(monthly).sort().map(([k,v]) => ({ month: k, value: v }));
  const courseData = Object.entries(byCourse).map(([k,v]) => ({ name: k, value: v }));

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader title="Admission Analytics" subtitle="Student enrollment and application metrics" />
      
      {loading && <Card style={{ padding: 20 }}>Loading analytics...</Card>}
      {error && <Card style={{ padding: 20, color: '#b91c1c' }}>{error}</Card>}
      
      {!loading && !error && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
            <KPISlim label="Total Apps" value={total} color="#6366f1" />
            <KPISlim label="Approved" value={approved} color="#10b981" />
            <KPISlim label="Pending" value={pending} color="#f59e0b" />
            <KPISlim label="Rejected" value={rejected} color="#ef4444" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Card style={{ padding: 16 }}>
              <SectionHeader title="Fee Collection" />
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 26, fontWeight: 800 }}>₹{revenue.totalFees?.toLocaleString()}</div>
                <div style={{ color: '#64748b', fontSize: 13 }}>Total Expected Revenue</div>
                <div style={{ marginTop: 12, padding: '8px 12px', borderRadius: 8, background: '#f0fdf4', color: '#166534', fontWeight: 600, fontSize: 14 }}>
                  Collected: ₹{revenue.paid?.toLocaleString()}
                </div>
              </div>
            </Card>

            <Card style={{ padding: 16 }}>
              <SectionHeader title="Monthly Trend" />
              <div style={{ height: 140, marginTop: 12 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyData}>
                    <Tooltip />
                    <Line type="monotone" dataKey="value" stroke="#6366f1" strokeWidth={3} dot={{r:4}} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Card style={{ padding: 16 }}>
              <SectionHeader title="Status Distribution" />
              <div style={{ height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={5}>
                      {statusData.map((_, idx) => <Cell key={idx} fill={['#6366f1','#06b6d4','#f43f5e','#f59e0b'][idx % 4]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card style={{ padding: 16 }}>
              <SectionHeader title="Course Popularity" />
              <div style={{ height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={courseData} layout="vertical">
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 11}} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#6366f1" radius={[0,4,4,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function KPISlim({ label, value, color }) {
  return (
    <Card style={{ padding: 16, borderLeft: `4px solid ${color}` }}>
      <div style={{ color: '#64748b', fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>{value}</div>
    </Card>
  );
}

export function ProjectsPage() {
  const { data: jobs, loading, error, refresh: refreshJobs } = useApiData("/api/v2/admin/jobs");
  const { data: users } = useApiData("/api/v2/admin/users");
  const technicians = useMemo(() => users.filter(u => u.role === 'technician'), [users]);
  
  const [statusFilter, setStatusFilter] = useState("All");
  const [viewMode, setViewMode] = useState("list");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({ title: "", serviceType: "installation", customerName: "", customerPhone: "", location: "", technicianId: "", price: "", description: "" });
  const [statusSavingId, setStatusSavingId] = useState("");

  useEffect(() => {
    const socket = io(process.env.NEXT_PUBLIC_API_BASE_URL || '', { 
      path: '/socket.io',
      transports: ['websocket', 'polling']
    });

    socket.on('connect', () => {
      socket.emit('join_admin');
    });

    socket.on('jobStatusUpdated', (data) => {
      console.log('[Admin ProjectsPage] Real-time jobStatusUpdated:', data);
      refreshJobs();
    });

    socket.on('bookingStatusUpdated', (data) => {
      console.log('[Admin ProjectsPage] Real-time bookingStatusUpdated:', data);
      refreshJobs();
    });

    socket.on('newBooking', () => {
      refreshJobs();
    });

    return () => {
      socket.disconnect();
    };
  }, [refreshJobs]);

  const jobStatusOptions = [
    "pending",
    "not_visited",
    "site_visited",
    "assigned",
    "in_progress",
    "started",
    "work_uploaded",
    "completion_requested",
    "approved_by_manager",
    "payment_pending",
    "payment_done",
    "completed",
  ];

  const filteredJobs = useMemo(() => {
    let list = jobs.filter(j => j.serviceType === 'installation' || String(j.title || j.serviceName).toLowerCase().includes('install'));
    if (statusFilter === "All") return list;
    return list.filter(j => j.status === statusFilter || j.rawStatus === statusFilter);
  }, [jobs, statusFilter]);

  async function handleDeleteJob(id) {
    if (!window.confirm("Delete this project?")) return;
    try {
      const res = await fetch(`/api/v2/admin/jobs/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete project");
      refreshJobs();
    } catch (e) { alert(e.message); }
  }

  async function handleChangeJobStatus(id, status) {
    try {
      setStatusSavingId(id);
      const res = await fetch(`/api/v2/admin/jobs/${id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Failed to update project status");
      await refreshJobs();
    } catch (e) {
      alert(e.message);
    } finally {
      setStatusSavingId("");
    }
  }

  async function handleCreateJob(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setFormError("");
      const res = await fetch("/api/v2/admin/jobs", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.message || "Failed to create project");
      await refreshJobs();
      setShowForm(false);
      setForm({ title: "", serviceType: "installation", customerName: "", customerPhone: "", location: "", technicianId: "", price: "", description: "" });
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader title="Project Repository" subtitle={`${filteredJobs.length} projects available`} actions={<div style={{display:'flex',gap:8}}><ActionBtn icon={<PlusIcon />} onClick={() => setShowForm(!showForm)} label={showForm ? "Close Form" : "Create Project"} primary /><button onClick={() => setViewMode(viewMode === 'list' ? 'kanban' : 'list')} style={{padding:'8px 12px', borderRadius:10, border:'1px solid #e2e8f0', background:'#fff', cursor:'pointer'}}>{viewMode === 'list' ? 'Open Kanban' : 'List View'}</button></div>} />
      {showForm && (
        <Card style={{ padding: 20, marginBottom: 16 }}>
          <SectionHeader title="Assign New Project" />
          <form onSubmit={handleCreateJob} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Service Name" value={form.title} onChange={(v) => setForm({...form, title: v})} />
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={LABEL_STYLE}>Service Type</label>
              <select value={form.serviceType} onChange={(e) => setForm({...form, serviceType: e.target.value})} style={INPUT_STYLE}>
                <option value="installation">Installation</option>
                <option value="repair">Repair</option>
                <option value="other">Other</option>
              </select>
            </div>
            <Field label="Customer Name" value={form.customerName} onChange={(v) => setForm({...form, customerName: v})} />
            <Field label="Customer Phone" value={form.customerPhone} onChange={(v) => setForm({...form, customerPhone: v})} />
            <Field label="Location" value={form.location} onChange={(v) => setForm({...form, location: v})} />
            <Field label="Price" value={form.price} onChange={(v) => setForm({...form, price: v})} />
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={LABEL_STYLE}>Technician</label>
              <select value={form.technicianId} onChange={(e) => setForm({...form, technicianId: e.target.value})} style={INPUT_STYLE}>
                <option value="">Unassigned</option>
                {technicians.map((tech) => <option key={tech._id || tech.id} value={tech._id || tech.id}>{tech.name}</option>)}
              </select>
            </div>
            <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, color: "#dc2626" }}>{formError}</span>
              <button type="submit" disabled={saving} style={primaryButton}>{saving ? "Creating..." : "Create Project"}</button>
            </div>
          </form>
        </Card>
      )}
      <DataCard loading={loading} error={error} empty={!filteredJobs.length} emptyText="No projects found.">
        {viewMode === 'list' ? (
          <TableWrapper
            headers={["Customer", "Service", "Technician", "Location", "Status", "Created", "Actions"]}
            rows={filteredJobs.map((job) => (
              <tr key={job._id || job.id} style={{ borderBottom: "1px solid #f8fafc" }}>
                <td style={TD_STYLE}><div style={{ fontWeight: 700, color: "#0f172a" }}>{job.customerName || "Client"}</div></td>
                <td style={TD_STYLE}>{job.title || job.serviceName}</td>
                <td style={TD_STYLE}>{job.assignedTechnician?.name || "Unassigned"}</td>
                <td style={TD_STYLE}>{job.location || job.address}</td>
                <td style={TD_STYLE}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <StatusBadge status={job.status} />
                    <select
                      value={job.status || "pending"}
                      disabled={statusSavingId === (job._id || job.id)}
                      onChange={(e) => handleChangeJobStatus(job._id || job.id, e.target.value)}
                      style={{ padding: "5px 8px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 11, outline: "none", background: "#fff", color: "#334155" }}
                    >
                      {jobStatusOptions.map(status => (
                        <option key={status} value={status}>{status.replace(/_/g, " ")}</option>
                      ))}
                    </select>
                  </div>
                </td>
                <td style={TD_STYLE}>{formatDate(job.createdAt)}</td>
                <td style={TD_STYLE}>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button title="Delete" onClick={() => handleDeleteJob(job._id || job.id)} style={{ border: "none", background: "none", cursor: "pointer", color: "#f43f5e" }}><TrashIcon /></button>
                  </div>
                </td>
              </tr>
            ))}
          />
        ) : (
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            {['assigned','accepted','travelling','arrived','working','completed','closed'].map(column => (
              <div key={column} style={{ flex: 1, background: '#fff', borderRadius: 12, padding: 12, minHeight: 200, border: '1px solid #e6edf3' }}>
                <div style={{ fontWeight: 800, marginBottom: 8, textTransform: 'capitalize' }}>{column.replace(/_/g,' ')}</div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {filteredJobs.filter(j => (j.status || 'pending') === column).map(job => (
                    <div key={job._id || job.id} style={{ padding: 10, borderRadius: 8, background: '#f8fafc', border: '1px solid #eef2ff' }}>
                      <div style={{ fontWeight: 700 }}>{job.customerName || job.title}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{job.title || job.serviceName}</div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                        <select value={job.status || 'pending'} onChange={(e) => handleChangeJobStatus(job._id || job.id, e.target.value)} style={{ padding: '6px 8px', borderRadius: 8 }}>
                          {jobStatusOptions.map(s => <option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
                        </select>
                        <button onClick={() => handleDeleteJob(job._id || job.id)} style={{ padding: '6px 8px', borderRadius: 8, background: '#fee2e2', border: 'none' }}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </DataCard>
    </div>
  );
}

export function RequestsPage() {
  const { data: requests, loading, error, refresh } = useApiData("/api/v2/admin/completion-requests");
  const [busyId, setBusyId] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);

  async function updateRequest(taskId, action) {
    try {
      setBusyId(taskId);
      const res = await fetch(`/api/v2/admin/completion-requests/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const payload = await res.json();
        throw new Error(payload.message || "Failed to update request");
      }
      await refresh();
    } finally {
      setBusyId("");
    }
  }

  return (
    <div>
      <PageHeader title="Completion Requests" subtitle={`${requests.length} requests awaiting approval`} />
      <DataCard loading={loading} error={error} empty={!requests.length} emptyText="No pending approval requests.">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(400px, 1fr))", gap: 16 }}>
          {requests.map((request) => (
            <Card key={request.id} style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", marginBottom: 4 }}>{request.customerName}</div>
                <div style={{ fontSize: 12, color: "#64748b", marginBottom: 2 }}>{request.serviceName}</div>
                <div style={{ fontSize: 11, color: "#94a3b8" }}>Technician: {request.technicianName || "—"}</div>
                <div style={{ fontSize: 11, color: "#94a3b8" }}>Submitted: {formatDate(request.updatedAt)}</div>
                {request.price && <div style={{ fontSize: 11, color: "#94a3b8", fontWeight: 600 }}>Price: ₹{request.price}</div>}
              </div>

              {request.attachments && request.attachments.length > 0 && (
                <div>
                  <button
                    onClick={() => setExpandedId(expandedId === request.id ? null : request.id)}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: 10,
                      border: "1px solid #e2e8f0",
                      background: expandedId === request.id ? "#eef2ff" : "#f8fafc",
                      color: expandedId === request.id ? "#6366f1" : "#475569",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                      transition: "all .2s"
                    }}
                  >
                    {expandedId === request.id ? "▼" : "▶"} Images ({request.attachments.length})
                  </button>
                  {expandedId === request.id && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 10 }}>
                      {request.attachments.map((url, idx) => (
                        <div
                          key={idx}
                          onClick={() => setSelectedImage(url)}
                          style={{
                            width: "100%",
                            aspectRatio: "1",
                            borderRadius: 10,
                            background: "#f1f5f9",
                            overflow: "hidden",
                            cursor: "pointer",
                            border: "1px solid #e2e8f0",
                            transition: "all .2s"
                          }}
                        >
                          <img
                            src={url}
                            alt={`Work image ${idx + 1}`}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            onError={(e) => e.target.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect fill='%23e2e8f0' width='100' height='100'/%3E%3Ctext x='50' y='50' textAnchor='middle' dy='.3em' fill='%2394a3b8' fontSize='12'%3EImage%3C/text%3E%3C/svg%3E"}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <button
                  disabled={busyId === request.id}
                  onClick={() => updateRequest(request.id, "approve")}
                  style={{ ...approveButton, flex: 1, margin: 0 }}
                >
                  Approve
                </button>
                <button
                  disabled={busyId === request.id}
                  onClick={() => updateRequest(request.id, "reject")}
                  style={{ ...rejectButton, flex: 1, margin: 0 }}
                >
                  Reject
                </button>
              </div>
            </Card>
          ))}
        </div>
      </DataCard>

      {selectedImage && (
        <div
          onClick={() => setSelectedImage(null)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.9)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 20
          }}
        >
          <div style={{ position: "relative", maxWidth: "90vw", maxHeight: "90vh" }}>
            <img src={selectedImage} alt="Full view" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
            <button
              onClick={() => setSelectedImage(null)}
              style={{
                position: "absolute",
                top: -30,
                right: 0,
                background: "none",
                border: "none",
                color: "#fff",
                fontSize: 28,
                cursor: "pointer",
                fontWeight: 300
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReviewsPage() {
  const { data: reviews, loading, error } = useApiData("/api/v2/admin/reviews");
  return (
    <div>
      <PageHeader title="Technician Reviews" subtitle={`${reviews.length} feedback entries`} />
      <DataCard loading={loading} error={error} empty={!reviews.length} emptyText="No reviews available yet.">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 14 }}>
          {reviews.map((review) => (
            <Card key={review.id} style={{ padding: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>{review.technicianName}</div>
                </div>
                <StarRating rating={review.rating} />
              </div>
              <div style={{ fontSize: 13, color: "#334155", lineHeight: 1.6, marginBottom: 10 }}>{review.comment}</div>
              <div style={{ fontSize: 11, color: "#94a3b8" }}>{formatDate(review.createdAt)}</div>
            </Card>
          ))}
        </div>
      </DataCard>
    </div>
  );
}

export function TrackingPage() {
  const { data: initialTechnicians, loading, error, setData: setTechnicians } = useApiData("/api/v2/admin/tracking");
  
  useEffect(() => {
    const socket = io(process.env.NEXT_PUBLIC_API_BASE_URL || '', { 
      path: '/socket.io',
      transports: ['websocket', 'polling']
    });

    socket.on('technicianLocationUpdate', (data) => {
      console.log('Socket update received:', data);
      setTechnicians(prev => prev.map(tech => 
        tech.technicianId === data.technicianId 
          ? { 
              ...tech, 
              lat: data.lat ?? tech.lat, 
              lng: data.lng ?? tech.lng, 
              isOnline: data.isOnline ?? tech.isOnline, 
              lastUpdate: new Date() 
            }
          : tech
      ));
    });

    return () => {
      socket.disconnect();
    };
  }, [setTechnicians]);

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>Initializing real-time tracking...</div>;
  if (error) return <div style={{ padding: 40, textAlign: 'center', color: '#ef4444' }}>Error: {error}</div>;

  return (
    <div style={{ height: "calc(100vh - 140px)", display: "flex", flexDirection: "column", gap: 20 }}>
      <PageHeader 
        title="Fleet Live View" 
        subtitle="Real-time geographic distribution of field technicians" 
        actions={<div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f0fdf4', padding: '6px 12px', borderRadius: 20, border: '1px solid #bbf7d0' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px #10b981' }}></div>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#166534' }}>Live System Active</span>
        </div>}
      />
      
      <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 20, flex: 1, minHeight: 0 }}>
        <div style={{ position: "relative", height: "100%", borderRadius: 24, overflow: "hidden", boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)", border: "1px solid #e2e8f0" }}>
          <LiveMap technicians={initialTechnicians} />
          
          {/* Overlay Stats */}
          <div style={{ position: "absolute", bottom: 20, left: 20, zIndex: 1000, display: "flex", gap: 10 }}>
             <div style={{ background: "rgba(15, 23, 42, 0.9)", padding: "12px 16px", borderRadius: 16, color: "#fff", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.1)" }}>
                <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase", letterSpacing: 1 }}>Total Fleet</div>
                <div style={{ fontSize: 20, fontWeight: 900 }}>{initialTechnicians.length}</div>
             </div>
             <div style={{ background: "rgba(15, 23, 42, 0.9)", padding: "12px 16px", borderRadius: 16, color: "#fff", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.1)" }}>
                <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 700, textTransform: "uppercase", letterSpacing: 1 }}>Active Now</div>
                <div style={{ fontSize: 20, fontWeight: 900, color: "#4ade80" }}>{initialTechnicians.filter(t => t.isOnline).length}</div>
             </div>
          </div>
        </div>

        <Card style={{ display: "flex", flexDirection: "column", padding: 0 }}>
          <div style={{ padding: "20px 20px 10px" }}>
            <SectionHeader title="Staff Monitor" />
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "0 20px 20px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {initialTechnicians.map((tech) => (
                <div key={tech.technicianId} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: 14, borderRadius: 16, background: tech.isOnline ? "#f8fafc" : "#fff", border: tech.isOnline ? "1px solid #e2e8f0" : "1px solid #f1f5f9", transition: "all 0.3s ease" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ position: 'relative' }}>
                        <Avatar initials={tech.name.charAt(0)} size={36} gradient={tech.isOnline ? "linear-gradient(135deg,#6366f1,#4f46e5)" : "linear-gradient(135deg,#94a3b8,#64748b)"} />
                        {tech.isOnline && <div style={{ position: 'absolute', bottom: -2, right: -2, width: 12, height: 12, borderRadius: '50%', background: '#10b981', border: '2px solid #fff' }}></div>}
                    </div>
                    <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>{tech.name}</div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>{tech.specialty || "General Tech"}</div>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 10, fontWeight: 800, color: tech.isOnline ? "#10b981" : "#94a3b8", textTransform: "uppercase" }}>{tech.isOnline ? "Online" : "Offline"}</div>
                    <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 4, fontFamily: 'monospace' }}>{tech.lat.toFixed(3)}, {tech.lng.toFixed(3)}</div>
                  </div>
                </div>
              ))}
              {initialTechnicians.length === 0 && <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8', fontSize: 13 }}>No technicians registered yet.</div>}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function AttendancePage() {
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dailyList, setDailyList] = useState([]);
  const [summary, setSummary] = useState({ totalApprovedStaff: 0, presentCount: 0, activeShiftCount: 0, absentCount: 0 });
  const [loadingDaily, setLoadingDaily] = useState(true);
  const [errorDaily, setErrorDaily] = useState("");

  const [view, setView] = useState("table"); // 'table' | 'weekly' | 'calendar'
  const [viewDate, setViewDate] = useState(new Date());
  const [matrixData, setMatrixData] = useState({ daysInMonth: 30, dayHeaders: [], staff: [] });
  const [loadingMatrix, setLoadingMatrix] = useState(false);

  // Search & Weekly Report state
  const [searchQuery, setSearchQuery] = useState("");
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date();
    const dow = d.getDay();
    const diff = dow === 0 ? -6 : 1 - dow;
    d.setDate(d.getDate() + diff);
    return d.toISOString().slice(0, 10);
  });
  const [weeklyData, setWeeklyData] = useState({ weekDates: [], employees: [] });
  const [loadingWeekly, setLoadingWeekly] = useState(false);

  // Employee Click Overview Modal
  const [overviewEmpId, setOverviewEmpId] = useState(null);
  const [overviewData, setOverviewData] = useState(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [exportingAtt, setExportingAtt] = useState(false);

  const [lightboxSelfie, setLightboxSelfie] = useState(null);
  const [shiftDetailModal, setShiftDetailModal] = useState(null);

  const getShortDay = (dateStr) => {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
    const [y, m, d] = dateStr.split("-").map(Number);
    return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(Date.UTC(y, m - 1, d)).getUTCDay()] || "";
  };

  const getFullDay = (dateStr) => {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
    const [y, m, d] = dateStr.split("-").map(Number);
    return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][new Date(Date.UTC(y, m - 1, d)).getUTCDay()] || "";
  };

  const loadEmployeeOverview = useCallback(async (uid, m = viewDate.getMonth() + 1, y = viewDate.getFullYear()) => {
    if (!uid) return;
    try {
      setLoadingOverview(true);
      const res = await apiFetch(`/api/v2/admin/attendance/employee/${uid}/overview?month=${m}&year=${y}`);
      setOverviewData(res?.data || null);
    } catch (err) {
      console.error("Failed to load employee overview:", err);
      setOverviewData(null);
    } finally {
      setLoadingOverview(false);
    }
  }, [viewDate]);

  const openEmployeeOverview = (uid) => {
    if (!uid) return;
    setOverviewEmpId(uid);
    loadEmployeeOverview(uid, viewDate.getMonth() + 1, viewDate.getFullYear());
  };

  const loadWeeklyReport = useCallback(async (q = searchQuery, ws = weekStart) => {
    try {
      setLoadingWeekly(true);
      const res = await apiFetch(
        `/api/v2/admin/attendance/weekly-search?q=${encodeURIComponent(q)}&weekStart=${encodeURIComponent(ws)}`
      );
      if (res?.data) setWeeklyData(res.data);
    } catch (err) {
      console.error("Failed to load weekly attendance report:", err);
    } finally {
      setLoadingWeekly(false);
    }
  }, [searchQuery, weekStart]);

  const shiftWeek = (daysOffset) => {
    const [y, m, d] = weekStart.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + daysOffset));
    setWeekStart(dt.toISOString().slice(0, 10));
  };

  const handleExportAttendanceExcel = async () => {
    try {
      setExportingAtt(true);
      const m = viewDate.getMonth() + 1;
      const y = viewDate.getFullYear();
      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("token") || localStorage.getItem("auth-token")
          : null;
      const res = await fetch(`/api/v2/admin/attendance/export?month=${m}&year=${y}`, {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const monthName = viewDate.toLocaleString("default", { month: "long" });
      const filename = `TechBes_Attendance_${monthName}_${y}.xlsx`;
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Attendance export error:", err);
      alert(err.message || "Failed to export attendance Excel");
    } finally {
      setExportingAtt(false);
    }
  };

  const loadDailyAttendance = useCallback(async (dateStr = selectedDate) => {
    try {
      setLoadingDaily(true);
      const res = await apiFetch(`/api/v2/admin/attendance?date=${dateStr}`);
      const rows = Array.isArray(res?.data) ? res.data : [];
      setDailyList(rows);
      if (res?.summary) {
        setSummary(res.summary);
      } else {
        const present = rows.filter((r) => r.status === "present").length;
        const active = rows.filter((r) => r.isActiveShift).length;
        setSummary({
          totalApprovedStaff: rows.length,
          presentCount: present,
          activeShiftCount: active,
          absentCount: rows.length - present,
        });
      }
      setErrorDaily("");
    } catch (err) {
      setErrorDaily(err.message || "Failed to load attendance");
    } finally {
      setLoadingDaily(false);
    }
  }, [selectedDate]);

  const loadMonthlyMatrix = useCallback(async () => {
    try {
      setLoadingMatrix(true);
      const m = viewDate.getMonth() + 1;
      const y = viewDate.getFullYear();
      const res = await apiFetch(`/api/v2/admin/attendance/monthly?month=${m}&year=${y}`);
      if (res?.data) {
        setMatrixData(res.data);
      }
    } catch (err) {
      console.error("Failed to load monthly matrix:", err);
    } finally {
      setLoadingMatrix(false);
    }
  }, [viewDate]);

  useEffect(() => {
    loadDailyAttendance(selectedDate);
    const timer = setInterval(() => loadDailyAttendance(selectedDate), 20000);
    return () => clearInterval(timer);
  }, [selectedDate, loadDailyAttendance]);

  useEffect(() => {
    if (view === "calendar") {
      loadMonthlyMatrix();
    }
  }, [view, viewDate, loadMonthlyMatrix]);

  useEffect(() => {
    if (view === "weekly") {
      loadWeeklyReport(searchQuery, weekStart);
    }
  }, [view, searchQuery, weekStart, loadWeeklyReport]);

  useEffect(() => {
    if (overviewEmpId) {
      loadEmployeeOverview(overviewEmpId, viewDate.getMonth() + 1, viewDate.getFullYear());
    }
  }, [overviewEmpId, viewDate, loadEmployeeOverview]);

  const currentMonthName = viewDate.toLocaleString("default", { month: "long", year: "numeric" });
  const MONTH_LIST = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const changeMonth = (offset) => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + offset, 1));
  };
  const filteredDailyList = dailyList.filter((r) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (r.name || "").toLowerCase().includes(q) ||
      (r.employeeCode || "").toLowerCase().includes(q) ||
      (r.employeeId || "").toLowerCase().includes(q) ||
      (r.mobileNumber || "").toLowerCase().includes(q)
    );
  });
  const selectedDayName = getFullDay(selectedDate);

  const renderShiftCell = (record, time, selfieUrl, location, label) => {
    const hasCoords = location && location.lat != null && location.lng != null;
    const mapHref = location?.mapsUrl || (hasCoords ? `https://www.google.com/maps?q=${location.lat},${location.lng}` : null);
    const timeStr = time
      ? new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : (label === "Logout" && record.isActiveShift ? "Active Shift" : "—");

    return (
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 190 }}>
        {selfieUrl ? (
          <img
            src={selfieUrl}
            alt={`${record.name} ${label} selfie`}
            onClick={() => setLightboxSelfie({ url: selfieUrl, title: `${record.name} — ${label} Selfie`, location, time })}
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              objectFit: "cover",
              border: "1px solid #cbd5e1",
              cursor: "pointer",
              flexShrink: 0,
            }}
          />
        ) : (
          <div style={{
            width: 42, height: 42, borderRadius: 10, background: "#f8fafc",
            border: "1px dashed #cbd5e1", display: "flex", alignItems: "center",
            justifyContent: "center", fontSize: 10, color: "#94a3b8", flexShrink: 0,
          }}>
            No img
          </div>
        )}
        <div style={{ fontSize: 11.5, lineHeight: 1.35 }}>
          <div style={{ fontWeight: 700, color: label === "Logout" && record.isActiveShift ? "#059669" : "#0f172a" }}>
            {timeStr}
          </div>
          {location?.address && (
            <div style={{ color: "#475569", maxWidth: 165, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={location.address}>
              {location.address}
            </div>
          )}
          {mapHref && (
            <a href={mapHref} target="_blank" rel="noopener noreferrer" style={{ color: "#2563eb", fontWeight: 600, textDecoration: "none", fontSize: 10.5 }}>
              📍 Map ({Number(location.lat).toFixed(4)}, {Number(location.lng).toFixed(4)})
            </a>
          )}
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <PageHeader
        title="Attendance & Shift Verification"
        subtitle="Automatic session-based attendance verified with live selfie, timing & GPS"
        actions={
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {view === "table" && (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  style={{ padding: "7px 10px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 13, fontWeight: 600 }}
                />
                <span style={{ padding: "6px 10px", borderRadius: 8, background: "#e0e7ff", color: "#3730a3", fontWeight: 800, fontSize: 12 }}>
                  {selectedDayName}
                </span>
              </div>
            )}
            <select
              value={viewDate.getMonth()}
              onChange={(e) => setViewDate(new Date(viewDate.getFullYear(), Number(e.target.value), 1))}
              style={{ padding: "7px 10px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", fontSize: 12.5, fontWeight: 600 }}
            >
              {MONTH_LIST.map((mn, idx) => (
                <option key={mn} value={idx}>{mn}</option>
              ))}
            </select>
            <select
              value={viewDate.getFullYear()}
              onChange={(e) => setViewDate(new Date(Number(e.target.value), viewDate.getMonth(), 1))}
              style={{ padding: "7px 10px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", fontSize: 12.5, fontWeight: 600 }}
            >
              {[viewDate.getFullYear() - 2, viewDate.getFullYear() - 1, viewDate.getFullYear(), viewDate.getFullYear() + 1].filter((v, i, a) => a.indexOf(v) === i).map((yr) => (
                <option key={yr} value={yr}>{yr}</option>
              ))}
            </select>
            <button type="button" onClick={() => setView("table")} style={pillButton(view === "table")}>Daily Table</button>
            <button type="button" onClick={() => setView("weekly")} style={pillButton(view === "weekly")}>Weekly Report</button>
            <button type="button" onClick={() => setView("calendar")} style={pillButton(view === "calendar")}>Monthly Matrix</button>
            <button
              type="button"
              onClick={handleExportAttendanceExcel}
              disabled={exportingAtt}
              style={{
                padding: "7px 14px",
                borderRadius: 10,
                border: "none",
                background: exportingAtt ? "#94a3b8" : "linear-gradient(135deg,#17365D,#4472C4)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 12.5,
                cursor: exportingAtt ? "not-allowed" : "pointer",
              }}
            >
              {exportingAtt ? "Exporting..." : "Export Excel"}
            </button>
          </div>
        }
      />

      {/* Top Summary KPI Bar */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
        <Card style={{ padding: 16, borderLeft: "4px solid #6366f1" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Total Approved Staff</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: "#0f172a", marginTop: 4 }}>{summary.totalApprovedStaff}</div>
        </Card>
        <Card style={{ padding: 16, borderLeft: "4px solid #10b981" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Present (Logged In)</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: "#059669", marginTop: 4 }}>{summary.presentCount}</div>
        </Card>
        <Card style={{ padding: 16, borderLeft: "4px solid #3b82f6" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Active on Shift</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: "#2563eb", marginTop: 4 }}>{summary.activeShiftCount}</div>
        </Card>
        <Card style={{ padding: 16, borderLeft: "4px solid #ef4444" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Absent</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: "#dc2626", marginTop: 4 }}>{summary.absentCount}</div>
        </Card>
      </div>

      {/* Employee Search Bar (Name / Employee ID → Weekly Report) */}
      <Card style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", background: "#f8fafc" }}>
        <input
          type="text"
          placeholder="Search Employee Name or ID (e.g. TECH-1001) to view complete weekly report..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && searchQuery.trim()) {
              setView("weekly");
              loadWeeklyReport(searchQuery, weekStart);
            }
          }}
          style={{
            flex: 1,
            minWidth: 260,
            padding: "8px 14px",
            borderRadius: 10,
            border: "1px solid #cbd5e1",
            background: "#fff",
            fontSize: 13,
          }}
        />
        <button
          type="button"
          onClick={() => { setView("weekly"); loadWeeklyReport(searchQuery, weekStart); }}
          style={{ padding: "8px 16px", borderRadius: 10, border: "none", background: "#4f46e5", color: "#fff", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
        >
          View Weekly Report
        </button>
        {searchQuery && (
          <button
            type="button"
            onClick={() => { setSearchQuery(""); if (view === "weekly") loadWeeklyReport("", weekStart); }}
            style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", color: "#475569", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
          >
            Clear
          </button>
        )}
        <span style={{ fontSize: 11.5, color: "#64748b" }}>
          Tip: Click any employee name to open their full <strong>Employee Overview</strong>.
        </span>
      </Card>

      {view === "weekly" && (
        <Card style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
            <SectionHeader title={`Weekly Attendance Report (${weeklyData.weekStart || weekStart} to ${weeklyData.weekEnd || ""})`} />
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button type="button" onClick={() => shiftWeek(-7)} style={{ ...pillButton(false), padding: "5px 10px" }}>← Prev Week</button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  const dow = d.getDay();
                  d.setDate(d.getDate() + (dow === 0 ? -6 : 1 - dow));
                  setWeekStart(d.toISOString().slice(0, 10));
                }}
                style={{ ...pillButton(false), padding: "5px 10px" }}
              >
                This Week
              </button>
              <button type="button" onClick={() => shiftWeek(7)} style={{ ...pillButton(false), padding: "5px 10px" }}>Next Week →</button>
            </div>
          </div>

          {loadingWeekly ? (
            <div style={{ padding: 30, textAlign: "center", color: "#64748b" }}>Loading weekly report...</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                    <th style={{ padding: "10px 12px", textAlign: "left", minWidth: 160 }}>Employee (Click for Overview)</th>
                    {(weeklyData.weekDates || []).map((wd) => (
                      <th
                        key={wd.date}
                        style={{
                          padding: "8px 6px",
                          textAlign: "center",
                          minWidth: 92,
                          background: wd.day === "Sunday" ? "#ffe4e6" : "#f8fafc",
                          color: wd.day === "Sunday" ? "#991b1b" : "#334155",
                        }}
                      >
                        <div style={{ fontWeight: 800, fontSize: 11.5 }}>{wd.dayShort}</div>
                        <div style={{ fontSize: 10.5, fontWeight: 500, color: "#64748b" }}>{wd.date.slice(5)}</div>
                      </th>
                    ))}
                    <th style={{ padding: "8px 8px", textAlign: "center" }}>Present</th>
                    <th style={{ padding: "8px 8px", textAlign: "center" }}>Total Hrs</th>
                    <th style={{ padding: "8px 8px", textAlign: "center" }}>Avg/Day</th>
                  </tr>
                </thead>
                <tbody>
                  {(weeklyData.employees || []).map((emp) => (
                    <tr key={emp.userId} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "10px 12px" }}>
                        <button
                          type="button"
                          onClick={() => openEmployeeOverview(emp.userId)}
                          style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontWeight: 800, color: "#4f46e5", fontSize: 13, textAlign: "left", textDecoration: "underline" }}
                        >
                          {emp.name}
                        </button>
                        <div style={{ fontSize: 11, color: "#64748b" }}>
                          {emp.employeeCode || emp.employeeId || "—"} • {String(emp.role || "").toUpperCase()}
                        </div>
                      </td>
                      {(emp.days || []).map((d) => {
                        const isP = d.status === "present";
                        const isF = d.status === "future";
                        return (
                          <td
                            key={d.date}
                            style={{
                              padding: "6px 4px",
                              textAlign: "center",
                              background: d.day === "Sunday" ? "#fff1f2" : "#fff",
                            }}
                          >
                            <span
                              style={{
                                display: "inline-block",
                                padding: "3px 8px",
                                borderRadius: 6,
                                fontSize: 10.5,
                                fontWeight: 800,
                                background: isP ? "#dcfce7" : isF ? "#f1f5f9" : "#fee2e2",
                                color: isP ? "#15803d" : isF ? "#94a3b8" : "#b91c1c",
                              }}
                            >
                              {isP ? "P" : isF ? "—" : "A"}
                            </span>
                            {isP && (
                              <div style={{ fontSize: 10, color: "#334155", marginTop: 2, fontWeight: 600 }}>
                                {d.workingHours}h
                              </div>
                            )}
                          </td>
                        );
                      })}
                      <td style={{ padding: "8px", textAlign: "center", fontWeight: 800, color: "#059669" }}>{emp.presentDays}d</td>
                      <td style={{ padding: "8px", textAlign: "center", fontWeight: 700 }}>{emp.totalHours}h</td>
                      <td style={{ padding: "8px", textAlign: "center", fontWeight: 600, color: "#475569" }}>{emp.averageHoursPerDay}h</td>
                    </tr>
                  ))}
                  {(!weeklyData.employees || weeklyData.employees.length === 0) && (
                    <tr>
                      <td colSpan={11} style={{ padding: 28, textAlign: "center", color: "#94a3b8" }}>
                        No employees matched your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {view === "calendar" && (
        <Card style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
            <SectionHeader title={`Monthly Attendance Matrix — ${currentMonthName}`} />
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 6, background: "#dcfce7", color: "#15803d" }}>P = Present</span>
              <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 6, background: "#fee2e2", color: "#b91c1c" }}>A = Absent</span>
              <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 6, background: "#f1f5f9", color: "#64748b" }}>- = Future</span>
              <button type="button" onClick={() => changeMonth(-1)} style={{ ...pillButton(false), padding: "4px 10px" }}>Prev</button>
              <button type="button" onClick={() => setViewDate(new Date())} style={{ ...pillButton(false), padding: "4px 10px" }}>Today</button>
              <button type="button" onClick={() => changeMonth(1)} style={{ ...pillButton(false), padding: "4px 10px" }}>Next</button>
            </div>
          </div>

          {loadingMatrix ? (
            <div style={{ padding: 40, textAlign: "center", color: "#64748b" }}>Loading monthly attendance matrix...</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                    <th rowSpan={2} style={{ padding: "8px 8px", textAlign: "left", minWidth: 145, position: "sticky", left: 0, background: "#f8fafc", zIndex: 2 }}>Staff Member</th>
                    {Array.from({ length: matrixData.daysInMonth || 30 }, (_, i) => i + 1).map((d) => {
                      const dStr = `${matrixData.year || viewDate.getFullYear()}-${String(matrixData.month || (viewDate.getMonth() + 1)).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                      const ds = getShortDay(dStr);
                      const isSun = ds === "Sun";
                      return (
                        <th key={`num-${d}`} style={{ padding: "4px 2px", textAlign: "center", minWidth: 26, background: isSun ? "#ffe4e6" : "#f8fafc", color: isSun ? "#991b1b" : "#334155", fontSize: 10.5, fontWeight: 800 }}>
                          {d}
                        </th>
                      );
                    })}
                    <th rowSpan={2} style={{ padding: "6px 6px", textAlign: "center", minWidth: 52 }}>Present</th>
                    <th rowSpan={2} style={{ padding: "6px 6px", textAlign: "center", minWidth: 56 }}>Hours</th>
                  </tr>
                  <tr style={{ background: "#f1f5f9", borderBottom: "1px solid #e2e8f0" }}>
                    {Array.from({ length: matrixData.daysInMonth || 30 }, (_, i) => i + 1).map((d) => {
                      const dStr = `${matrixData.year || viewDate.getFullYear()}-${String(matrixData.month || (viewDate.getMonth() + 1)).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                      const ds = getShortDay(dStr);
                      const isSun = ds === "Sun";
                      return (
                        <th key={`day-${d}`} style={{ padding: "2px 1px", textAlign: "center", fontSize: 9, fontWeight: 700, background: isSun ? "#fecdd3" : "#f1f5f9", color: isSun ? "#991b1b" : "#64748b" }}>
                          {ds}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {(matrixData.staff || []).map((emp) => (
                    <tr key={emp.userId} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "6px 8px", fontWeight: 700, color: "#0f172a", position: "sticky", left: 0, background: "#fff", zIndex: 1 }}>
                        <button
                          type="button"
                          onClick={() => openEmployeeOverview(emp.userId)}
                          style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontWeight: 700, color: "#4f46e5", fontSize: 12, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 135, textDecoration: "underline" }}
                          title="Click to open Employee Overview"
                        >
                          {emp.name}
                        </button>
                        <div style={{ fontSize: 9.5, color: "#64748b", textTransform: "uppercase" }}>{emp.employeeCode || emp.role}</div>
                      </td>
                      {Array.from({ length: matrixData.daysInMonth || 30 }, (_, i) => String(i + 1).padStart(2, "0")).map((dayKey) => {
                        const cell = emp.days?.[dayKey];
                        const st = cell?.status || "future";
                        const bg = st === "P" ? "#dcfce7" : st === "A" ? "#fee2e2" : "#f1f5f9";
                        const color = st === "P" ? "#15803d" : st === "A" ? "#b91c1c" : "#94a3b8";
                        return (
                          <td key={dayKey} style={{ padding: 2, textAlign: "center" }}>
                            <button
                              type="button"
                              onClick={() =>
                                setShiftDetailModal({
                                  name: emp.name,
                                  role: emp.role,
                                  date: cell?.date || `${matrixData.year}-${String(matrixData.month).padStart(2, "0")}-${dayKey}`,
                                  status: st === "P" ? "present" : "absent",
                                  loginTime: cell?.loginTime || null,
                                  logoutTime: cell?.logoutTime || null,
                                  totalHours: cell?.totalHours || 0,
                                  loginSelfieUrl: cell?.loginSelfieUrl || "",
                                  loginLocation: cell?.loginLocation || null,
                                  logoutSelfieUrl: cell?.logoutSelfieUrl || "",
                                  logoutLocation: cell?.logoutLocation || null,
                                })
                              }
                              title={`${emp.name} (${cell?.date || dayKey}): ${st === "P" ? "Present" : st === "A" ? "Absent" : "Future"}`}
                              style={{
                                width: 20,
                                height: 20,
                                borderRadius: 5,
                                border: "none",
                                background: bg,
                                color,
                                fontWeight: 800,
                                fontSize: 10,
                                cursor: "pointer",
                              }}
                            >
                              {st === "future" ? "-" : st}
                            </button>
                          </td>
                        );
                      })}
                      <td style={{ padding: "6px 6px", textAlign: "center", fontWeight: 800, color: "#059669" }}>{emp.presentDays}d</td>
                      <td style={{ padding: "6px 6px", textAlign: "center", fontWeight: 700, color: "#0f172a" }}>{emp.totalHours}h</td>
                    </tr>
                  ))}
                  {(!matrixData.staff || matrixData.staff.length === 0) && (
                    <tr>
                      <td colSpan={(matrixData.daysInMonth || 30) + 3} style={{ padding: 30, textAlign: "center", color: "#94a3b8" }}>
                        No approved staff found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {view === "table" && (
        <DataCard loading={loadingDaily} error={errorDaily} empty={!filteredDailyList.length} emptyText="No matching staff found.">
          <TableWrapper
            headers={["Staff Member & ID", "Date / Day", "Role", "Status", "Login (Selfie + Time + GPS)", "Logout (Selfie + Time + GPS)", "Total Hours", "Details"]}
            rows={filteredDailyList.map((record) => {
              const isPresent = record.status === "present";
              const dayShort = record.dayShort || getShortDay(record.date || selectedDate);
              return (
                <tr key={record.id || record.userId} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={TD_STYLE}>
                    <button
                      type="button"
                      onClick={() => openEmployeeOverview(record.userId)}
                      style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontWeight: 800, color: "#4f46e5", fontSize: 13.5, textAlign: "left", textDecoration: "underline" }}
                      title="Click to open Employee Overview"
                    >
                      {record.name}
                    </button>
                    <div style={{ fontSize: 11, color: "#64748b" }}>
                      {record.employeeCode || record.employeeId || "—"} {record.mobileNumber ? `• ${record.mobileNumber}` : ""}
                    </div>
                  </td>
                  <td style={TD_STYLE}>
                    <div style={{ fontWeight: 700, color: "#0f172a", fontSize: 12 }}>{record.date || selectedDate}</div>
                    <span style={{ fontSize: 10.5, fontWeight: 800, padding: "2px 6px", borderRadius: 5, background: dayShort === "Sun" ? "#ffe4e6" : "#e0e7ff", color: dayShort === "Sun" ? "#991b1b" : "#3730a3" }}>
                      {record.day || getFullDay(record.date || selectedDate)}
                    </span>
                  </td>
                  <td style={TD_STYLE}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase" }}>{record.role}</div>
                  </td>
                  <td style={TD_STYLE}>
                    <span style={{
                      padding: "4px 10px",
                      borderRadius: 99,
                      fontSize: 11,
                      fontWeight: 800,
                      background: isPresent ? "#dcfce7" : "#fee2e2",
                      color: isPresent ? "#15803d" : "#b91c1c",
                    }}>
                      {isPresent ? "PRESENT" : "ABSENT"}
                    </span>
                  </td>
                  <td style={TD_STYLE}>{renderShiftCell(record, record.loginTime, record.loginSelfieUrl, record.loginLocation, "Login")}</td>
                  <td style={TD_STYLE}>{renderShiftCell(record, record.logoutTime, record.logoutSelfieUrl, record.logoutLocation, "Logout")}</td>
                  <td style={{ ...TD_STYLE, fontWeight: 700, color: "#0f172a" }}>{record.totalHours ?? record.workingHours ?? 0}h</td>
                  <td style={TD_STYLE}>
                    <button
                      type="button"
                      onClick={() => setShiftDetailModal(record)}
                      style={{
                        border: "1px solid #cbd5e1",
                        background: "#fff",
                        borderRadius: 8,
                        padding: "6px 12px",
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: "#4f46e5",
                        cursor: "pointer",
                      }}
                    >
                      View Shift Details
                    </button>
                  </td>
                </tr>
              );
            })}
          />
        </DataCard>
      )}

      {shiftDetailModal && (
        <Modal open={true} title={`Shift Details — ${shiftDetailModal.name} (${shiftDetailModal.date})`} onClose={() => setShiftDetailModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f8fafc", padding: 12, borderRadius: 10, border: "1px solid #e2e8f0" }}>
              <div>
                <div style={{ fontWeight: 800, color: "#0f172a" }}>{shiftDetailModal.name}</div>
                <div style={{ fontSize: 12, color: "#64748b", textTransform: "uppercase" }}>{shiftDetailModal.role} • Total Hours: {shiftDetailModal.totalHours ?? shiftDetailModal.workingHours ?? 0}h</div>
              </div>
              <span style={{
                padding: "4px 12px",
                borderRadius: 99,
                fontSize: 11,
                fontWeight: 800,
                background: shiftDetailModal.status === "present" ? "#dcfce7" : "#fee2e2",
                color: shiftDetailModal.status === "present" ? "#15803d" : "#b91c1c",
              }}>
                {(shiftDetailModal.status || "absent").toUpperCase()}
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              {[
                { label: "Shift Login", time: shiftDetailModal.loginTime, selfie: shiftDetailModal.loginSelfieUrl, loc: shiftDetailModal.loginLocation },
                { label: "Shift Logout", time: shiftDetailModal.logoutTime, selfie: shiftDetailModal.logoutSelfieUrl, loc: shiftDetailModal.logoutLocation },
              ].map((item) => (
                <div key={item.label} style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 14, background: "#fff" }}>
                  <div style={{ fontWeight: 800, fontSize: 13, color: "#0f172a", marginBottom: 8 }}>{item.label}</div>
                  {item.selfie ? (
                    <img
                      src={item.selfie}
                      alt={item.label}
                      onClick={() => setLightboxSelfie({ url: item.selfie, title: `${shiftDetailModal.name} — ${item.label}`, location: item.loc, time: item.time })}
                      style={{ width: "100%", height: 180, objectFit: "cover", borderRadius: 10, border: "1px solid #cbd5e1", cursor: "pointer", marginBottom: 10 }}
                    />
                  ) : (
                    <div style={{ width: "100%", height: 120, borderRadius: 10, background: "#f8fafc", border: "1px dashed #cbd5e1", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 12, marginBottom: 10 }}>
                      No selfie captured
                    </div>
                  )}
                  <div style={{ fontSize: 12, color: "#0f172a", fontWeight: 700 }}>
                    Time: {item.time ? new Date(item.time).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : "—"}
                  </div>
                  {item.loc?.address && (
                    <div style={{ fontSize: 12, color: "#475569", marginTop: 4 }}>📍 {item.loc.address}</div>
                  )}
                  {item.loc?.lat != null && item.loc?.lng != null && (
                    <a
                      href={`https://www.google.com/maps?q=${item.loc.lat},${item.loc.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display: "inline-block", marginTop: 6, fontSize: 12, color: "#2563eb", fontWeight: 700 }}
                    >
                      Open in Google Maps ({Number(item.loc.lat).toFixed(4)}, {Number(item.loc.lng).toFixed(4)})
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}

      {overviewEmpId && (
        <Modal
          open={true}
          onClose={() => { setOverviewEmpId(null); setOverviewData(null); }}
          title={overviewData?.employee ? `Employee Overview — ${overviewData.employee.name} (${overviewData.period?.monthName} ${overviewData.period?.year})` : "Employee Overview"}
          width="min(900px, 96%)"
        >
          {loadingOverview ? (
            <div style={{ padding: 40, textAlign: "center", color: "#64748b" }}>Loading employee overview...</div>
          ) : !overviewData ? (
            <div style={{ padding: 30, textAlign: "center", color: "#ef4444" }}>Unable to load overview data.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {/* Header Info */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, padding: 14, borderRadius: 12, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
                <div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: "#0f172a" }}>{overviewData.employee?.name}</div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>
                    ID: {overviewData.employee?.employeeCode || overviewData.employee?.employeeId || "—"} • {String(overviewData.employee?.role || "").toUpperCase()} • {overviewData.employee?.mobileNumber}
                  </div>
                </div>
                <span style={{
                  padding: "4px 12px", borderRadius: 99, fontSize: 11.5, fontWeight: 800,
                  background: overviewData.employee?.travelAllowanceEnabled ? "#dcfce7" : "#f1f5f9",
                  color: overviewData.employee?.travelAllowanceEnabled ? "#15803d" : "#64748b",
                }}>
                  Travel Allowance: {overviewData.employee?.travelAllowanceEnabled ? "ENABLED" : "DISABLED"}
                </span>
              </div>

              {/* Attendance & Task KPI Cards */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
                <div style={{ padding: 14, borderRadius: 12, background: "#ecfdf5", border: "1px solid #a7f3d0" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#065f46", textTransform: "uppercase" }}>Days Attended</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: "#059669", marginTop: 4 }}>{overviewData.attendance?.daysAttended || 0}d</div>
                  <div style={{ fontSize: 11, color: "#047857" }}>Absent: {overviewData.attendance?.absentDays || 0}d</div>
                </div>
                <div style={{ padding: 14, borderRadius: 12, background: "#eff6ff", border: "1px solid #bfdbfe" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#1e40af", textTransform: "uppercase" }}>Completed Works</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: "#1d4ed8", marginTop: 4 }}>{overviewData.tasks?.totalCompleted || 0}</div>
                  <div style={{ fontSize: 11, color: "#1e40af" }}>This month: {overviewData.tasks?.monthlyCompleted || 0}</div>
                </div>
                <div style={{ padding: 14, borderRadius: 12, background: "#fefce8", border: "1px solid #fde047" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#854d0e", textTransform: "uppercase" }}>Total Hours</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: "#a16207", marginTop: 4 }}>{overviewData.attendance?.totalWorkingHours || 0}h</div>
                  <div style={{ fontSize: 11, color: "#854d0e" }}>{overviewData.period?.monthName} {overviewData.period?.year}</div>
                </div>
                <div style={{ padding: 14, borderRadius: 12, background: "#f5f3ff", border: "1px solid #ddd6fe" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#5b21b6", textTransform: "uppercase" }}>Avg Hours / Day</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: "#6d28d9", marginTop: 4 }}>{overviewData.attendance?.averageWorkingHoursPerDay || 0}h</div>
                  <div style={{ fontSize: 11, color: "#5b21b6" }}>Per attended day</div>
                </div>
              </div>

              {/* Allowances Paid So Far: Weekly / Monthly / Yearly */}
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#17365D", textTransform: "uppercase", marginBottom: 8 }}>
                  Allowances Summary (Approved / Claimed)
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
                  {[
                    { title: "Weekly Allowance", sub: `${overviewData.allowances?.weekRange?.start || ""} to ${overviewData.allowances?.weekRange?.end || ""}`, bucket: overviewData.allowances?.weekly },
                    { title: `Monthly (${overviewData.period?.monthName})`, sub: `${overviewData.allowances?.monthly?.entries || 0} entries`, bucket: overviewData.allowances?.monthly },
                    { title: `Yearly (${overviewData.period?.year})`, sub: `${overviewData.allowances?.yearly?.entries || 0} entries`, bucket: overviewData.allowances?.yearly },
                  ].map((item) => (
                    <div key={item.title} style={{ padding: 14, borderRadius: 12, background: "#fff", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#334155" }}>{item.title}</div>
                      <div style={{ fontSize: 22, fontWeight: 900, color: "#17365D", marginTop: 4 }}>
                        ₹{Number(item.bucket?.paidApproved || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                        Review: ₹{Number(item.bucket?.approved || 0).toFixed(2)} • Claimed: ₹{Number(item.bucket?.claimed || 0).toFixed(2)}
                      </div>
                      <div style={{ fontSize: 10.5, color: "#94a3b8" }}>{item.sub}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Daily Working Hours Breakdown */}
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#17365D", textTransform: "uppercase", marginBottom: 8 }}>
                  Daily Working Hours Breakdown — {overviewData.period?.monthName} {overviewData.period?.year}
                </div>
                <div style={{ maxHeight: 280, overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: 10 }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead style={{ position: "sticky", top: 0, background: "#f8fafc" }}>
                      <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                        <th style={{ padding: "8px 10px", textAlign: "left" }}>Date</th>
                        <th style={{ padding: "8px 10px", textAlign: "left" }}>Day</th>
                        <th style={{ padding: "8px 10px", textAlign: "center" }}>Status</th>
                        <th style={{ padding: "8px 10px", textAlign: "center" }}>Login</th>
                        <th style={{ padding: "8px 10px", textAlign: "center" }}>Logout</th>
                        <th style={{ padding: "8px 10px", textAlign: "right" }}>Hours</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(overviewData.attendance?.dailyBreakdown || []).map((row) => (
                        <tr key={row.date} style={{ borderBottom: "1px solid #f1f5f9", background: row.day === "Sunday" ? "#fff1f2" : "#fff" }}>
                          <td style={{ padding: "6px 10px", fontWeight: 600 }}>{row.date}</td>
                          <td style={{ padding: "6px 10px", color: row.day === "Sunday" ? "#991b1b" : "#475569" }}>{row.dayShort}</td>
                          <td style={{ padding: "6px 10px", textAlign: "center" }}>
                            <span style={{
                              padding: "2px 8px", borderRadius: 99, fontSize: 10.5, fontWeight: 700,
                              background: row.status === "present" ? "#dcfce7" : row.status === "future" ? "#f1f5f9" : "#fee2e2",
                              color: row.status === "present" ? "#15803d" : row.status === "future" ? "#94a3b8" : "#b91c1c",
                            }}>
                              {row.status === "present" ? "PRESENT" : row.status === "future" ? "—" : "ABSENT"}
                            </span>
                          </td>
                          <td style={{ padding: "6px 10px", textAlign: "center" }}>
                            {row.loginTime ? new Date(row.loginTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                          </td>
                          <td style={{ padding: "6px 10px", textAlign: "center" }}>
                            {row.logoutTime ? new Date(row.logoutTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                          </td>
                          <td style={{ padding: "6px 10px", textAlign: "right", fontWeight: 700 }}>{row.workingHours || 0}h</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </Modal>
      )}

      {lightboxSelfie && (
        <Modal open={!!lightboxSelfie} onClose={() => setLightboxSelfie(null)} title={lightboxSelfie.title}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <img
              src={lightboxSelfie.url}
              alt={lightboxSelfie.title}
              style={{ maxWidth: "100%", maxHeight: "65vh", borderRadius: 12, objectFit: "contain", border: "1px solid #e2e8f0" }}
            />
            {lightboxSelfie.time && (
              <div style={{ fontSize: 12.5, color: "#475569", fontWeight: 600 }}>
                Captured: {new Date(lightboxSelfie.time).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
              </div>
            )}
            {lightboxSelfie.location?.address && (
              <div style={{ fontSize: 13, color: "#334155", textAlign: "center" }}>
                📍 {lightboxSelfie.location.address}
              </div>
            )}
            {lightboxSelfie.location?.lat != null && lightboxSelfie.location?.lng != null && (
              <a
                href={`https://www.google.com/maps?q=${lightboxSelfie.location.lat},${lightboxSelfie.location.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: 13, color: "#2563eb", fontWeight: 700 }}
              >
                Open GPS Location in Google Maps
              </a>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

export function ServiceRequestsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [subcategoryFilter, setSubcategoryFilter] = useState("all");
  const [cameraTypeFilter, setCameraTypeFilter] = useState("all");
  const [cctvOptions, setCctvOptions] = useState({ categories: [], subcategories: [], cameraTypes: [] });
  const [assignModal, setAssignModal] = useState(null);
  const [viewModal, setViewModal] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [technicians, setTechnicians] = useState([]);
  const [selectedTechs, setSelectedTechs] = useState([]);
  const [leadTechId, setLeadTechId] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState("");
  const [availableTechs, setAvailableTechs] = useState([]);
  const [techLoading, setTechLoading] = useState(false);
  const [dispatchNote, setDispatchNote] = useState("");
  const [techSearch, setTechSearch] = useState("");
  const [techFilter, setTechFilter] = useState("all");

  // Admin Verification & Instruction States
  const [verificationActionLoading, setVerificationActionLoading] = useState(false);
  const [reworkModalOpen, setReworkModalOpen] = useState(false);
  const [reworkNote, setReworkNote] = useState("");
  const [instructionText, setInstructionText] = useState("");
  const [instructionSending, setInstructionSending] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [createJobModalOpen, setCreateJobModalOpen] = useState(false);

  useEffect(() => {
    if (!selectedRequestId) return;

    const interval = setInterval(async () => {
      try {
        const { data } = await apiFetch(`/api/v2/admin/service-requests/${selectedRequestId}`);
        setViewModal(data);
      } catch (err) {
        console.error("Failed to poll service request details:", err.message);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [selectedRequestId]);

  const loadBookings = useCallback(async ({ showLoading = false } = {}) => {
    try {
      if (showLoading) setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (paymentFilter !== "all") params.set("paymentStatus", paymentFilter);
      if (categoryFilter !== "all") params.set("cctvCategory", categoryFilter);
      if (subcategoryFilter !== "all") params.set("cctvSubcategory", subcategoryFilter);
      if (cameraTypeFilter !== "all") params.set("cameraType", cameraTypeFilter);
      const url = `/api/v2/admin/service-requests${params.toString() ? `?${params.toString()}` : ""}`;
      const { data } = await apiFetch(url);
      setBookings(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [statusFilter, paymentFilter, categoryFilter, subcategoryFilter, cameraTypeFilter]);

  function buildEditForm(data) {
    return {
      customerName: data.customerName || "",
      customerPhone: data.customerPhone || "",
      customerEmail: data.customerEmail || "",
      status: data.status || "pending",
      technicianId: data.technicianId || "",
      date: data.date || "",
      timeSlot: data.timeSlot || "",
      address: data.address || "",
      city: data.city || "",
      state: data.state || "",
      pincode: data.pincode || "",
      mapLink: data.mapLink || "",
      internalNotes: data.internalNotes || "",
      priority: data.priority || "medium",
      tags: data.tags || "",
      paymentStatus: data.paymentStatus || "pending",
    };
  }

  async function openRequestDetails(booking) {
    setSelectedRequestId(booking.id);
    setDetailLoading(true);
    setViewModal(booking);
    setEditForm(buildEditForm(booking));
    try {
      const { data } = await apiFetch(`/api/v2/admin/service-requests/${booking.id}`);
      setViewModal(data);
      setEditForm(buildEditForm(data));
    } catch (err) {
      toast(err.message, { duration: 4000 });
    } finally {
      setDetailLoading(false);
    }
  }

  function closeRequestDetails() {
    setViewModal(null);
    setEditForm(null);
    setSelectedRequestId(null);
  }

  function updateEditField(field, value) {
    setEditForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSaveChanges() {
    if (!viewModal || !editForm) return;
    if (!editForm.customerName?.trim()) {
      toast("Customer name is required", { duration: 3000 });
      return;
    }
    if (editForm.customerPhone && editForm.customerPhone.replace(/\D/g, "").length < 10) {
      toast("Phone must be at least 10 digits", { duration: 3000 });
      return;
    }
    try {
      setSaving(true);
      const { data } = await apiFetch(`/api/v2/admin/service-requests/${viewModal.id}`, {
        method: "PUT",
        body: editForm,
      });
      setViewModal(data);
      setEditForm(buildEditForm(data));
      setBookings((prev) => prev.map((b) => (b.id === data.id ? data : b)));
      toast("Service request updated successfully");
    } catch (err) {
      toast(err.message, { duration: 4000 });
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateStatus(id, status) {
    try {
      const { data } = await apiFetch(`/api/v2/admin/service-requests/${id}`, {
        method: "PUT",
        body: { status },
      });
      await loadBookings();
      if (viewModal?.id === id && data) {
        setViewModal(data);
        setEditForm(buildEditForm(data));
      }
      toast(`Status updated to ${status.replace(/_/g, " ")}`);
    } catch (e) {
      toast(e.message, { duration: 4000 });
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Are you sure you want to delete this service request?")) return;
    try {
      await apiFetch(`/api/v2/admin/service-requests/${id}`, { method: "DELETE" });
      if (viewModal?.id === id) closeRequestDetails();
      await loadBookings();
      toast("Service request deleted");
    } catch (e) {
      toast(e.message, { duration: 4000 });
    }
  }

  async function handleVerifyJob(status, note = "") {
    if (!viewModal) return;
    try {
      setVerificationActionLoading(true);
      const { data } = await apiFetch(`/api/v2/admin/service-requests/${viewModal.id}/verify`, {
        method: "POST",
        body: { status, note },
      });
      setViewModal(data);
      setBookings((prev) => prev.map((b) => (b.id === data.id ? data : b)));
      toast(status === "verified" ? "Job approved & verified successfully!" : "Rework requested from technician.");
      setReworkModalOpen(false);
      setReworkNote("");
    } catch (err) {
      toast(err.message, { duration: 4000 });
    } finally {
      setVerificationActionLoading(false);
    }
  }

  async function handleSendInstruction() {
    if (!viewModal || !instructionText.trim()) return;
    try {
      setInstructionSending(true);
      const { data } = await apiFetch(`/api/v2/admin/service-requests/${viewModal.id}/instruction`, {
        method: "PATCH",
        body: { instruction: instructionText.trim() },
      });
      setViewModal(data);
      setBookings((prev) => prev.map((b) => (b.id === data.id ? data : b)));
      toast("Instruction sent to technician in real-time!");
      setInstructionText("");
    } catch (err) {
      toast(err.message, { duration: 4000 });
    } finally {
      setInstructionSending(false);
    }
  }

  useEffect(() => { loadBookings({ showLoading: true }); }, [loadBookings]);

  useEffect(() => {
    Promise.all([
      apiFetch("/api/v2/admin/services/cctv/categories"),
      apiFetch("/api/v2/admin/services/cctv/subcategories"),
      apiFetch("/api/v2/admin/services/cctv/camera-types"),
      apiFetch("/api/v2/admin/materials"),
      apiFetch("/api/v2/admin/services/cctv/products"),
      apiFetch("/api/v2/admin/users"),
    ]).then(([categories, subcategories, cameraTypes, addons, products, users]) => {
      setCctvOptions({
        categories: categories.data || [],
        subcategories: subcategories.data || [],
        cameraTypes: cameraTypes.data || [],
        addons: addons.data || [],
        products: products.data || [],
      });
      setTechnicians((users.data || []).filter(u => u.role === "technician"));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const interval = setInterval(loadBookings, 5000);
    return () => clearInterval(interval);
  }, [loadBookings]);

  async function openAssign(booking) {
    setAssignModal(booking);
    const existingIds = Array.isArray(booking.assignedTechnicians) && booking.assignedTechnicians.length > 0
      ? booking.assignedTechnicians.map((m) => String(m.technicianId?._id || m.technicianId || m._id || m)).filter(Boolean)
      : (booking.technicianId ? [String(booking.technicianId)] : []);
    setSelectedTechs(existingIds);
    setLeadTechId(String(booking.leadTechnicianId || booking.technicianId || existingIds[0] || ""));
    setDispatchNote(booking.dispatchNote || "");
    setAssignError("");
    setTechSearch("");
    setTechFilter("all");
    setTechLoading(true);
    try {
      const res = await apiFetch(`/api/v2/admin/technicians/available?bookingId=${booking.id}`);
      setAvailableTechs(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to load available technicians:", err);
      setAvailableTechs(technicians.map(t => ({
        ...t,
        id: t._id || t.id,
        availabilityStatus: t.availabilityStatus || "ONLINE",
        isOnline: t.availabilityStatus === "ONLINE",
        activeJobsCount: 0,
        rating: t.rating || 5,
        distanceKm: null,
      })));
    } finally {
      setTechLoading(false);
    }
  }

  function toggleAssignTech(techId) {
    const idStr = String(techId);
    setSelectedTechs((prev) => {
      if (prev.includes(idStr)) {
        const next = prev.filter((id) => id !== idStr);
        if (leadTechId === idStr) {
          setLeadTechId(next[0] || "");
        }
        return next;
      }
      const next = [...prev, idStr];
      if (!leadTechId) setLeadTechId(idStr);
      return next;
    });
  }

  async function handleAssign() {
    if (!selectedTechs.length) { setAssignError("Please select at least one technician"); return; }
    const resolvedLead = leadTechId && selectedTechs.includes(leadTechId) ? leadTechId : selectedTechs[0];
    try {
      setAssigning(true);
      setAssignError("");
      await apiFetch(`/api/v2/admin/bookings/${assignModal.id}/assign`, {
        method: "POST",
        body: {
          technicianId: resolvedLead,
          technicianIds: selectedTechs,
          leadTechnicianId: resolvedLead,
          dispatchNote: dispatchNote.trim(),
        },
      });
      setAssignModal(null);
      await loadBookings();
      if (viewModal?.id === assignModal.id) {
        const { data } = await apiFetch(`/api/v2/admin/service-requests/${assignModal.id}`);
        setViewModal(data);
      }
      toast("Technician assigned and dispatched successfully");
    } catch (err) {
      setAssignError(err.message);
    } finally {
      setAssigning(false);
    }
  }

  const filteredTechs = useMemo(() => {
    return availableTechs.filter(t => {
      if (techFilter === "online" && t.availabilityStatus !== "ONLINE") return false;
      if (techFilter === "available" && t.activeJobsCount > 0) return false;
      if (techSearch.trim()) {
        const q = techSearch.toLowerCase();
        const matchesName = (t.name || "").toLowerCase().includes(q);
        const matchesSkill = (t.specialty || "").toLowerCase().includes(q);
        return matchesName || matchesSkill;
      }
      return true;
    });
  }, [availableTechs, techFilter, techSearch]);

  const STATUS_COLORS = {
    pending: { bg: "#fef9c3", color: "#854d0e" },
    assigned: { bg: "#dbeafe", color: "#1d4ed8" },
    accepted: { bg: "#e0e7ff", color: "#4338ca" },
    travelling: { bg: "#ffedd5", color: "#c2410c" },
    arrived: { bg: "#ccfbf1", color: "#0f766e" },
    working: { bg: "#fce7f3", color: "#9d174d" },
    started: { bg: "#fce7f3", color: "#9d174d" },
    in_progress: { bg: "#fce7f3", color: "#9d174d" },
    work_uploaded: { bg: "#ede9fe", color: "#6d28d9" },
    completion_requested: { bg: "#fef3c7", color: "#b45309" },
    completed: { bg: "#dcfce7", color: "#15803d" },
    cancelled: { bg: "#fee2e2", color: "#b91c1c" },
    closed: { bg: "#f1f5f9", color: "#475569" },
  };

  function StatusChip({ status }) {
    const style = STATUS_COLORS[status] || { bg: "#f1f5f9", color: "#475569" };
    return (
      <span style={{ padding: "3px 10px", borderRadius: 99, fontSize: 11, fontWeight: 700, textTransform: "uppercase", background: style.bg, color: style.color }}>
        {status?.replace(/_/g, " ")}
      </span>
    );
  }

  function InfoSection({ title, children }) {
    return (
      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: "#6366f1", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 12 }}>{title}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>{children}</div>
      </div>
    );
  }

  const customerCoords = useMemo(() => {
    if (!viewModal) return null;
    const meta = viewModal.v2Metadata;
    const latStr = meta?.lat || (meta?.get ? meta.get('lat') : '') || '';
    const lngStr = meta?.lng || (meta?.get ? meta.get('lng') : '') || '';
    if (latStr && lngStr) return { lat: parseFloat(latStr), lng: parseFloat(lngStr) };
    if (viewModal.addressId?.latitude && viewModal.addressId?.longitude) return { lat: viewModal.addressId.latitude, lng: viewModal.addressId.longitude };
    const link = (editForm && editForm.mapLink) || viewModal.googleMapsLink || viewModal.location || '';
    if (link && link.includes('q=')) {
      const match = link.match(/q=([-\d.]+),([-\d.]+)/);
      if (match) return { lat: parseFloat(match[1]), lng: parseFloat(match[2]) };
    }
    return null;
  }, [viewModal, editForm]);

  const techCoords = useMemo(() => {
    if (!viewModal) return null;
    const techId = (editForm && editForm.technicianId) || viewModal.technicianId || viewModal.assignedTechnician?._id || viewModal.assignedTechnician?.id;
    const tech = technicians.find(t => t._id === techId || t.id === techId);
    if (tech?.lat && tech?.lng) return { lat: tech.lat, lng: tech.lng };
    return null;
  }, [viewModal, editForm, technicians]);

  function ExecutionTimeline({ booking, statusHistory = [] }) {
    const STAGES = [
      { key: "pending", label: "Booked", desc: "Customer placed service request" },
      { key: "assigned", label: "Technician Assigned", desc: "Assigned by Admin" },
      { key: "accepted", label: "Accepted", desc: "Technician accepted request" },
      { key: "travelling", label: "En Route", desc: "Technician travelling to site" },
      { key: "arrived", label: "Arrived", desc: "Technician arrived at site" },
      { key: "working", label: "In Progress", desc: "Work started (OTP verified)" },
      { key: "work_uploaded", label: "Worksheet & Proof", desc: "Photos & worksheet uploaded" },
      { key: "completed", label: "Completed", desc: "Job verified & finished" },
    ];

    const stageKeys = STAGES.map(s => s.key);
    const currentStatus = (booking.status === "started" || booking.status === "in_progress")
      ? "working"
      : (booking.status === "completion_requested" ? "work_uploaded" : booking.status);

    let currentIdx = stageKeys.indexOf(currentStatus);
    if (currentIdx === -1 && booking.status === "completed") currentIdx = stageKeys.length - 1;

    const historyMap = {};
    if (Array.isArray(statusHistory)) {
      statusHistory.forEach(h => {
        const k = (h.status === "started" || h.status === "in_progress")
          ? "working"
          : (h.status === "completion_requested" ? "work_uploaded" : h.status);
        if (!historyMap[k] || new Date(h.timestamp) > new Date(historyMap[k].timestamp)) {
          historyMap[k] = h;
        }
      });
    }

    return (
      <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 14, padding: 18, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, borderBottom: "1px solid #f1f5f9", paddingBottom: 10 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: "#4338ca", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              Live Execution Tracker
            </div>
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
              Stage: <b style={{ color: "#0f172a", textTransform: "uppercase" }}>{booking.status?.replace(/_/g, " ")}</b>
              {booking.technicianName && <span> · Assigned to <b style={{ color: "#0f172a" }}>{booking.technicianName}</b></span>}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {["travelling", "arrived", "working", "started", "in_progress"].includes(booking.status) && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#ecfdf5", color: "#047857", padding: "4px 10px", borderRadius: 99, fontSize: 11, fontWeight: 700 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#10b981", animation: "pulse 1.5s infinite" }} />
                LIVE IN FIELD
              </span>
            )}
            <StatusChip status={booking.status} />
          </div>
        </div>

        {booking.dispatchNote && (
          <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 10, padding: "10px 14px", marginBottom: 16, display: "flex", gap: 10, alignItems: "flex-start" }}>
            <span style={{ fontSize: 16 }}>📋</span>
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: "#92400e", textTransform: "uppercase" }}>Admin Dispatch Instructions</div>
              <div style={{ fontSize: 13, color: "#78350f", marginTop: 2, fontWeight: 500 }}>{booking.dispatchNote}</div>
            </div>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {STAGES.map((stage, idx) => {
            const isPassed = currentIdx > idx || booking.status === "completed";
            const isCurrent = currentIdx === idx && booking.status !== "completed";
            const record = historyMap[stage.key];
            const recordTime = record?.timestamp
              ? new Date(record.timestamp).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })
              : (stage.key === "completed" && booking.completedAt ? new Date(booking.completedAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : null);

            return (
              <div key={stage.key} style={{ display: "flex", gap: 12, alignItems: "flex-start", opacity: (isPassed || isCurrent) ? 1 : 0.55 }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <div style={{
                    width: 28,
                    height: 28,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 12,
                    fontWeight: 800,
                    background: isPassed ? "#10b981" : (isCurrent ? "#6366f1" : "#e2e8f0"),
                    color: (isPassed || isCurrent) ? "#fff" : "#94a3b8",
                    boxShadow: isCurrent ? "0 0 0 4px rgba(99, 102, 241, 0.2)" : "none",
                  }}>
                    {isPassed ? "✓" : (idx + 1)}
                  </div>
                  {idx < STAGES.length - 1 && (
                    <div style={{ width: 2, height: 26, background: isPassed ? "#10b981" : "#e2e8f0", margin: "3px 0" }} />
                  )}
                </div>
                <div style={{ flex: 1, paddingTop: 2 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontWeight: isCurrent ? 800 : 700, fontSize: 13, color: isCurrent ? "#4338ca" : "#1e293b" }}>
                      {stage.label}
                      {isCurrent && <span style={{ marginLeft: 8, fontSize: 10, background: "#e0e7ff", color: "#4338ca", padding: "1px 6px", borderRadius: 4 }}>CURRENT</span>}
                    </div>
                    {recordTime && (
                      <span style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>{recordTime}</span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{stage.desc}</div>
                  {record?.note && record.note !== "Status updated" && (
                    <div style={{ fontSize: 11, color: "#475569", background: "#f8fafc", padding: "3px 8px", borderRadius: 6, marginTop: 4, display: "inline-block", border: "1px solid #f1f5f9" }}>
                      Note: {record.note}
                    </div>
                  )}
                  {record?.lat && record?.lng && (
                    <div style={{ fontSize: 11, color: "#0284c7", marginTop: 2 }}>
                      📍 GPS: {Number(record.lat).toFixed(4)}, {Number(record.lng).toFixed(4)}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function resolveMediaUrl(url) {
    if (!url || typeof url !== "string") return url;
    if (url.startsWith("/uploads/")) return `https://api.techbes.co.in${url}`;
    return url;
  }

  function WorksheetProofSection({ worksheet, expenses = [], booking, onPreviewImage }) {
    const beforePhotos = ((worksheet?.beforePhotos && worksheet.beforePhotos.length > 0)
      ? worksheet.beforePhotos
      : (booking?.beforePhotos || [])).map(resolveMediaUrl);
    const duringPhotos = ((worksheet?.duringPhotos && worksheet.duringPhotos.length > 0)
      ? worksheet.duringPhotos
      : (booking?.duringPhotos || [])).map(resolveMediaUrl);
    const afterPhotos = ((worksheet?.afterPhotos && worksheet.afterPhotos.length > 0)
      ? worksheet.afterPhotos
      : (booking?.afterPhotos || [])).map(resolveMediaUrl);
    const observations = worksheet?.technicianObservations || booking?.technicianObservations;
    const customerSignature = resolveMediaUrl(worksheet?.customerSignatureUrl || booking?.customerSignature);
    const technicianSignature = resolveMediaUrl(worksheet?.technicianSignatureUrl || booking?.technicianSignature);

    if (!worksheet && (!expenses || !expenses.length) && !beforePhotos.length && !duringPhotos.length && !afterPhotos.length) return null;

    return (
      <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 14, padding: 18, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, borderBottom: "1px solid #f1f5f9", paddingBottom: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#0d9488", textTransform: "uppercase", letterSpacing: "0.5px" }}>
            Digital Service Worksheet & Photo Proof
          </div>
          {worksheet?.status && (
            <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 6, background: worksheet.status === "approved" ? "#dcfce7" : "#fef3c7", color: worksheet.status === "approved" ? "#166534" : "#b45309", textTransform: "uppercase" }}>
              {worksheet.status}
            </span>
          )}
        </div>

        {worksheet && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 12, marginBottom: 14 }}>
            <div><b>Worksheet #:</b> {worksheet.worksheetNumber || "WS-PENDING"}</div>
            <div><b>Customer OTP Verified:</b> {worksheet.completionOtpVerified ? "✓ Yes" : "No"}</div>
            {worksheet.arrivalTime && <div><b>Arrival:</b> {new Date(worksheet.arrivalTime).toLocaleTimeString()}</div>}
            {worksheet.workEndTime && <div><b>Finish:</b> {new Date(worksheet.workEndTime).toLocaleTimeString()}</div>}
          </div>
        )}

        {beforePhotos.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: 6 }}>
              Before Service Photos ({beforePhotos.length})
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {beforePhotos.map((url, i) => (
                <div key={i} onClick={() => onPreviewImage && onPreviewImage(url)} style={{ cursor: "pointer", position: "relative" }} title="Click to view full photo">
                  <img src={url} alt={`Before ${i + 1}`} style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 8, border: "1px solid #cbd5e1", transition: "transform 0.15s" }} />
                </div>
              ))}
            </div>
          </div>
        )}

        {duringPhotos.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: 6 }}>
              During Work Photos ({duringPhotos.length})
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {duringPhotos.map((url, i) => (
                <div key={i} onClick={() => onPreviewImage && onPreviewImage(url)} style={{ cursor: "pointer", position: "relative" }} title="Click to view full photo">
                  <img src={url} alt={`During ${i + 1}`} style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 8, border: "1px solid #cbd5e1", transition: "transform 0.15s" }} />
                </div>
              ))}
            </div>
          </div>
        )}

        {afterPhotos.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: 6 }}>
              After Completion Photos ({afterPhotos.length})
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {afterPhotos.map((url, i) => (
                <div key={i} onClick={() => onPreviewImage && onPreviewImage(url)} style={{ cursor: "pointer", position: "relative" }} title="Click to view full photo">
                  <img src={url} alt={`After ${i + 1}`} style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 8, border: "1px solid #cbd5e1", transition: "transform 0.15s" }} />
                </div>
              ))}
            </div>
          </div>
        )}

        {observations && (
          <div style={{ marginBottom: 14, background: "#f8fafc", padding: "10px 14px", borderRadius: 8, border: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#475569", textTransform: "uppercase", marginBottom: 4 }}>
              Technician Field Observations / Notes
            </div>
            <div style={{ fontSize: 13, color: "#1e293b", whiteSpace: "pre-wrap" }}>{observations}</div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 10 }}>
          {customerSignature && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: 6 }}>
                Customer Sign-off Signature
              </div>
              <img src={customerSignature} alt="Customer Signature" style={{ maxHeight: 60, maxWidth: "100%", objectFit: "contain", background: "#f8fafc", padding: 6, borderRadius: 6, border: "1px solid #e2e8f0", cursor: "pointer" }} onClick={() => onPreviewImage && onPreviewImage(customerSignature)} />
            </div>
          )}
          {technicianSignature && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: 6 }}>
                Technician Sign-off Signature
              </div>
              <img src={technicianSignature} alt="Technician Signature" style={{ maxHeight: 60, maxWidth: "100%", objectFit: "contain", background: "#f8fafc", padding: 6, borderRadius: 6, border: "1px solid #e2e8f0", cursor: "pointer" }} onClick={() => onPreviewImage && onPreviewImage(technicianSignature)} />
            </div>
          )}
        </div>

        {expenses && expenses.length > 0 && (
          <div style={{ marginTop: 12, borderTop: "1px solid #f1f5f9", paddingTop: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: 6 }}>
              Technician Field Expenses ({expenses.length})
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {expenses.map((exp, i) => {
                const expId = exp._id || exp.id;
                const expStatus = exp.status || "pending";
                const statusColors = {
                  approved: { bg: "#dcfce7", color: "#15803d" },
                  rejected: { bg: "#fee2e2", color: "#b91c1c" },
                  pending: { bg: "#fef3c7", color: "#b45309" },
                };
                const sc = statusColors[expStatus] || statusColors.pending;
                return (
                  <div key={expId || i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, background: "#f8fafc", padding: "8px 10px", borderRadius: 8, border: "1px solid #e2e8f0", gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontWeight: 600, color: "#0f172a" }}>{exp.description}</span>
                        <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 99, background: sc.bg, color: sc.color, textTransform: "uppercase" }}>
                          {expStatus}
                        </span>
                      </div>
                      {exp.receiptUrl && !exp.startMeterPhotoUrl && (
                        <span onClick={() => onPreviewImage && onPreviewImage(exp.receiptUrl)} style={{ fontSize: 11, color: "#4f46e5", textDecoration: "underline", cursor: "pointer" }}>View Receipt</span>
                      )}
                      {(exp.startMeterPhotoUrl || exp.endMeterPhotoUrl || exp.totalKm != null) && (
                        <div style={{ marginTop: 6, padding: 8, background: "#fff", borderRadius: 8, border: "1px solid #e2e8f0" }}>
                          <div style={{ fontSize: 11, color: "#334155", fontWeight: 700, marginBottom: 6 }}>
                            🚗 {exp.totalKm ?? 0} km ({exp.startKm ?? "—"} km → {exp.endKm ?? "—"} km) • ₹{exp.ratePerKm ?? 5}/km
                            {(exp.fromLocation || exp.toLocation) && (
                              <span style={{ fontWeight: 500, color: "#64748b" }}> • {exp.fromLocation || "Start"} → {exp.toLocation || "End"}</span>
                            )}
                          </div>
                          <div style={{ display: "flex", gap: 10 }}>
                            {exp.startMeterPhotoUrl && (
                              <div onClick={() => onPreviewImage && onPreviewImage(exp.startMeterPhotoUrl)} style={{ cursor: "pointer", textAlign: "center" }}>
                                <img src={exp.startMeterPhotoUrl} alt="Start Meter" style={{ width: 64, height: 48, objectFit: "cover", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                                <div style={{ fontSize: 10, color: "#475569", fontWeight: 600 }}>Start ({exp.startKm} km)</div>
                              </div>
                            )}
                            {exp.endMeterPhotoUrl && (
                              <div onClick={() => onPreviewImage && onPreviewImage(exp.endMeterPhotoUrl)} style={{ cursor: "pointer", textAlign: "center" }}>
                                <img src={exp.endMeterPhotoUrl} alt="End Meter" style={{ width: 64, height: 48, objectFit: "cover", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                                <div style={{ fontSize: 10, color: "#475569", fontWeight: 600 }}>End ({exp.endKm} km)</div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontWeight: 800, color: "#0f172a" }}>₹{exp.amount}</span>
                      {expStatus === "pending" && expId && (
                        <>
                          <button
                            onClick={async () => {
                              try {
                                await apiFetch(`/api/v2/admin/expenses/${expId}/approve`, { method: "PATCH" });
                                toast("Expense approved!");
                                const { data } = await apiFetch(`/api/v2/admin/service-requests/${viewModal.id}`);
                                setViewModal(data);
                              } catch (err) { toast(err.message, { duration: 4000 }); }
                            }}
                            style={{ border: "none", background: "#16a34a", color: "#fff", borderRadius: 6, padding: "4px 8px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                          >
                            Approve
                          </button>
                          <button
                            onClick={async () => {
                              const reason = window.prompt("Rejection reason (optional):") || "";
                              try {
                                await apiFetch(`/api/v2/admin/expenses/${expId}/reject`, { method: "PATCH", body: { reason } });
                                toast("Expense rejected.");
                                const { data } = await apiFetch(`/api/v2/admin/service-requests/${viewModal.id}`);
                                setViewModal(data);
                              } catch (err) { toast(err.message, { duration: 4000 }); }
                            }}
                            style={{ border: "none", background: "#dc2626", color: "#fff", borderRadius: 6, padding: "4px 8px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  const statusOptions = ["all", "pending", "assigned", "accepted", "travelling", "arrived", "working", "work_uploaded", "completed"];
  const paymentOptions = ["all", "pending", "advance_paid", "requested", "verification_pending", "paid", "rejected"];
  const bookingStatusOptions = ["pending", "assigned", "accepted", "travelling", "arrived", "working", "work_uploaded", "completion_requested", "completed", "closed", "cancelled"];
  const priorityOptions = ["low", "medium", "high"];

  return (
    <div>
      <PageHeader
        title="Service Requests"
        subtitle={`${bookings.length} booking${bookings.length !== 1 ? "s" : ""} · auto-refreshes every 5s`}
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button
              onClick={() => setCreateJobModalOpen(true)}
              style={{ ...primaryButton, background: "#4f46e5", padding: "8px 16px", fontSize: 13 }}
            >
              + Create Work Order
            </button>
            {statusOptions.map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                style={{
                  padding: "6px 14px",
                  borderRadius: 99,
                  border: "1px solid",
                  borderColor: statusFilter === s ? "#6366f1" : "#e2e8f0",
                  background: statusFilter === s ? "#6366f1" : "#fff",
                  color: statusFilter === s ? "#fff" : "#64748b",
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: "pointer",
                  textTransform: "capitalize",
                }}
              >
                {s === "all" ? "All" : s.replace(/_/g, " ")}
              </button>
            ))}
            <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} style={INPUT_STYLE}>
              {paymentOptions.map(p => <option key={p} value={p}>{p === "all" ? "All Payments" : p.replace(/_/g, " ")}</option>)}
            </select>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} style={INPUT_STYLE}>
              <option value="all">All CCTV Categories</option>
              {cctvOptions.categories.map(c => <option key={c._id} value={c.slug}>{c.name}</option>)}
            </select>
            <select value={subcategoryFilter} onChange={(e) => setSubcategoryFilter(e.target.value)} style={INPUT_STYLE}>
              <option value="all">All Subcategories</option>
              {cctvOptions.subcategories.map(s => <option key={s._id} value={s.slug}>{s.name}</option>)}
            </select>
            <select value={cameraTypeFilter} onChange={(e) => setCameraTypeFilter(e.target.value)} style={INPUT_STYLE}>
              <option value="all">All Camera Types</option>
              {cctvOptions.cameraTypes.map(t => <option key={t._id} value={t.slug}>{t.name}</option>)}
            </select>
          </div>
        }
      />

      <Modal open={!!viewModal} onClose={closeRequestDetails} title={`Service Request · ${viewModal?.bookingNumber || viewModal?.bookingId || ""}`}>
        {detailLoading ? (
          <div style={{ color: "#64748b", padding: 24, textAlign: "center" }}>Loading full details...</div>
        ) : viewModal && editForm ? (
          <div>
            {(!viewModal.technicianId || viewModal.dispatchStatus === 'no_tech_found') && (
              <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, padding: "12px 16px", marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 800, color: "#991b1b", fontSize: 13 }}>⚠️ Action Required: Technician Not Assigned</div>
                  <div style={{ color: "#b91c1c", fontSize: 12, marginTop: 2 }}>This booking needs a technician assigned to begin execution.</div>
                </div>
                <button
                  onClick={() => { closeRequestDetails(); openAssign(viewModal); }}
                  style={{ padding: "6px 14px", borderRadius: 8, border: "none", background: "#dc2626", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                >
                  Assign Now
                </button>
              </div>
            )}

            <ExecutionTimeline booking={viewModal} statusHistory={viewModal.statusHistory} />

            {/* Admin Verification Card */}
            <div style={{ 
              background: viewModal.verificationStatus === 'verified' 
                ? '#f0fdf4' 
                : (viewModal.verificationStatus === 'rework_requested' ? '#fef2f2' : '#f8fafc'), 
              border: `1px solid ${viewModal.verificationStatus === 'verified' ? '#86efac' : (viewModal.verificationStatus === 'rework_requested' ? '#fecaca' : '#e2e8f0')}`, 
              borderRadius: 14, 
              padding: 18, 
              marginBottom: 16 
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: viewModal.verificationStatus === 'verified' ? '#166534' : (viewModal.verificationStatus === 'rework_requested' ? '#991b1b' : '#334155'), textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  Admin Quality & Work Verification
                </div>
                <span style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "4px 10px",
                  borderRadius: 99,
                  background: viewModal.verificationStatus === 'verified' ? '#dcfce7' : (viewModal.verificationStatus === 'rework_requested' ? '#fee2e2' : '#e2e8f0'),
                  color: viewModal.verificationStatus === 'verified' ? '#15803d' : (viewModal.verificationStatus === 'rework_requested' ? '#b91c1c' : '#475569'),
                  textTransform: "uppercase"
                }}>
                  {viewModal.verificationStatus === 'verified' ? '✓ Verified by Admin' : (viewModal.verificationStatus === 'rework_requested' ? '⚠️ Rework Requested' : '⏳ Pending Verification')}
                </span>
              </div>

              {viewModal.verificationNote && (
                <div style={{ fontSize: 13, color: viewModal.verificationStatus === 'rework_requested' ? '#991b1b' : '#1e293b', background: '#ffffff', padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 12 }}>
                  <b>Note:</b> {viewModal.verificationNote}
                  {viewModal.verifiedAt && <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Updated: {new Date(viewModal.verifiedAt).toLocaleString()}</div>}
                </div>
              )}

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <button
                  type="button"
                  disabled={verificationActionLoading || viewModal.verificationStatus === 'verified'}
                  onClick={() => handleVerifyJob('verified')}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 8,
                    border: "none",
                    background: viewModal.verificationStatus === 'verified' ? "#94a3b8" : "#16a34a",
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: viewModal.verificationStatus === 'verified' ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 6
                  }}
                >
                  {verificationActionLoading ? "Saving..." : "✓ Approve & Verify Work"}
                </button>
                <button
                  type="button"
                  disabled={verificationActionLoading}
                  onClick={() => setReworkModalOpen(true)}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 8,
                    border: "1px solid #dc2626",
                    background: "#ffffff",
                    color: "#dc2626",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer"
                  }}
                >
                  ⚠️ Request Rework / Query
                </button>
              </div>
            </div>

            {/* Instruction / Query Dispatch to Technician */}
            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 14, padding: 18, marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: "#334155", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>
                Technician Instructions & Dispatch Notes
              </div>
              {viewModal.dispatchNote ? (
                <div style={{ background: "#ffffff", padding: "10px 14px", borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 13, color: "#1e293b", marginBottom: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: 4 }}>Current Instruction:</div>
                  {viewModal.dispatchNote}
                </div>
              ) : (
                <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 10 }}>No instructions currently set for this technician.</div>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="text"
                  placeholder="Send live instruction or update dispatch note to technician..."
                  value={instructionText}
                  onChange={(e) => setInstructionText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSendInstruction(); }}
                  style={{ ...INPUT_STYLE, flex: 1 }}
                />
                <button
                  type="button"
                  disabled={instructionSending || !instructionText.trim()}
                  onClick={handleSendInstruction}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 8,
                    border: "none",
                    background: "#4f46e5",
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: instructionSending || !instructionText.trim() ? "not-allowed" : "pointer"
                  }}
                >
                  {instructionSending ? "Sending..." : "Send Note"}
                </button>
              </div>
            </div>

            <WorksheetProofSection 
              worksheet={viewModal.worksheet} 
              expenses={viewModal.expenses} 
              booking={viewModal}
              onPreviewImage={(url) => setPreviewImage(url)}
            />

            <InfoSection title="Customer Information">
              <DetailField label="Name" value={editForm.customerName} isEditing onChange={(v) => updateEditField("customerName", v)} />
              <DetailField label="Email" value={editForm.customerEmail} isEditing onChange={(v) => updateEditField("customerEmail", v)} />
              <DetailField label="Phone" value={editForm.customerPhone} isEditing onChange={(v) => updateEditField("customerPhone", v)} />
              <DetailField label="User ID" value={viewModal.userId ? String(viewModal.userId) : "—"} isEditing={false} />
            </InfoSection>

            <InfoSection title="Service Information">
              <DetailField label="Service Name" value={viewModal.serviceName} isEditing={false} />
              <DetailField label="Service Category" value={viewModal.serviceCategory || viewModal.cctvDetails?.category?.name} isEditing={false} />
              <DetailField 
                label="Subcategory" 
                value={
                  <span>
                    {viewModal.serviceSubcategory || viewModal.cctvDetails?.subcategory?.name}
                    {viewModal.cctvDetails?.cameraCount > 16 && (
                      <span style={{ marginLeft: 8, background: "#e0f2fe", color: "#0369a1", padding: "2px 6px", borderRadius: 4, fontSize: 10, fontWeight: 800 }}>ENTERPRISE</span>
                    )}
                  </span>
                } 
                isEditing={false} 
              />
              <DetailField label="Labour Charges" value={viewModal.labourCharges ? `₹${viewModal.labourCharges}` : "—"} isEditing={false} />
              <DetailField label="Total Amount" value={`₹${viewModal.totalAmount || viewModal.grandTotal || 0}`} isEditing={false} />
              <DetailField label="Status" value={editForm.status} type="select" options={bookingStatusOptions} isEditing onChange={(v) => updateEditField("status", v)} />
              <div>
                <label style={LABEL_STYLE}>Assigned Technician</label>
                <select
                  value={editForm.technicianId || ""}
                  onChange={(e) => updateEditField("technicianId", e.target.value)}
                  style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }}
                >
                  <option value="">Unassigned</option>
                  {technicians.map(t => (
                    <option key={t._id || t.id} value={t._id || t.id}>{t.name}{t.specialty ? ` · ${t.specialty}` : ""}</option>
                  ))}
                </select>
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={LABEL_STYLE}>Selected Materials</label>
                {(viewModal.selectedMaterials || viewModal.cctvDetails?.addons || []).length ? (
                  <div style={{ marginTop: 6, display: "grid", gap: 6 }}>
                    {(viewModal.selectedMaterials || viewModal.cctvDetails?.addons || []).map((m, idx) => (
                      <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "6px 10px", background: "#fff", borderRadius: 8, border: "1px solid #e2e8f0" }}>
                        <span>{m.name} {m.quantity || m.qty ? `× ${m.quantity || m.qty}` : ""}</span>
                        <span style={{ fontWeight: 700 }}>₹{m.total || m.price || 0}</span>
                      </div>
                    ))}
                  </div>
                ) : <div style={{ color: "#94a3b8", fontSize: 13, marginTop: 4 }}>No materials selected</div>}
              </div>

              {viewModal.cctvDetails && (
                <div style={{ gridColumn: "1 / -1", marginTop: 10, background: "#f8fafc", padding: 12, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                  <h4 style={{ margin: "0 0 8px 0", fontSize: 13, fontWeight: 700, color: "#0f172a" }}>CCTV Installation Specifications</h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
                    <DetailField label="Property Type" value={viewModal.cctvDetails.propertyType || "—"} isEditing={false} />
                    <DetailField label="Total Cameras" value={viewModal.cctvDetails.cameraCount || "—"} isEditing={false} />
                    <DetailField label="Recommended Recorder" value={viewModal.cctvDetails.recommendedDvrChannels || "—"} isEditing={false} />
                    <DetailField label="Selected Recorder" value={viewModal.cctvDetails.selectedDvrChannels || "—"} isEditing={false} />
                    <DetailField label="Cable Type" value={viewModal.cctvDetails.cableType || "—"} isEditing={false} />
                    <DetailField label="Cable Length" value={viewModal.cctvDetails.cableLength ? `${viewModal.cctvDetails.cableLength} meters` : "—"} isEditing={false} />
                    <DetailField label="HDD Capacity" value={viewModal.cctvDetails.hddCapacity ? `${viewModal.cctvDetails.hddCapacity} (₹${viewModal.cctvDetails.priceBreakdown?.hddTotal || 0})` : "—"} isEditing={false} />
                    <DetailField label="Rack Type" value={viewModal.cctvDetails.rackType ? `${viewModal.cctvDetails.rackType} (₹${viewModal.cctvDetails.priceBreakdown?.rackSelectedTotal || 0})` : "—"} isEditing={false} />
                    <DetailField label="Miscellaneous Charges" value={viewModal.cctvDetails.priceBreakdown?.miscCharges ? `₹${viewModal.cctvDetails.priceBreakdown.miscCharges}` : "₹0"} isEditing={false} />
                  </div>
                </div>
              )}
              {viewModal.description && (
                <div style={{ gridColumn: "1 / -1" }}>
                  <DetailField label="Description" value={viewModal.description} isEditing={false} />
                </div>
              )}
            </InfoSection>

            <InfoSection title="Address Information">
              <div style={{ gridColumn: "1 / -1" }}>
                <DetailField label="Full Address" value={editForm.address} isEditing onChange={(v) => updateEditField("address", v)} />
              </div>
              <DetailField label="City" value={editForm.city} isEditing onChange={(v) => updateEditField("city", v)} />
              <DetailField label="State" value={editForm.state} isEditing onChange={(v) => updateEditField("state", v)} />
              <DetailField label="Pincode" value={editForm.pincode} isEditing onChange={(v) => updateEditField("pincode", v)} />
              {customerCoords && (
                <div style={{ gridColumn: "1 / -1", marginTop: 10 }}>
                  <label style={LABEL_STYLE}>Service Route Map (OSM)</label>
                  <div style={{ height: "290px", marginTop: 6 }}>
                    <RouteMap 
                      customerCoords={customerCoords} 
                      techCoords={techCoords} 
                      bookingId={viewModal.id} 
                    />
                  </div>
                </div>
              )}
            </InfoSection>

            <InfoSection title="Schedule Information">
              <DetailField label="Preferred Date" value={editForm.date} type="date" isEditing onChange={(v) => updateEditField("date", v)} />
              <DetailField label="Preferred Time" value={editForm.timeSlot} isEditing onChange={(v) => updateEditField("timeSlot", v)} />
            </InfoSection>

            <InfoSection title="Payment Information">
              <DetailField label="Payment Status" value={editForm.paymentStatus} type="select" options={paymentOptions.filter(p => p !== "all")} isEditing onChange={(v) => updateEditField("paymentStatus", v)} />
              <DetailField label="Amount Paid" value={viewModal.amountPaid ? `₹${viewModal.amountPaid}` : "—"} isEditing={false} />
              <DetailField label="Razorpay Order ID" value={viewModal.razorpayOrderId || "—"} isEditing={false} />
              <DetailField label="Razorpay Payment ID" value={viewModal.razorpayPaymentId || "—"} isEditing={false} />
            </InfoSection>

            <InfoSection title="Booking Metadata">
              <DetailField label="Booking ID" value={viewModal.bookingId || viewModal.bookingNumber || "—"} isEditing={false} />
              <DetailField label="Status" value={viewModal.status?.replace(/_/g, " ")} isEditing={false} />
              <DetailField label="Created Date" value={formatDate(viewModal.createdAt)} isEditing={false} />
              <DetailField label="Last Updated" value={formatDate(viewModal.updatedAt)} isEditing={false} />
            </InfoSection>

            <InfoSection title="Internal Notes">
              <div style={{ gridColumn: "1 / -1" }}>
                <DetailField label="Notes" value={editForm.internalNotes} isEditing onChange={(v) => updateEditField("internalNotes", v)} />
              </div>
              <DetailField label="Priority" value={editForm.priority} type="select" options={priorityOptions} isEditing onChange={(v) => updateEditField("priority", v)} />
              <DetailField label="Tags" value={editForm.tags} isEditing onChange={(v) => updateEditField("tags", v)} />
            </InfoSection>

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8, paddingTop: 16, borderTop: "1px solid #f1f5f9" }}>
              <button onClick={closeRequestDetails} style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid #e2e8f0", background: "#f8fafc", color: "#64748b", fontWeight: 700, cursor: "pointer" }}>Close</button>
              <button disabled={saving} onClick={handleSaveChanges} style={{ ...primaryButton, opacity: saving ? 0.7 : 1 }}>
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Lightbox Modal for Photo Proof */}
      <Modal open={!!previewImage} onClose={() => setPreviewImage(null)} title="Photo Proof Preview">
        {previewImage && (
          <div style={{ textAlign: "center", padding: 12 }}>
            <img 
              src={previewImage} 
              alt="Proof Full Resolution" 
              style={{ maxWidth: "100%", maxHeight: "70vh", borderRadius: 10, objectFit: "contain", boxShadow: "0 10px 25px rgba(0,0,0,0.15)" }} 
            />
            <div style={{ marginTop: 14 }}>
              <a 
                href={previewImage} 
                target="_blank" 
                rel="noreferrer" 
                style={{ padding: "8px 16px", borderRadius: 8, background: "#4f46e5", color: "#fff", textDecoration: "none", fontSize: 12, fontWeight: 700 }}
              >
                Open Original in New Tab ↗
              </a>
            </div>
          </div>
        )}
      </Modal>

      {/* Rework / Query Modal */}
      <Modal open={reworkModalOpen} onClose={() => setReworkModalOpen(false)} title="Request Rework / Admin Query">
        <div style={{ padding: 12 }}>
          <p style={{ fontSize: 13, color: "#64748b", marginBottom: 12 }}>
            Specify the reason for requesting rework or what needs correction. The technician will be notified immediately via push notification and real-time socket.
          </p>
          <textarea
            rows={4}
            value={reworkNote}
            onChange={(e) => setReworkNote(e.target.value)}
            placeholder="e.g. Please re-take clear before/after photos of the DVR box connections and verify cable routing..."
            style={{ ...INPUT_STYLE, width: "100%", marginBottom: 16 }}
          />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button
              type="button"
              onClick={() => setReworkModalOpen(false)}
              style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600 }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={verificationActionLoading || !reworkNote.trim()}
              onClick={() => handleVerifyJob('rework_requested', reworkNote.trim())}
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                border: "none",
                background: "#dc2626",
                color: "#fff",
                cursor: verificationActionLoading || !reworkNote.trim() ? "not-allowed" : "pointer",
                fontSize: 13,
                fontWeight: 700
              }}
            >
              {verificationActionLoading ? "Submitting..." : "Send Rework Request"}
            </button>
          </div>
        </div>
      </Modal>

      {assignModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 16 }}>
          <div style={{ background: "#fff", borderRadius: 20, padding: 24, width: "100%", maxWidth: 540, maxHeight: "90vh", display: "flex", flexDirection: "column", boxShadow: "0 25px 50px rgba(0,0,0,0.25)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 800, color: "#0f172a" }}>Assign Technician</div>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                  Booking: <b>{assignModal.serviceName}</b> · {assignModal.customerName}
                </div>
              </div>
              <button onClick={() => setAssignModal(null)} style={{ border: "none", background: "#f1f5f9", width: 32, height: 32, borderRadius: "50%", cursor: "pointer", fontSize: 14, color: "#64748b", fontWeight: 700 }}>✕</button>
            </div>

            {/* Booking Summary Card */}
            <div style={{ background: "#f8fafc", borderRadius: 10, padding: 12, marginBottom: 14, fontSize: 12, border: "1px solid #e2e8f0" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span><b>Date:</b> {assignModal.date || "TBD"} {assignModal.timeSlot || ""}</span>
                <span><b>Location:</b> {assignModal.city || assignModal.pincode || "Bengaluru"}</span>
              </div>
              {assignModal.address && <div style={{ color: "#64748b", marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{assignModal.address}</div>}
            </div>

            {/* Search and Filters */}
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input
                type="text"
                placeholder="Search technician by name or skill..."
                value={techSearch}
                onChange={(e) => setTechSearch(e.target.value)}
                style={{ flex: 1, padding: "8px 12px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 12, outline: "none" }}
              />
              <select
                value={techFilter}
                onChange={(e) => setTechFilter(e.target.value)}
                style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 12, outline: "none", background: "#fff" }}
              >
                <option value="all">All Technicians</option>
                <option value="online">Online Only</option>
                <option value="available">No Active Jobs</option>
              </select>
            </div>

            {/* Technicians List */}
            <div style={{ flex: 1, overflowY: "auto", minHeight: 180, maxHeight: 280, display: "flex", flexDirection: "column", gap: 8, paddingRight: 4, marginBottom: 14 }}>
              {techLoading ? (
                <div style={{ textAlign: "center", padding: 32, color: "#64748b", fontSize: 13 }}>Finding eligible technicians...</div>
              ) : filteredTechs.length === 0 ? (
                <div style={{ textAlign: "center", padding: 32, color: "#94a3b8", fontSize: 13 }}>No technicians match criteria</div>
              ) : (
                filteredTechs.map((tech) => {
                  const tid = String(tech._id || tech.id);
                  const isSelected = selectedTechs.includes(tid);
                  const isLead = isSelected && (leadTechId === tid || (!leadTechId && selectedTechs[0] === tid));
                  const isOnline = tech.availabilityStatus === "ONLINE";
                  const isBusy = tech.availabilityStatus === "BUSY" || tech.activeJobsCount > 0;
                  return (
                    <div
                      key={tid}
                      onClick={() => toggleAssignTech(tid)}
                      style={{
                        padding: "10px 14px",
                        borderRadius: 12,
                        border: isSelected ? "2px solid #6366f1" : "1px solid #e2e8f0",
                        background: isSelected ? "#f5f3ff" : "#ffffff",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1 }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          style={{ width: 16, height: 16, accentColor: "#4f46e5", cursor: "pointer" }}
                        />
                        <div style={{
                          width: 36,
                          height: 36,
                          borderRadius: "50%",
                          background: isSelected ? "#6366f1" : "#f1f5f9",
                          color: isSelected ? "#fff" : "#475569",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 800,
                          fontSize: 13,
                        }}>
                          {tech.name?.charAt(0)?.toUpperCase() || "T"}
                        </div>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <span style={{ fontWeight: 700, fontSize: 13, color: "#0f172a" }}>{tech.name}</span>
                            <span style={{
                              padding: "2px 7px",
                              borderRadius: 99,
                              fontSize: 10,
                              fontWeight: 700,
                              background: isOnline ? "#dcfce7" : (isBusy ? "#fef3c7" : "#f1f5f9"),
                              color: isOnline ? "#15803d" : (isBusy ? "#b45309" : "#64748b"),
                            }}>
                              {tech.availabilityStatus || "OFFLINE"}
                            </span>
                            {isSelected && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setLeadTechId(tid); }}
                                style={{
                                  padding: "2px 7px",
                                  borderRadius: 99,
                                  fontSize: 10,
                                  fontWeight: 800,
                                  border: "none",
                                  cursor: "pointer",
                                  background: isLead ? "#4f46e5" : "#e2e8f0",
                                  color: isLead ? "#ffffff" : "#475569",
                                }}
                              >
                                {isLead ? "★ LEAD" : "Set Lead"}
                              </button>
                            )}
                            {tech.pincodeMatch && (
                              <span style={{ padding: "2px 6px", borderRadius: 4, fontSize: 9, fontWeight: 800, background: "#e0f2fe", color: "#0369a1" }}>PINCODE MATCH</span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                            {tech.specialty || "CCTV Specialist"} · ★ {tech.rating || 5} ({tech.completedJobs || 0} jobs)
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: "right", fontSize: 11 }}>
                        <div style={{ fontWeight: 700, color: tech.distanceKm ? "#4338ca" : "#94a3b8" }}>
                          {tech.distanceKm !== null ? `📍 ${tech.distanceKm} km` : "📍 Distance N/A"}
                        </div>
                        <div style={{ color: tech.activeJobsCount > 0 ? "#b45309" : "#166534", marginTop: 2 }}>
                          {tech.activeJobsCount > 0 ? `⚡ ${tech.activeJobsCount} active` : "✓ 0 active"}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Dispatch Instructions */}
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#475569", display: "block", marginBottom: 4 }}>
                DISPATCH INSTRUCTIONS (SENT TO TECHNICIAN APP VIA NOTIFICATION)
              </label>
              <textarea
                rows={2}
                value={dispatchNote}
                onChange={(e) => setDispatchNote(e.target.value)}
                placeholder="e.g., Customer requested arrival by 2 PM. Please bring 4MP dome cameras and test drill."
                style={{ width: "100%", padding: "8px 10px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 12, outline: "none", resize: "none" }}
              />
            </div>

            {assignError && <div style={{ color: "#dc2626", fontSize: 12, marginBottom: 10 }}>{assignError}</div>}

            {/* Footer Buttons */}
            <div style={{ display: "flex", gap: 10, justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#4f46e5" }}>
                {selectedTechs.length > 0 ? `${selectedTechs.length} technician${selectedTechs.length > 1 ? "s" : ""} selected` : "Select 1 to 10+ technicians"}
              </span>
              <div style={{ display: "flex", gap: 10 }}>
                <button onClick={() => setAssignModal(null)} style={{ padding: "8px 16px", borderRadius: 10, border: "1px solid #e2e8f0", background: "#f8fafc", color: "#64748b", fontWeight: 700, cursor: "pointer", fontSize: 12 }}>Cancel</button>
                <button disabled={assigning || !selectedTechs.length} onClick={handleAssign} style={{ padding: "8px 18px", borderRadius: 10, border: "none", background: "#4f46e5", color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 12, opacity: (assigning || !selectedTechs.length) ? 0.6 : 1 }}>
                  {assigning ? "Assigning..." : `Confirm & Dispatch (${selectedTechs.length})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <DataCard loading={loading} error={error} empty={!bookings.length} emptyText="No service requests found.">
        <TableWrapper
          headers={["Customer", "Service", "CCTV Details", "Date & Time", "Status", "Payment", "Method", "Dispatch", "Technician", "Assign", "Actions"]}
          rows={bookings.map(booking => {
            const isActive = selectedRequestId === booking.id;
            const dscColors = {
              pending_dispatch: { bg: "#fef3c7", color: "#92400e" },
              pending_admin_assignment: { bg: "#fee2e2", color: "#b91c1c" },
              dispatching: { bg: "#dbeafe", color: "#1e40af" },
              assigned: { bg: "#d1fae5", color: "#065f46" },
              no_tech_found: { bg: "#fee2e2", color: "#991b1b" },
            };
            const methodColors = {
              AUTO: { bg: "#ede9fe", color: "#5b21b6" },
              MANUAL: { bg: "#fce7f3", color: "#831843" },
              ACCEPTED: { bg: "#d1fae5", color: "#065f46" },
              FALLBACK: { bg: "#fff7ed", color: "#9a3412" },
            };
            const dsc = dscColors[booking.dispatchStatus] || { bg: "#f1f5f9", color: "#475569" };
            const amc = methodColors[booking.assignmentMethod] || { bg: "#f1f5f9", color: "#475569" };
            return (
              <tr
                key={booking.id}
                style={{
                  borderBottom: "1px solid #f8fafc",
                  cursor: "pointer",
                  background: isActive ? "#eef2ff" : "transparent",
                  transition: "background 0.15s ease",
                }}
                onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = "#f8fafc"; }}
                onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = "transparent"; }}
                onClick={(e) => {
                  const tag = e.target.tagName;
                  if (tag !== "BUTTON" && tag !== "SELECT" && tag !== "OPTION") openRequestDetails(booking);
                }}
              >
                <td style={TD_STYLE}>
                  <div style={{ fontWeight: 700, color: "#0f172a" }}>{booking.customerName}</div>
                  {booking.customerPhone && <div style={{ fontSize: 11, color: "#94a3b8" }}>{booking.customerPhone}</div>}
                  {booking.customerEmail && <div style={{ fontSize: 11, color: "#94a3b8" }}>{booking.customerEmail}</div>}
                </td>
                <td style={TD_STYLE}>
                  <div style={{ fontWeight: 600, color: "#0f172a", display: "flex", alignItems: "center", gap: 6 }}>
                    {booking.serviceName}
                    {(booking.cctvDetails?.cameraCount > 16) && (
                      <span style={{ background: "#f0f9ff", color: "#0369a1", border: "1px solid #bae6fd", padding: "2px 6px", borderRadius: 4, fontSize: 9, fontWeight: 800 }}>ENTERPRISE</span>
                    )}
                  </div>
                  {booking.serviceCategory && <div style={{ fontSize: 11, color: "#94a3b8" }}>{booking.serviceCategory}</div>}
                  {booking.address && <div style={{ fontSize: 11, color: "#94a3b8" }}>{booking.address}</div>}
                </td>
                <td style={TD_STYLE}>
                  {booking.cctvDetails?.cameraType?.name || booking.cctvDetails?.cameraTypes?.length || booking.cctvDetails?.cameraCount ? (
                    <div style={{ fontSize: 11, lineHeight: 1.6 }}>
                      <div><b>{booking.cctvDetails.subcategory?.name || booking.serviceSubcategory}</b></div>
                      <div>{booking.cctvDetails.cameraCount || 0} cams {(booking.cctvDetails?.cameraCount > 16) && <span style={{ color: "#0369a1", fontWeight: 700 }}>(Enterprise)</span>}</div>
                      <div>{booking.cctvDetails.installationRequired || booking.cctvDetails.installationArea ? "Labour included" : "Self-install"} · {booking.cctvDetails.cableLength || booking.cctvDetails.wireLength || 0}m · ₹{booking.grandTotal || booking.totalAmount}</div>
                    </div>
                  ) : <span style={{ color: "#94a3b8" }}>—</span>}
                </td>
                <td style={TD_STYLE}>
                  <div style={{ fontWeight: 600 }}>{booking.date || "TBD"}</div>
                  <div style={{ fontSize: 11, color: "#94a3b8" }}>{booking.timeSlot || ""}</div>
                </td>
                <td style={TD_STYLE}><StatusChip status={booking.status} /></td>
                <td style={TD_STYLE}><StatusChip status={booking.paymentStatus || "pending"} /></td>
                <td style={TD_STYLE}>
                  {booking.assignmentMethod ? (
                    <span style={{ ...amc, padding: "2px 8px", borderRadius: 99, fontSize: 10, fontWeight: 700 }}>{booking.assignmentMethod}</span>
                  ) : <span style={{ color: "#94a3b8" }}>—</span>}
                </td>
                <td style={TD_STYLE}>
                  {booking.dispatchStatus ? (
                    <span style={{ ...dsc, padding: "2px 8px", borderRadius: 99, fontSize: 10, fontWeight: 700, textTransform: "uppercase" }}>
                      {booking.dispatchStatus.replace(/_/g, " ")}
                    </span>
                  ) : <span style={{ color: "#94a3b8" }}>—</span>}
                </td>
                <td style={TD_STYLE}>
                  {booking.technicianName ? (
                    <div>
                      <span style={{ color: "#15803d", fontWeight: 700, fontSize: 12 }}>
                        ✓ {booking.technicianName}
                        {Array.isArray(booking.assignedTechnicians) && booking.assignedTechnicians.length > 1 && (
                          <span style={{ marginLeft: 5, background: "#eef2ff", color: "#4338ca", padding: "1px 6px", borderRadius: 99, fontSize: 10, fontWeight: 800 }}>
                            +{booking.assignedTechnicians.length - 1} team
                          </span>
                        )}
                      </span>
                      {booking.dispatchNote && (
                        <div style={{ fontSize: 10, color: "#92400e", background: "#fef3c7", padding: "1px 6px", borderRadius: 4, marginTop: 2, display: "inline-block" }}>
                          💬 Has Note
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <span style={{ color: booking.dispatchStatus === 'no_tech_found' ? "#dc2626" : "#94a3b8", fontWeight: booking.dispatchStatus === 'no_tech_found' ? 700 : 500, fontSize: 12 }}>
                        {booking.dispatchStatus === 'no_tech_found' ? "⚠️ Declined / None" : "Unassigned"}
                      </span>
                    </div>
                  )}
                </td>
                <td style={TD_STYLE}>
                  <button
                    onClick={(e) => { e.stopPropagation(); openAssign(booking); }}
                    style={{
                      padding: "6px 14px",
                      borderRadius: 10,
                      border: "none",
                      background: !booking.technicianName ? "#4f46e5" : (booking.dispatchStatus === 'no_tech_found' ? "#dc2626" : "#f1f5f9"),
                      color: !booking.technicianName || booking.dispatchStatus === 'no_tech_found' ? "#fff" : "#64748b",
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: "pointer",
                      boxShadow: !booking.technicianName ? "0 2px 4px rgba(79, 70, 229, 0.2)" : "none",
                    }}
                  >
                    {!booking.technicianName ? "Assign" : (booking.dispatchStatus === 'no_tech_found' ? "Reassign" : "Override")}
                  </button>
                </td>
                <td style={TD_STYLE}>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button title="Approve" onClick={(e) => { e.stopPropagation(); handleUpdateStatus(booking.id, "completed"); }} style={{ padding: "4px 8px", background: "#dcfce7", color: "#166534", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 11, fontWeight: 700 }}>✓</button>
                    <button title="Reject" onClick={(e) => { e.stopPropagation(); handleUpdateStatus(booking.id, "closed"); }} style={{ padding: "4px 8px", background: "#fee2e2", color: "#991b1b", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 11, fontWeight: 700 }}>✕</button>
                    <button title="Delete" onClick={(e) => { e.stopPropagation(); handleDelete(booking.id); }} style={{ padding: "4px 8px", background: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca", borderRadius: 6, cursor: "pointer", fontSize: 11, fontWeight: 700 }}>Del</button>
                  </div>
                </td>
              </tr>
            );
          })}
        />
      </DataCard>
      {createJobModalOpen && (
        <CreateWorkOrderModal
          onClose={() => setCreateJobModalOpen(false)}
          onCreated={() => {
            setCreateJobModalOpen(false);
            loadBookings();
          }}
        />
      )}
    </div>
  );
}

export function ServicesPage() {
  const [tab, setTab] = useState("subcategories");
  const [data, setData] = useState({ categories: [], subcategories: [], cameraTypes: [], addons: [], pricing: null });
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [categories, subcategories, cameraTypes, addons, products, pricing] = await Promise.all([
        fetch("/api/v2/admin/services/cctv/categories").then(r => r.json()),
        fetch("/api/v2/admin/services/cctv/subcategories").then(r => r.json()),
        fetch("/api/v2/admin/services/cctv/camera-types").then(r => r.json()),
        fetch("/api/v2/admin/materials").then(r => r.json()),
        fetch("/api/v2/admin/services/cctv/products").then(r => r.json()),
        fetch("/api/v2/admin/services/cctv/pricing-config").then(r => r.json()),
      ]);
      setData({
        categories: categories.data || [],
        subcategories: subcategories.data || [],
        cameraTypes: cameraTypes.data || [],
        addons: addons.data || [],
        products: products.data || [],
        pricing: pricing.data || null,
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function endpoint(kind, id = "") {
    if (kind === "addons") {
      return `/api/v2/admin/materials${id ? `/${id}` : ""}`;
    }
    const map = {
      categories: "categories",
      subcategories: "subcategories",
      cameraTypes: "camera-types",
      addons: "addons",
      products: "products",
      images: "subcategories",
      faqs: "subcategories",
    };
    const base = map[kind] || map.subcategories;
    return `/api/v2/admin/services/cctv/${base}${id ? `/${id}` : ""}`;
  }

  async function saveItem(kind) {
    try {
      setSaving(true);
      const body = { ...form };
      if (kind === "subcategories") {
        if (!body.categoryId) body.categoryId = data.categories[0]?._id;
        if (body.serviceTypesJson) {
          try { body.serviceTypes = JSON.parse(body.serviceTypesJson); } catch (e) { alert("Invalid Service Types JSON"); setSaving(false); return; }
        }
        if (body.formSchemaJson) {
          try { body.formSchema = JSON.parse(body.formSchemaJson); } catch (e) { alert("Invalid Form Schema JSON"); setSaving(false); return; }
        }
        if (body.pricingRulesJson) {
          try { body.pricingRules = JSON.parse(body.pricingRulesJson); } catch (e) { alert("Invalid Pricing Rules JSON"); setSaving(false); return; }
        }
      }
      if (kind === "images" && body.images) {
        const list = body.images.split(",").map(s => s.trim()).filter(Boolean);
        body.image = list[0] || "";
        body.gallery = list;
      }
      if (kind === "faqs" && body.faqsJson) {
        try { body.faqs = JSON.parse(body.faqsJson); } catch (e) { alert("Invalid FAQ JSON"); setSaving(false); return; }
      }
      const res = await fetch(endpoint(kind, body._id), {
        method: body._id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Save failed");
      setForm({});
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function savePricing() {
    try {
      setSaving(true);
      const res = await fetch("/api/v2/admin/services/cctv/pricing-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Failed to save pricing");
      setForm({});
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  const tabs = [
    ["subcategories", "Service Types"],
    ["addons", "Materials"],
    ["products", "Spare Parts"],
    ["pricing", "Pricing"],
    ["images", "Images"],
    ["faqs", "FAQs"],
    ["cameraTypes", "Camera Types"],
    ["categories", "Categories"],
  ];

  return (
    <div>
      <PageHeader title="Services Management" subtitle="CCTV Installation — Service Types, Materials, Spare Parts, Pricing, Images, and FAQs." />
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        {tabs.map(([id, label]) => <button key={id} onClick={() => { setTab(id); setForm(id === "pricing" ? (data.pricing || {}) : {}); }} style={pillButton(tab === id)}>{label}</button>)}
      </div>
      <DataCard loading={loading} empty={false}>
        {tab === "pricing" ? (
          <div>
            <SectionHeader title="Pricing Configuration" />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
              <AdminField label="Base Charge" value={form.baseCharge ?? data.pricing?.baseCharge ?? ""} onChange={v => setForm({ ...form, baseCharge: Number(v) })} />
              <AdminField label="Indoor Charge" value={form.indoorCharge ?? data.pricing?.indoorCharge ?? ""} onChange={v => setForm({ ...form, indoorCharge: Number(v) })} />
              <AdminField label="Outdoor Charge" value={form.outdoorCharge ?? data.pricing?.outdoorCharge ?? ""} onChange={v => setForm({ ...form, outdoorCharge: Number(v) })} />
              <AdminField label="Wire Price / Meter" value={form.wirePricePerMeter ?? data.pricing?.wirePricePerMeter ?? ""} onChange={v => setForm({ ...form, wirePricePerMeter: Number(v) })} />
              <AdminField label="Discount Value" value={form.discount?.value ?? data.pricing?.discount?.value ?? 0} onChange={v => setForm({ ...form, discount: { ...(form.discount || data.pricing?.discount || {}), value: Number(v), type: "flat" } })} />
              <AdminField label="Tax %" value={form.tax?.percentage ?? data.pricing?.tax?.percentage ?? 0} onChange={v => setForm({ ...form, tax: { ...(form.tax || data.pricing?.tax || {}), percentage: Number(v), status: "active" } })} />
            </div>
            <button onClick={savePricing} disabled={saving} style={{ ...primaryButton, marginTop: 16 }}>{saving ? "Saving..." : "Save Pricing"}</button>
          </div>
        ) : (
          <AdminCctvList
            tab={tab}
            items={data[tab] || []}
            categories={data.categories}
            subcategories={data.subcategories || []}
            form={form}
            setForm={setForm}
            onSave={() => saveItem(tab)}
            saving={saving}
            addons={data.addons || []}
            products={data.products || []}
          />
        )}
      </DataCard>
    </div>
  );
}

export function AddressesPage() {
  const { data: addresses, loading, error } = useApiData("/api/v2/admin/addresses");
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("all");
  const states = useMemo(() => [...new Set(addresses.map(a => a.state).filter(Boolean))], [addresses]);
  const filtered = useMemo(() => addresses.filter((item) => {
    const q = search.toLowerCase();
    const matchesSearch = [item.customerName, item.phone, item.address, item.city, item.state, item.pincode].some(v => String(v || "").toLowerCase().includes(q));
    const matchesState = stateFilter === "all" || item.state === stateFilter;
    return matchesSearch && matchesState;
  }), [addresses, search, stateFilter]);

  return (
    <div>
      <PageHeader title="Address Management" subtitle={`${filtered.length} customer addresses`} />
      <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search customer, phone, city, pincode" style={{ ...INPUT_STYLE, flex: 1 }} />
        <select value={stateFilter} onChange={e => setStateFilter(e.target.value)} style={INPUT_STYLE}>
          <option value="all">All States</option>
          {states.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <DataCard loading={loading} error={error} empty={!filtered.length} emptyText="No customer addresses found.">
        <TableWrapper headers={["Customer", "Phone", "Address", "City", "State", "Pincode"]} rows={filtered.map(item => (
          <tr key={item.id} style={{ borderBottom: "1px solid #f8fafc" }}>
            <td style={TD_STYLE}><b>{item.customerName}</b></td>
            <td style={TD_STYLE}>{item.phone || "—"}</td>
            <td style={TD_STYLE}>{item.address || "—"}</td>
            <td style={TD_STYLE}>{item.city || "—"}</td>
            <td style={TD_STYLE}>{item.state || "—"}</td>
            <td style={TD_STYLE}>{item.pincode || "—"}</td>
          </tr>
        ))} />
      </DataCard>
    </div>
  );
}

function AdminCctvList({ tab, items, categories, subcategories = [], form, setForm, onSave, saving, addons = [], products = [] }) {
  const [selectedSubcategoryIdFilter, setSelectedSubcategoryIdFilter] = useState("all");
  const isSub = tab === "subcategories";
  const isCamera = tab === "cameraTypes";
  const isAddon = tab === "addons";
  const isProduct = tab === "products";
  const isImages = tab === "images";
  const isFaqs = tab === "faqs";

  const filteredItems = useMemo(() => {
    if (!isAddon) return items;
    if (selectedSubcategoryIdFilter === "all") return items;
    return items.filter(item => {
      const subId = item.subcategoryId?._id || item.subcategoryId;
      return subId === selectedSubcategoryIdFilter;
    });
  }, [items, isAddon, selectedSubcategoryIdFilter]);

  return (
    <div>
      <SectionHeader title={tab === "subcategories" ? "CCTV Services" : tab === "cameraTypes" ? "Camera Types" : tab === "addons" ? "Add-ons" : "Categories"} />
      <div style={{ display: "grid", gridTemplateColumns: isSub ? "1fr 1fr 1fr" : "1fr 1fr 1fr", gap: 12, marginBottom: 16 }}>
        {isSub && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={LABEL_STYLE}>Category</label>
            <select value={form.categoryId || categories[0]?._id || ""} onChange={e => setForm({ ...form, categoryId: e.target.value })} style={INPUT_STYLE}>
              {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>
        )}
        {isImages && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={LABEL_STYLE}>Service Type</label>
            <select value={form._id || ""} onChange={e => {
              const id = e.target.value; const sel = subcategories.find(s => s._id === id) || null;
              setForm({ ...form, _id: id, images: sel ? (sel.image || (sel.gallery || []).join(",")) : form.images });
            }} style={INPUT_STYLE}>
              <option value="">Select a service type</option>
              {subcategories.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
            <label style={LABEL_STYLE}>Image URLs (comma separated)</label>
            <textarea value={form.images || ""} onChange={e => setForm({ ...form, images: e.target.value })} style={{ ...INPUT_STYLE, minHeight: 80 }} />
          </div>
        )}
        {isFaqs && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={LABEL_STYLE}>Service Type</label>
            <select value={form._id || ""} onChange={e => {
              const id = e.target.value; const sel = subcategories.find(s => s._id === id) || null;
              setForm({ ...form, _id: id, faqsJson: sel ? JSON.stringify(sel.faqs || [], null, 2) : form.faqsJson });
            }} style={INPUT_STYLE}>
              <option value="">Select a service type</option>
              {subcategories.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
            <label style={LABEL_STYLE}>FAQs (JSON array of question and answer objects)</label>
            <textarea value={form.faqsJson || JSON.stringify(form.faqs || [], null, 2)} onChange={e => setForm({ ...form, faqsJson: e.target.value })} style={{ ...INPUT_STYLE, minHeight: 120 }} />
          </div>
        )}
        {isAddon && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={LABEL_STYLE}>Subcategory *</label>
            <select
              value={form.subcategoryId || ""}
              onChange={e => setForm({ ...form, subcategoryId: e.target.value })}
              style={INPUT_STYLE}
              required
            >
              <option value="">-- Choose Subcategory --</option>
              {subcategories.map(s => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          </div>
        )}
        <AdminField label="Name" value={form.name || ""} onChange={v => setForm({ ...form, name: v })} />
        {(isCamera || isAddon || isProduct) && <AdminField label={isCamera ? "Installation Price" : "Price"} value={isCamera ? form.installationPrice || "" : form.price || ""} onChange={v => setForm({ ...form, [isCamera ? "installationPrice" : "price"]: Number(v) })} />}
        {isAddon && <AdminField label="Unit" value={form.unit || "each"} onChange={v => setForm({ ...form, unit: v })} />}
        {isAddon && <AdminField label="Image URL" value={form.image || ""} onChange={v => setForm({ ...form, image: v })} />}
        {isAddon && <div style={{ gridColumn: "1 / -1" }}>
          <label style={LABEL_STYLE}>Description</label>
          <textarea value={form.description || ""} onChange={e => setForm({ ...form, description: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", minHeight: 74, marginTop: 6 }} />
        </div>}
        {isProduct && <AdminField label="Type" value={form.type || "product"} onChange={v => setForm({ ...form, type: v })} />}
        <AdminField label="Status" value={form.status || "active"} onChange={v => setForm({ ...form, status: v })} />
         {isSub && <AdminField label="Pricing Starts From" value={form.pricingStartsFrom || ""} onChange={v => setForm({ ...form, pricingStartsFrom: Number(v) })} />}
        {isSub && (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, gridColumn: "1 / -1" }}>
              <label style={LABEL_STYLE}>Service Types (JSON Array)</label>
              <textarea 
                value={form.serviceTypesJson || (form.serviceTypes ? JSON.stringify(form.serviceTypes, null, 2) : "[]")} 
                onChange={e => setForm({ ...form, serviceTypesJson: e.target.value })} 
                style={{ ...INPUT_STYLE, minHeight: 100 }} 
                placeholder='[{"name": "New Network Setup", "price": 1499, "description": ""}]'
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, gridColumn: "1 / -1" }}>
              <label style={LABEL_STYLE}>Form Schema (JSON Object)</label>
              <textarea 
                value={form.formSchemaJson || (form.formSchema ? JSON.stringify(form.formSchema, null, 2) : "{}")} 
                onChange={e => setForm({ ...form, formSchemaJson: e.target.value })} 
                style={{ ...INPUT_STYLE, minHeight: 120 }}
                placeholder='{"step1": {...}, "step2": {...}}'
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, gridColumn: "1 / -1" }}>
              <label style={LABEL_STYLE}>Pricing Rules Override (JSON Object)</label>
              <textarea 
                value={form.pricingRulesJson || (form.pricingRules ? JSON.stringify(form.pricingRules, null, 2) : "{}")} 
                onChange={e => setForm({ ...form, pricingRulesJson: e.target.value })} 
                style={{ ...INPUT_STYLE, minHeight: 80 }}
                placeholder='{"baseCharge": 499, "taxPercentage": 18}'
              />
            </div>
          </>
        )}
        <div style={{ gridColumn: "1 / -1" }}>
          <label style={LABEL_STYLE}>Description / Overview</label>
          <textarea value={form.overview || form.description || ""} onChange={e => setForm({ ...form, [isSub ? "overview" : "description"]: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", minHeight: 74, marginTop: 6 }} />
        </div>
        {isSub && (
          <div style={{ marginTop: 12, gridColumn: "1 / -1" }}>
            <label style={LABEL_STYLE}>Supported Add-ons</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              {addons.map(a => (
                <label key={a._id} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <input type="checkbox" checked={(form.supportedAddons || []).includes(a._id)} onChange={(e) => {
                    const list = new Set(form.supportedAddons || []);
                    if (e.target.checked) list.add(a._id); else list.delete(a._id);
                    setForm({ ...form, supportedAddons: Array.from(list) });
                  }} /> {a.name}
                </label>
              ))}
            </div>
            <label style={{ ...LABEL_STYLE, marginTop: 10 }}>Supported Products / Spare Parts</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              {products.map(p => (
                <label key={p._id} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <input type="checkbox" checked={(form.supportedProducts || []).includes(p._id)} onChange={(e) => {
                    const list = new Set(form.supportedProducts || []);
                    if (e.target.checked) list.add(p._id); else list.delete(p._id);
                    setForm({ ...form, supportedProducts: Array.from(list) });
                  }} /> {p.name}
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
      <button onClick={onSave} disabled={saving || (!(form.name || form._id))} style={primaryButton}>{saving ? "Saving..." : form._id ? "Update" : "Create"}</button>
      {form._id && <button onClick={() => setForm({})} style={{ ...rejectButton, marginLeft: 8 }}>Cancel</button>}
      <div style={{ marginTop: 18 }}>
        {isAddon && (
          <div style={{ marginBottom: 12, display: "flex", gap: 8, alignItems: "center" }}>
            <label style={LABEL_STYLE}>Filter by Subcategory:</label>
            <select
              value={selectedSubcategoryIdFilter}
              onChange={e => setSelectedSubcategoryIdFilter(e.target.value)}
              style={INPUT_STYLE}
            >
              <option value="all">All Subcategories</option>
              {subcategories.map(s => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          </div>
        )}
        <TableWrapper headers={["Name", "Price", ...(isAddon ? ["Subcategory", "Unit"] : []), "Status", "Actions"]} rows={filteredItems.map(item => {
          const parentSub = subcategories.find(s => s._id === (item.subcategoryId?._id || item.subcategoryId));
          const parentSubName = parentSub ? parentSub.name : "—";
          return (
            <tr key={item._id} style={{ borderBottom: "1px solid #f8fafc" }}>
              <td style={TD_STYLE}><b>{item.name}</b><div style={{ color: "#94a3b8", fontSize: 11 }}>{item.slug}</div></td>
              <td style={TD_STYLE}>{item.installationPrice ?? item.price ?? item.pricingStartsFrom ?? "—"}</td>
              {isAddon && <td style={TD_STYLE}>{parentSubName}</td>}
              {isAddon && <td style={TD_STYLE}>{item.unit || "each"}</td>}
              <td style={TD_STYLE}><StatusBadge status={item.status} /></td>
              <td style={TD_STYLE}><button onClick={() => setForm(item)} style={approveButton}>Edit</button></td>
            </tr>
          );
        })} />
      </div>
    </div>
  );
}

function AdminField({ label, value, onChange }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={LABEL_STYLE}>{label}</label>
      <input value={value} onChange={e => onChange(e.target.value)} style={INPUT_STYLE} />
    </div>
  );
}
export function PaymentsPage() {
  const { data: requests, loading, error, refresh } = useApiData("/api/v2/payment/requests");
  const { data: verifications, loading: vLoading, refresh: vRefresh } = useApiData("/api/v2/admin/payment-requests");
  const [busyId, setBusyId] = useState("");

  // Auto-refresh every 10 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      refresh();
      vRefresh();
    }, 10000);
    return () => clearInterval(timer);
  }, [refresh, vRefresh]);

  async function approveRequest(jobId) {
    try {
      setBusyId(jobId);
      const res = await fetch("/api/v2/payment/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      if (!res.ok) throw new Error("Failed to approve request");
      await refresh();
      alert("Payment request approved! User can now pay via Razorpay/QR.");
    } catch (e) {
      alert(e.message);
    } finally {
      setBusyId("");
    }
  }

  async function verifyPayment(jobId, action) {
    try {
      setBusyId(jobId);
      const res = await fetch(`/api/v2/admin/payment-requests/${jobId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error("Failed to verify payment");
      await vRefresh();
    } catch (e) {
      alert(e.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <div>
      <PageHeader title="Payments & Collections" subtitle="Manage technician requests and user payments" />
      
      <Card style={{ padding: 24, marginBottom: 24 }}>
        <SectionHeader title="Technician Payment Requests" />
        <p style={{ fontSize: 13, color: "#64748b", marginBottom: 20 }}>Awaiting your approval to generate payment links for users.</p>
        <DataCard loading={loading} error={error} empty={!requests.length} emptyText="No new payment requests from technicians.">
          <TableWrapper
            headers={["Technician", "Customer", "Amount", "Description", "Action"]}
            rows={requests.map((req) => (
              <tr key={req.id} style={{ borderBottom: "1px solid #f8fafc" }}>
                <td style={TD_STYLE}><strong>{req.assignedTechnician?.name || "N/A"}</strong></td>
                <td style={TD_STYLE}>{req.customerName}</td>
                <td style={TD_STYLE}><div style={{ fontWeight: 800, color: "#1e293b" }}>₹{req.amount}</div></td>
                <td style={TD_STYLE}><div style={{ fontSize: 12, color: "#64748b" }}>{req.paymentDescription || "Work completed"}</div></td>
                <td style={TD_STYLE}>
                  <button 
                    disabled={busyId === req.id} 
                    onClick={() => approveRequest(req.id)} 
                    style={{ ...approveButton, background: "#10b981" }}
                  >
                    {busyId === req.id ? "..." : "Approve & Link"}
                  </button>
                </td>
              </tr>
            ))}
          />
        </DataCard>
      </Card>

      <Card style={{ padding: 24 }}>
        <SectionHeader title="Manual Payment Verifications" />
        <p style={{ fontSize: 13, color: "#64748b", marginBottom: 20 }}>Payments that need manual confirmation (Offline/Bank Transfer).</p>
        <DataCard loading={vLoading} empty={!verifications.length} emptyText="No manual verifications pending.">
          <TableWrapper
            headers={["Customer", "Technician", "Amount", "Status", "Actions"]}
            rows={verifications.map((v) => (
              <tr key={v.id} style={{ borderBottom: "1px solid #f8fafc" }}>
                <td style={TD_STYLE}><strong>{v.customerName}</strong></td>
                <td style={TD_STYLE}>{v.technicianName}</td>
                <td style={TD_STYLE}>₹{v.amount}</td>
                <td style={TD_STYLE}><StatusBadge status={v.paymentStatus} /></td>
                <td style={TD_STYLE}>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button disabled={busyId === v.id} onClick={() => verifyPayment(v.id, "approve")} style={approveButton}>Confirm</button>
                    <button disabled={busyId === v.id} onClick={() => verifyPayment(v.id, "reject")} style={rejectButton}>Reject</button>
                  </div>
                </td>
              </tr>
            ))}
          />
        </DataCard>
      </Card>
    </div>
  );
}
export function NotificationsPage() {
  const { data: notifications, loading, error, refresh } = useApiData("/api/v2/notifications");

  async function markRead(id) {
    try {
      await fetch(`/api/v2/notifications/${id}/read`, { method: "PATCH" });
      refresh();
    } catch (e) { console.error(e); }
  }

  return (
    <div>
      <PageHeader 
        title="Notifications" 
        subtitle="Stay updated with system activities and technician alerts" 
        actions={<ActionBtn label="Mark All as Read" onClick={() => alert("Marked all as read")} />}
      />
      <DataCard loading={loading} error={error} empty={!notifications.length} emptyText="All caught up! No new notifications.">
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {notifications.map((n) => (
            <Card key={n._id || n.id} style={{ padding: "16px 20px", display: "flex", alignItems: "center", gap: 16, opacity: n.isRead ? 0.6 : 1, borderLeft: n.isRead ? "none" : "4px solid #6366f1" }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: n.type === 'alert' ? '#fee2e2' : '#eef2ff', display: 'grid', placeItems: 'center', fontSize: 20 }}>
                {n.type === 'alert' ? '⚠️' : '🔔'}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", marginBottom: 2 }}>{n.title}</div>
                <div style={{ fontSize: 13, color: "#475569" }}>{n.description || n.message}</div>
                <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 4 }}>{formatDate(n.createdAt)} • {n.type}</div>
              </div>
              {!n.isRead && (
                <button onClick={() => markRead(n._id || n.id)} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #e2e8f0", background: "#fff", color: "#64748b", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                  Mark as Read
                </button>
              )}
            </Card>
          ))}
        </div>
      </DataCard>
    </div>
  );
}

export function ReportsPage() {
  const { data: jobs, loading: loadingJobs } = useApiData("/api/v2/admin/jobs");
  const { data: dashboard, loading: loadingDash } = useApiData("/api/v2/admin/dashboard");
  const { data: users, loading: loadingUsers } = useApiData("/api/v2/admin/users");
  const [period, setPeriod] = useState("year");
  
  const stats = useMemo(() => {
    const summary = dashboard?.summary || {};
    return [
      { label: "Total Projects", value: summary.totalJobs || 0, trend: "+0%", up: true, color: "#6366f1" },
      { label: "Completed Projects", value: summary.completedJobs || 0, trend: "+0%", up: true, color: "#10b981" },
      { label: "Approval Queue", value: summary.approvalQueue || 0, trend: "0", up: false, color: "#f59e0b" },
      { label: "Active Staff", value: summary.activeTechnicians || 0, trend: "+0", up: true, color: "#06b6d4" },
    ];
  }, [dashboard]);

  const chartData = useMemo(() => {
    if (!jobs || !jobs.length) return [];
    
    // Group by month
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const grouped = months.map(m => ({ month: m, revenue: 0, requests: 0 }));
    
    jobs.forEach(j => {
      const date = new Date(j.createdAt);
      const m = date.getMonth();
      grouped[m].requests += 1;
      if (j.status === 'completed' || j.status === 'payment_done') {
        grouped[m].revenue += (Number(j.price) || 0);
      }
    });
    
    // Only return up to current month or just all
    return grouped;
  }, [jobs]);

  const serviceData = useMemo(() => {
    if (!jobs || !jobs.length) return [];
    const counts = {};
    jobs.forEach(j => {
      const type = j.serviceType || j.title || 'Other';
      counts[type] = (counts[type] || 0) + 1;
    });
    const total = jobs.length;
    return Object.entries(counts).map(([name, count], i) => ({
      name,
      value: Math.round((count / total) * 100),
      color: ["#6366f1", "#06b6d4", "#f59e0b", "#10b981", "#f43f5e"][i % 5]
    }));
  }, [jobs]);

  const techPerf = useMemo(() => {
    if (!jobs || !users) return [];
    const techs = users.filter(u => u.role === 'technician');
    return techs.map(t => {
      const completed = jobs.filter(j => (j.assignedTechnician?._id === t._id || j.assignedTechnician === t._id) && (j.status === 'completed' || j.status === 'payment_done')).length;
      return {
        name: t.name,
        completed,
        rating: 4.5, // Mock for now as review aggregation is complex
      };
    }).sort((a, b) => b.completed - a.completed);
  }, [jobs, users]);

  if (loadingJobs || loadingDash || loadingUsers) {
    return <DataCard loading={true} />;
  }

  return (
    <div className="reports-container">
      <PageHeader 
        title="Reports & Analytics" 
        subtitle="Real-time business performance metrics from your database" 
        actions={
          <div style={{ display: "flex", gap: 10 }}>
            <ActionBtn label="Export PDF" onClick={() => alert("Generating PDF report...")} />
          </div>
        }
      />

      {/* KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 20 }}>
        {stats.map((s, i) => (
          <Card key={i} style={{ padding: 20, borderLeft: `4px solid ${s.color}` }}>
            <div style={{ fontSize: 13, color: "#64748b", fontWeight: 600, marginBottom: 8 }}>{s.label}</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#0f172a", marginBottom: 4 }}>{s.value}</div>
            <div style={{ fontSize: 11, color: "#94a3b8" }}>Real-time data from server</div>
          </Card>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 16 }}>
        <Card style={{ padding: 24 }}>
          <SectionHeader title="Revenue & Project Growth" />
          <div style={{ height: 350, width: "100%", marginTop: 20 }}>
            <ResponsiveContainer>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#94a3b8" }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#94a3b8" }} tickFormatter={(v) => `₹${v/1000}k`} />
                <Tooltip 
                  contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1)" }}
                  formatter={(value, name) => [name === "revenue" ? `₹${value.toLocaleString()}` : value, name === "revenue" ? "Revenue" : "Requests"]}
                />
                <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorRev)" />
                <Area type="monotone" dataKey="requests" stroke="#06b6d4" strokeWidth={2} fill="transparent" strokeDasharray="5 5" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card style={{ padding: 24 }}>
          <SectionHeader title="Service Share" />
          <div style={{ height: 300, width: "100%", marginTop: 10 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={serviceData}
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {serviceData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
            {serviceData.map((s, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: s.color }} />
                  <span style={{ fontSize: 12, color: "#475569" }}>{s.name}</span>
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>{s.value}%</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Card style={{ padding: 24 }}>
          <SectionHeader title="Technician Efficiency" />
          <div style={{ height: 300, width: "100%", marginTop: 20 }}>
            <ResponsiveContainer>
              <BarChart data={techPerf} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#475569" }} width={80} />
                <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1)" }} />
                <Bar dataKey="completed" fill="#10b981" radius={[0, 4, 4, 0]} barSize={20} name="Projects Completed" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card style={{ padding: 24 }}>
          <SectionHeader title="Top Performers" />
          <div style={{ marginTop: 10 }}>
            <TableWrapper 
              headers={["Technician", "Completed", "Status"]}
              rows={techPerf.slice(0, 5).map((t, i) => (
                <tr key={i} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={TD_STYLE}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <Avatar initials={t.name.split(' ').map(n => n[0]).join('')} size={28} />
                      <span style={{ fontWeight: 600 }}>{t.name}</span>
                    </div>
                  </td>
                  <td style={TD_STYLE}>{t.completed}</td>
                  <td style={TD_STYLE}><StatusBadge status={t.completed > 5 ? "High Performance" : "Active"} /></td>
                </tr>
              ))}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}


export function SettingsPage() {
  const toast = useToast();
  const [travelRatePerKm, setTravelRatePerKm] = useState("5");
  const [aiProvider, setAiProvider] = useState("gemini");
  const [aiApiKey, setAiApiKey] = useState("");
  const [hasAiApiKey, setHasAiApiKey] = useState(false);
  const [aiApiKeyMasked, setAiApiKeyMasked] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingAi, setSavingAi] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/api/v2/admin/settings");
        if (res?.data?.travelRatePerKm !== undefined) {
          setTravelRatePerKm(String(res.data.travelRatePerKm));
        }
        if (res?.data?.aiProvider) {
          setAiProvider(res.data.aiProvider);
        }
        setHasAiApiKey(Boolean(res?.data?.hasAiApiKey));
        setAiApiKeyMasked(res?.data?.aiApiKeyMasked || "");
      } catch (err) {
        toast(err.message || "Failed to load settings", { duration: 4000 });
      } finally {
        setLoading(false);
      }
    })();
  }, [toast]);

  async function handleSave(e) {
    e.preventDefault();
    const rate = Number(travelRatePerKm);
    if (Number.isNaN(rate) || rate < 0 || rate > 500) {
      toast("Please enter a valid rate between ₹0 and ₹500 per km", { duration: 4000 });
      return;
    }
    try {
      setSaving(true);
      const res = await apiFetch("/api/v2/admin/settings", {
        method: "PUT",
        body: { travelRatePerKm: rate },
      });
      toast(res?.message || "Settings saved!");
    } catch (err) {
      toast(err.message || "Failed to save settings", { duration: 4000 });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAi(e) {
    e.preventDefault();
    try {
      setSavingAi(true);
      setAiTestResult(null);
      const body = { aiProvider };
      if (aiApiKey.trim()) {
        body.aiApiKey = aiApiKey.trim();
      }
      const res = await apiFetch("/api/v2/admin/settings", {
        method: "PUT",
        body,
      });
      setHasAiApiKey(Boolean(res?.data?.hasAiApiKey));
      setAiApiKeyMasked(res?.data?.aiApiKeyMasked || "");
      setAiApiKey("");
      toast(res?.message || "AI settings saved!");
    } catch (err) {
      toast(err.message || "Failed to save AI settings", { duration: 4000 });
    } finally {
      setSavingAi(false);
    }
  }

  async function handleTestAi() {
    try {
      setTestingAi(true);
      setAiTestResult(null);
      const res = await apiFetch("/api/v2/admin/settings/test-ai", {
        method: "POST",
        body: {
          aiProvider,
          ...(aiApiKey.trim() ? { aiApiKey: aiApiKey.trim() } : {}),
        },
      });
      setAiTestResult({ ok: true, message: res?.message || "Connected" });
      toast(res?.message || "AI connection verified!");
    } catch (err) {
      const msg = err?.message || "AI connection test failed";
      setAiTestResult({ ok: false, message: msg });
      toast(msg, { duration: 5000 });
    } finally {
      setTestingAi(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 720 }}>
      <PageHeader title="System Settings" subtitle="Configure global rates, AI model providers, and operational parameters" />
      <Card style={{ padding: 24 }}>
        {loading ? (
          <div style={{ color: "#64748b" }}>Loading settings...</div>
        ) : (
          <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <label style={LABEL_STYLE}>Per-KM Travel Allowance Rate (₹/km)</label>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 2, marginBottom: 8 }}>
                Used to auto-calculate technician travel allowance from odometer Start KM and End KM.
              </div>
              <input
                type="number"
                step="0.5"
                min="0"
                max="500"
                value={travelRatePerKm}
                onChange={(e) => setTravelRatePerKm(e.target.value)}
                style={{ ...INPUT_STYLE, maxWidth: 220 }}
                required
              />
            </div>
            <div>
              <button type="submit" disabled={saving} style={{ ...primaryButton, opacity: saving ? 0.7 : 1 }}>
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>
        )}
      </Card>

      <Card style={{ padding: 24 }}>
        <div style={{ marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>
            AI Service Advisor Configuration
          </h3>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#64748b" }}>
            Configure the Generative AI LLM provider &amp; API key powering the customer AI Quotation &amp; Advisor on techbes.co.in.
          </p>
        </div>

        {loading ? (
          <div style={{ color: "#64748b" }}>Loading AI configuration...</div>
        ) : (
          <form onSubmit={handleSaveAi} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <label style={LABEL_STYLE}>AI Provider</label>
              <select
                value={aiProvider}
                onChange={(e) => setAiProvider(e.target.value)}
                style={{ ...INPUT_STYLE, maxWidth: 380, marginTop: 6 }}
              >
                <option value="gemini">Google Gemini (gemini-3.5-flash-lite)</option>
                <option value="groq">Groq (Llama 3.3 70B - Free Fast Tier)</option>
                <option value="openrouter">OpenRouter (google/gemini-2.5-flash)</option>
                <option value="openai">OpenAI (gpt-4o-mini)</option>
              </select>
            </div>

            <div>
              <label style={LABEL_STYLE}>
                API Key {hasAiApiKey && <span style={{ color: "#16a34a", fontWeight: 600 }}>({aiApiKeyMasked} saved)</span>}
              </label>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 2, marginBottom: 6 }}>
                Stored securely in SystemSettings and never exposed publicly. Leave blank to keep existing saved key.
              </div>
              <input
                type="password"
                value={aiApiKey}
                onChange={(e) => setAiApiKey(e.target.value)}
                placeholder={hasAiApiKey ? "•••••••• (enter new key to replace)" : "Paste provider API key..."}
                style={{ ...INPUT_STYLE, maxWidth: 440 }}
                autoComplete="new-password"
              />
            </div>

            {aiTestResult && (
              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  background: aiTestResult.ok ? "#dcfce7" : "#fee2e2",
                  color: aiTestResult.ok ? "#166534" : "#991b1b",
                  border: `1px solid ${aiTestResult.ok ? "#86efac" : "#fca5a5"}`,
                }}
              >
                {aiTestResult.ok ? `✓ ${aiTestResult.message}` : `✕ ${aiTestResult.message}`}
              </div>
            )}

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button type="submit" disabled={savingAi} style={{ ...primaryButton, opacity: savingAi ? 0.7 : 1 }}>
                {savingAi ? "Saving..." : "Save AI Settings"}
              </button>
              <button
                type="button"
                disabled={testingAi}
                onClick={handleTestAi}
                style={{
                  padding: "10px 16px",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  color: "#0f172a",
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: testingAi ? "not-allowed" : "pointer",
                  opacity: testingAi ? 0.7 : 1,
                }}
              >
                {testingAi ? "Testing Connection..." : "Test AI Connection"}
              </button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}

function PlaceholderPage({ title }) {
  return (
    <div>
      <PageHeader title={title} subtitle="Module features are integrated in the unified workflow." />
      <Card style={{ padding: 24, color: "#64748b" }}>Data integration complete for core modules.</Card>
    </div>
  );
}

function DataCard({ loading, error, empty, emptyText, children }) {
  return (
    <Card style={{ padding: 20 }}>
      {loading ? <div style={{ color: "#64748b" }}>Loading data...</div> : null}
      {!loading && error ? <div style={{ color: "#b91c1c" }}>{error}</div> : null}
      {!loading && !error && empty ? <div style={{ color: "#64748b" }}>{emptyText}</div> : null}
      {!loading && !error && !empty ? children : null}
    </Card>
  );
}

function Field({ label, value, onChange, type = "text" }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={LABEL_STYLE}>{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} style={INPUT_STYLE} />
    </div>
  );
}

function DetailField({ label, value, type = "text", options = [], isEditing, onChange }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={LABEL_STYLE}>{label}</label>
      {isEditing ? (
        type === "select" ? (
          <select 
            value={value || ''} 
            onChange={(e) => onChange(e.target.value)} 
            style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }}
          >
            <option value="">-- Select --</option>
            {options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        ) : (
          <input 
            type={type} 
            value={value || ''} 
            onChange={(e) => onChange(e.target.value)} 
            style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} 
          />
        )
      ) : (
        <div style={{ color: "#0f172a", fontSize: 14, fontWeight: 600, marginTop: 4 }}>{value || "—"}</div>
      )}
    </div>
  );
}

function formatDate(v) {
  if (!v) return "—";
  return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

const LABEL_STYLE = { fontSize: 12, fontWeight: 700, color: "#475569" };
const INPUT_STYLE = { padding: "10px 12px", borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 13 };
const TD_STYLE = { padding: "12px 14px", fontSize: 12.5, color: "#475569" };
const primaryButton = { border: "none", borderRadius: 12, background: "#4f46e5", color: "#fff", fontWeight: 700, padding: "10px 16px", cursor: "pointer" };
const approveButton = { border: "none", borderRadius: 10, background: "#dcfce7", color: "#15803d", fontWeight: 700, padding: "8px 12px", cursor: "pointer" };
const rejectButton = { border: "none", borderRadius: 10, background: "#fee2e2", color: "#b91c1c", fontWeight: 700, padding: "8px 12px", cursor: "pointer" };
const pillButton = (active) => ({ padding: "6px 14px", borderRadius: 99, background: active ? "#6366f1" : "#fff", color: active ? "#fff" : "#64748b", fontWeight: 700, cursor: "pointer" });

// ─── Category Management Page ─────────────────────────────────────────────────

const EMPTY_CAT = { name: "", slug: "", description: "", icon: "Wrench", color: "#3B82F6", gradient: "", isActive: true, sortOrder: 0 };
const EMPTY_SUB = { name: "", slug: "", description: "", icon: "", isActive: true, sortOrder: 0, categoryId: "" };

function autoSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function CategoryManagementPage() {
  const [view, setView] = React.useState("categories"); // categories | subcategories
  const [categories, setCategories] = React.useState([]);
  const [subcategories, setSubcategories] = React.useState([]);
  const [selectedCatId, setSelectedCatId] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");

  // Category form
  const [showCatForm, setShowCatForm] = React.useState(false);
  const [editingCat, setEditingCat] = React.useState(null);
  const [catForm, setCatForm] = React.useState({ ...EMPTY_CAT });

  // Subcategory form
  const [showSubForm, setShowSubForm] = React.useState(false);
  const [editingSub, setEditingSub] = React.useState(null);
  const [subForm, setSubForm] = React.useState({ ...EMPTY_SUB });

  const loadCategories = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v2/admin/catalog/categories", { credentials: "include" });
      const data = await res.json();
      setCategories(data.data || []);
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, []);

  const loadSubcategories = React.useCallback(async (catId) => {
    setLoading(true);
    try {
      const url = catId ? `/api/v2/admin/catalog/subcategories?categoryId=${catId}` : "/api/v2/admin/catalog/subcategories";
      const res = await fetch(url, { credentials: "include" });
      const data = await res.json();
      setSubcategories(data.data || []);
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, []);

  React.useEffect(() => { loadCategories(); }, []);
  React.useEffect(() => { if (view === "subcategories") loadSubcategories(selectedCatId); }, [view, selectedCatId]);

  // Save category
  async function saveCat(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const url = editingCat ? `/api/v2/admin/catalog/categories/${editingCat._id}` : "/api/v2/admin/catalog/categories";
      const method = editingCat ? "PUT" : "POST";
      const res = await fetch(url, { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(catForm) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setShowCatForm(false);
      setEditingCat(null);
      setCatForm({ ...EMPTY_CAT });
      await loadCategories();
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  }

  async function deleteCat(id) {
    if (!confirm("Delete this category and ALL its subcategories?")) return;
    await fetch(`/api/v2/admin/catalog/categories/${id}`, { method: "DELETE", credentials: "include" });
    await loadCategories();
  }

  // Save subcategory
  async function saveSub(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = { ...subForm, categoryId: selectedCatId || subForm.categoryId };
      const url = editingSub ? `/api/v2/admin/catalog/subcategories/${editingSub._id}` : "/api/v2/admin/catalog/subcategories";
      const method = editingSub ? "PUT" : "POST";
      const res = await fetch(url, { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setShowSubForm(false);
      setEditingSub(null);
      setSubForm({ ...EMPTY_SUB });
      await loadSubcategories(selectedCatId);
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  }

  async function deleteSub(id) {
    if (!confirm("Delete this subcategory?")) return;
    await fetch(`/api/v2/admin/catalog/subcategories/${id}`, { method: "DELETE", credentials: "include" });
    await loadSubcategories(selectedCatId);
  }

  const S = { card: { background: "#fff", borderRadius: 16, padding: 24, boxShadow: "0 1px 4px rgba(0,0,0,0.06)", marginBottom: 16 } };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a" }}>Catalog Management</h1>
          <p style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>Manage service categories, subcategories, packages and booking questions.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setView("categories")} style={pillButton(view === "categories")}>Categories</button>
          <button onClick={() => setView("subcategories")} style={pillButton(view === "subcategories")}>Subcategories</button>
        </div>
      </div>

      {error && <div style={{ background: "#fee2e2", color: "#b91c1c", borderRadius: 12, padding: "10px 16px", marginBottom: 16, fontSize: 13, fontWeight: 600 }}>{error}</div>}

      {/* ── Categories View ── */}
      {view === "categories" && (
        <div style={S.card}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: "#1e293b" }}>Service Categories</h2>
            <button style={primaryButton} onClick={() => { setEditingCat(null); setCatForm({ ...EMPTY_CAT }); setShowCatForm(true); }}>+ Add Category</button>
          </div>

          {showCatForm && (
            <form onSubmit={saveCat} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: 20, marginBottom: 20 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={LABEL_STYLE}>Name *</label>
                  <input style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} value={catForm.name} onChange={e => setCatForm(f => ({ ...f, name: e.target.value, slug: autoSlug(e.target.value) }))} required />
                </div>
                <div>
                  <label style={LABEL_STYLE}>Slug *</label>
                  <input style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} value={catForm.slug} onChange={e => setCatForm(f => ({ ...f, slug: e.target.value }))} required />
                </div>
                <div style={{ gridColumn: "1/-1" }}>
                  <label style={LABEL_STYLE}>Description</label>
                  <textarea style={{ ...INPUT_STYLE, width: "100%", marginTop: 4, resize: "vertical" }} rows={2} value={catForm.description} onChange={e => setCatForm(f => ({ ...f, description: e.target.value }))} />
                </div>
                <div>
                  <label style={LABEL_STYLE}>Icon (Lucide name)</label>
                  <input style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} value={catForm.icon} onChange={e => setCatForm(f => ({ ...f, icon: e.target.value }))} placeholder="Camera, Network, Laptop..." />
                </div>
                <div>
                  <label style={LABEL_STYLE}>Color</label>
                  <input type="color" style={{ height: 42, width: "100%", borderRadius: 12, border: "1px solid #cbd5e1", marginTop: 4 }} value={catForm.color} onChange={e => setCatForm(f => ({ ...f, color: e.target.value }))} />
                </div>
                <div>
                  <label style={LABEL_STYLE}>Sort Order</label>
                  <input type="number" style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} value={catForm.sortOrder} onChange={e => setCatForm(f => ({ ...f, sortOrder: parseInt(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label style={LABEL_STYLE}>Active</label>
                  <select style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} value={catForm.isActive ? "true" : "false"} onChange={e => setCatForm(f => ({ ...f, isActive: e.target.value === "true" }))}>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="submit" style={primaryButton} disabled={saving}>{saving ? "Saving..." : editingCat ? "Update Category" : "Create Category"}</button>
                <button type="button" style={{ ...primaryButton, background: "#e2e8f0", color: "#475569" }} onClick={() => { setShowCatForm(false); setEditingCat(null); }}>Cancel</button>
              </div>
            </form>
          )}

          {loading ? <div style={{ textAlign: "center", padding: 24, color: "#64748b" }}>Loading...</div> : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #f1f5f9" }}>
                  {["Name", "Slug", "Icon", "Color", "Order", "Active", "Actions"].map(h => (
                    <th key={h} style={{ ...TD_STYLE, fontWeight: 700, color: "#475569", textAlign: "left" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {categories.map(cat => (
                  <tr key={cat._id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ ...TD_STYLE, fontWeight: 700, color: "#1e293b" }}>{cat.name}</td>
                    <td style={TD_STYLE}><code style={{ fontSize: 11, background: "#f1f5f9", padding: "2px 6px", borderRadius: 6 }}>{cat.slug}</code></td>
                    <td style={TD_STYLE}>{cat.icon}</td>
                    <td style={TD_STYLE}><div style={{ width: 20, height: 20, borderRadius: 6, background: cat.color, border: "1px solid #e2e8f0" }} /></td>
                    <td style={TD_STYLE}>{cat.sortOrder}</td>
                    <td style={TD_STYLE}>
                      <span style={{ padding: "2px 8px", borderRadius: 99, background: cat.isActive ? "#dcfce7" : "#fee2e2", color: cat.isActive ? "#15803d" : "#b91c1c", fontSize: 11, fontWeight: 700 }}>
                        {cat.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td style={{ ...TD_STYLE, display: "flex", gap: 6 }}>
                      <button style={approveButton} onClick={() => { setEditingCat(cat); setCatForm({ name: cat.name, slug: cat.slug, description: cat.description || "", icon: cat.icon || "", color: cat.color || "#3B82F6", gradient: cat.gradient || "", isActive: cat.isActive, sortOrder: cat.sortOrder || 0 }); setShowCatForm(true); }}>Edit</button>
                      <button style={rejectButton} onClick={() => deleteCat(cat._id)}>Delete</button>
                      <button style={{ ...approveButton, background: "#e0f2fe", color: "#0369a1" }} onClick={() => { setSelectedCatId(cat._id); setView("subcategories"); }}>Subs</button>
                    </td>
                  </tr>
                ))}
                {categories.length === 0 && <tr><td colSpan={7} style={{ textAlign: "center", padding: 32, color: "#94a3b8" }}>No categories yet. Click "+ Add Category" to create the first one.</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Subcategories View ── */}
      {view === "subcategories" && (
        <div style={S.card}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, color: "#1e293b" }}>Subcategories</h2>
              <select style={{ ...INPUT_STYLE, minWidth: 200 }} value={selectedCatId} onChange={e => setSelectedCatId(e.target.value)}>
                <option value="">All Categories</option>
                {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
            <button style={primaryButton} onClick={() => { setEditingSub(null); setSubForm({ ...EMPTY_SUB, categoryId: selectedCatId }); setShowSubForm(true); }}>+ Add Subcategory</button>
          </div>

          {showSubForm && (
            <form onSubmit={saveSub} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: 20, marginBottom: 20 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={LABEL_STYLE}>Category *</label>
                  <select style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} value={subForm.categoryId} onChange={e => setSubForm(f => ({ ...f, categoryId: e.target.value }))} required>
                    <option value="">Select Category</option>
                    {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={LABEL_STYLE}>Name *</label>
                  <input style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} value={subForm.name} onChange={e => setSubForm(f => ({ ...f, name: e.target.value, slug: autoSlug(e.target.value) }))} required />
                </div>
                <div>
                  <label style={LABEL_STYLE}>Slug *</label>
                  <input style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} value={subForm.slug} onChange={e => setSubForm(f => ({ ...f, slug: e.target.value }))} required />
                </div>
                <div>
                  <label style={LABEL_STYLE}>Sort Order</label>
                  <input type="number" style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} value={subForm.sortOrder} onChange={e => setSubForm(f => ({ ...f, sortOrder: parseInt(e.target.value) || 0 }))} />
                </div>
                <div style={{ gridColumn: "1/-1" }}>
                  <label style={LABEL_STYLE}>Description</label>
                  <textarea style={{ ...INPUT_STYLE, width: "100%", marginTop: 4, resize: "vertical" }} rows={2} value={subForm.description} onChange={e => setSubForm(f => ({ ...f, description: e.target.value }))} />
                </div>
                <div>
                  <label style={LABEL_STYLE}>Active</label>
                  <select style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} value={subForm.isActive ? "true" : "false"} onChange={e => setSubForm(f => ({ ...f, isActive: e.target.value === "true" }))}>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="submit" style={primaryButton} disabled={saving}>{saving ? "Saving..." : editingSub ? "Update" : "Create Subcategory"}</button>
                <button type="button" style={{ ...primaryButton, background: "#e2e8f0", color: "#475569" }} onClick={() => { setShowSubForm(false); setEditingSub(null); }}>Cancel</button>
              </div>
            </form>
          )}

          {loading ? <div style={{ textAlign: "center", padding: 24, color: "#64748b" }}>Loading...</div> : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #f1f5f9" }}>
                  {["Name", "Slug", "Category", "Order", "Packages", "Questions", "Active", "Actions"].map(h => (
                    <th key={h} style={{ ...TD_STYLE, fontWeight: 700, color: "#475569", textAlign: "left" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {subcategories.map(sub => (
                  <tr key={sub._id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ ...TD_STYLE, fontWeight: 700, color: "#1e293b" }}>{sub.name}</td>
                    <td style={TD_STYLE}><code style={{ fontSize: 11, background: "#f1f5f9", padding: "2px 6px", borderRadius: 6 }}>{sub.slug}</code></td>
                    <td style={TD_STYLE}>{typeof sub.categoryId === "object" ? sub.categoryId?.name : categories.find(c => c._id === sub.categoryId)?.name || "—"}</td>
                    <td style={TD_STYLE}>{sub.sortOrder}</td>
                    <td style={TD_STYLE}>{(sub.packages || []).length}</td>
                    <td style={TD_STYLE}>{(sub.bookingQuestions || []).length}</td>
                    <td style={TD_STYLE}>
                      <span style={{ padding: "2px 8px", borderRadius: 99, background: sub.isActive ? "#dcfce7" : "#fee2e2", color: sub.isActive ? "#15803d" : "#b91c1c", fontSize: 11, fontWeight: 700 }}>
                        {sub.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td style={{ ...TD_STYLE, display: "flex", gap: 6 }}>
                      <button style={approveButton} onClick={() => { setEditingSub(sub); setSubForm({ name: sub.name, slug: sub.slug, description: sub.description || "", icon: sub.icon || "", isActive: sub.isActive, sortOrder: sub.sortOrder || 0, categoryId: typeof sub.categoryId === "object" ? sub.categoryId._id : sub.categoryId }); setShowSubForm(true); }}>Edit</button>
                      <button style={rejectButton} onClick={() => deleteSub(sub._id)}>Delete</button>
                    </td>
                  </tr>
                ))}
                {subcategories.length === 0 && <tr><td colSpan={8} style={{ textAlign: "center", padding: 32, color: "#94a3b8" }}>No subcategories found. Select a category and click "+ Add Subcategory".</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CREATE WORK ORDER MODAL (Shared across Service Requests & Work Orders/Dispatch)
// ═══════════════════════════════════════════════════════════════════════════════
export function CreateWorkOrderModal({ onClose, onCreated }) {
  const toast = useToast();
  const [techs, setTechs] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    address: "",
    pincode: "",
    serviceCategory: "CCTV",
    subcategory: "New Installation",
    equipmentSummary: "",
    totalAmount: "",
    paymentStatus: "pending",
    preferredDate: new Date().toISOString().split("T")[0],
    timeSlot: "10:00 AM - 01:00 PM",
    priority: "medium",
    technicianId: "",
    technicianIds: [],
    leadTechnicianId: "",
    dispatchNote: "",
  });

  useEffect(() => {
    apiFetch("/api/v2/admin/technicians/available")
      .then((res) => {
        const list = res?.data || res || [];
        setTechs(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        apiFetch("/api/v2/admin/users")
          .then((res) => {
            const list = res?.data || [];
            setTechs((Array.isArray(list) ? list : []).filter((u) => u.role === "technician" && !u.isDeleted));
          })
          .catch(() => {});
      });
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.customerName.trim() || !form.customerPhone.trim() || !form.address.trim()) {
      toast("Customer Name, Mobile Number, and Site Address are required.", { duration: 4000 });
      return;
    }
    try {
      setSubmitting(true);
      const resolvedLead = form.leadTechnicianId && form.technicianIds.includes(form.leadTechnicianId)
        ? form.leadTechnicianId
        : (form.technicianIds[0] || form.technicianId || "");
      await apiFetch("/api/v2/admin/service-requests", {
        method: "POST",
        body: {
          ...form,
          technicianId: resolvedLead,
          technicianIds: form.technicianIds,
          leadTechnicianId: resolvedLead,
          totalAmount: Number(form.totalAmount) || 0,
        },
      });
      toast("Work Order created and dispatched!");
      onCreated && onCreated();
    } catch (err) {
      toast(err.message || "Failed to create Work Order", { duration: 4000 });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={true} title="Create Work Order / Service Job" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14, maxHeight: "75vh", overflowY: "auto", paddingRight: 4 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: "#4f46e5", textTransform: "uppercase", letterSpacing: 0.6 }}>1. Customer Details</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <label style={LABEL_STYLE}>Customer Name *</label>
            <input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} placeholder="e.g. Rajesh Kumar" />
          </div>
          <div>
            <label style={LABEL_STYLE}>Mobile Number (10 digits) *</label>
            <input required value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} placeholder="9876543210" />
          </div>
          <div>
            <label style={LABEL_STYLE}>Email (optional)</label>
            <input type="email" value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} placeholder="customer@example.com" />
          </div>
          <div>
            <label style={LABEL_STYLE}>Pincode</label>
            <input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} placeholder="560001" />
          </div>
        </div>
        <div>
          <label style={LABEL_STYLE}>Site Address *</label>
          <input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} placeholder="Full site address, landmark, floor" />
        </div>

        <div style={{ fontSize: 11, fontWeight: 800, color: "#4f46e5", textTransform: "uppercase", letterSpacing: 0.6, marginTop: 4 }}>2. Service & Scope</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <label style={LABEL_STYLE}>Service Category</label>
            <select value={form.serviceCategory} onChange={(e) => setForm({ ...form, serviceCategory: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }}>
              <option value="CCTV">CCTV</option>
              <option value="Networking">Networking</option>
              <option value="IT Hardware">IT Hardware</option>
              <option value="Software/Web">Software/Web</option>
              <option value="AMC">AMC</option>
            </select>
          </div>
          <div>
            <label style={LABEL_STYLE}>Work Type / Subcategory</label>
            <select value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }}>
              <option value="New Installation">New Installation</option>
              <option value="Repair / Troubleshooting">Repair / Troubleshooting</option>
              <option value="Upgrade">Upgrade</option>
              <option value="AMC Visit">AMC Visit</option>
            </select>
          </div>
          <div>
            <label style={LABEL_STYLE}>Quoted / Total Amount (₹)</label>
            <input type="number" min="0" value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} placeholder="4500" />
          </div>
          <div>
            <label style={LABEL_STYLE}>Payment Status</label>
            <select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }}>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="advance_paid">Partial / Advance Paid</option>
            </select>
          </div>
        </div>
        <div>
          <label style={LABEL_STYLE}>Equipment / Scope Summary</label>
          <textarea rows={2} value={form.equipmentSummary} onChange={(e) => setForm({ ...form, equipmentSummary: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} placeholder="e.g. 4x 2MP Dome Cameras + 4ch DVR + 1TB HDD" />
        </div>

        <div style={{ fontSize: 11, fontWeight: 800, color: "#4f46e5", textTransform: "uppercase", letterSpacing: 0.6, marginTop: 4 }}>3. Schedule & Assignment</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
          <div>
            <label style={LABEL_STYLE}>Preferred Date</label>
            <input type="date" value={form.preferredDate} onChange={(e) => setForm({ ...form, preferredDate: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} />
          </div>
          <div>
            <label style={LABEL_STYLE}>Time Slot</label>
            <input value={form.timeSlot} onChange={(e) => setForm({ ...form, timeSlot: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} placeholder="10:00 AM - 01:00 PM" />
          </div>
          <div>
            <label style={LABEL_STYLE}>Priority</label>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }}>
              <option value="medium">Normal</option>
              <option value="high">Urgent</option>
            </select>
          </div>
        </div>
        <div>
          <label style={LABEL_STYLE}>
            Assign Technicians (1 to 10+ Staff · Optional)
            {form.technicianIds.length > 0 && (
              <span style={{ marginLeft: 8, color: "#4f46e5", fontWeight: 800 }}>
                {form.technicianIds.length} selected
              </span>
            )}
          </label>
          <div style={{ marginTop: 6, maxHeight: 170, overflowY: "auto", border: "1px solid #cbd5e1", borderRadius: 10, padding: 8, display: "flex", flexDirection: "column", gap: 6, background: "#f8fafc" }}>
            {techs.length === 0 ? (
              <div style={{ fontSize: 12, color: "#94a3b8", padding: 8 }}>No technicians available</div>
            ) : techs.map((t) => {
              const tid = String(t._id || t.id);
              const isChecked = form.technicianIds.includes(tid);
              const isLead = isChecked && (form.leadTechnicianId === tid || (!form.leadTechnicianId && form.technicianIds[0] === tid));
              return (
                <div
                  key={tid}
                  onClick={() => {
                    setForm((prev) => {
                      const exists = prev.technicianIds.includes(tid);
                      const nextIds = exists
                        ? prev.technicianIds.filter((x) => x !== tid)
                        : [...prev.technicianIds, tid];
                      const nextLead = exists
                        ? (prev.leadTechnicianId === tid ? (nextIds[0] || "") : prev.leadTechnicianId)
                        : (prev.leadTechnicianId || tid);
                      return { ...prev, technicianIds: nextIds, leadTechnicianId: nextLead, technicianId: nextLead };
                    });
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "6px 10px",
                    borderRadius: 8,
                    background: isChecked ? "#eef2ff" : "#ffffff",
                    border: isChecked ? "1px solid #6366f1" : "1px solid #e2e8f0",
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input type="checkbox" checked={isChecked} onChange={() => {}} style={{ accentColor: "#4f46e5" }} />
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>{t.name}</span>
                    <span style={{ color: "#64748b", fontSize: 11 }}>({t.mobileNumber || t.phone || "No phone"})</span>
                    <span>{t.isOnline ? "🟢" : "⚪"}</span>
                  </div>
                  {isChecked && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setForm((prev) => ({ ...prev, leadTechnicianId: tid, technicianId: tid }));
                      }}
                      style={{
                        padding: "2px 8px",
                        borderRadius: 99,
                        border: "none",
                        fontSize: 10,
                        fontWeight: 800,
                        cursor: "pointer",
                        background: isLead ? "#4f46e5" : "#e2e8f0",
                        color: isLead ? "#fff" : "#475569",
                      }}
                    >
                      {isLead ? "★ Lead Authority" : "Set Lead"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <div>
          <label style={LABEL_STYLE}>Dispatch Instructions / Note</label>
          <textarea rows={2} value={form.dispatchNote} onChange={(e) => setForm({ ...form, dispatchNote: e.target.value })} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} placeholder="Special instructions for the technician..." />
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
          <button type="button" onClick={onClose} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontWeight: 600 }}>Cancel</button>
          <button type="submit" disabled={submitting} style={{ ...primaryButton, opacity: submitting ? 0.7 : 1 }}>
            {submitting ? "Creating..." : "Create Work Order"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TECHNICIAN EXPENSES APPROVAL PAGE
// ═══════════════════════════════════════════════════════════════════════════════
export function TechnicianExpensesPage() {
  const toast = useToast();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [previewUrl, setPreviewUrl] = useState(null);
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [jobsList, setJobsList] = useState([]);
  const [newExp, setNewExp] = useState({ jobId: "", amount: "", description: "", category: "General" });

  const loadJobsForExpense = useCallback(async () => {
    try {
      const res = await apiFetch("/api/v2/admin/jobs?limit=100");
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res?.jobs) ? res.jobs : []);
      setJobsList(list);
    } catch {
      setJobsList([]);
    }
  }, []);

  const loadExpenses = useCallback(async () => {
    try {
      setLoading(true);
      const q = statusFilter !== "all" ? `?status=${statusFilter}` : "";
      const res = await apiFetch(`/api/v2/admin/expenses${q}`);
      setExpenses(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      toast(err.message || "Failed to load expenses", { duration: 4000 });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => { loadExpenses(); }, [loadExpenses]);

  async function handleCreateAdminExpense(e) {
    e.preventDefault();
    if (!newExp.jobId) {
      toast("Please select a valid Job / Work Order before logging an expense.", { duration: 4000 });
      return;
    }
    const amt = Number(newExp.amount);
    if (!amt || amt <= 0) {
      toast("Please enter a valid positive amount.", { duration: 4000 });
      return;
    }
    if (!newExp.description || newExp.description.trim().length < 3) {
      toast("Description must be at least 3 characters.", { duration: 4000 });
      return;
    }
    try {
      setActionLoading(true);
      await apiFetch("/api/v2/expenses", {
        method: "POST",
        body: {
          jobId: newExp.jobId,
          amount: amt,
          description: newExp.description.trim(),
          category: newExp.category || "General",
        },
      });
      toast("Job expense logged successfully!");
      setLogModalOpen(false);
      setNewExp({ jobId: "", amount: "", description: "", category: "General" });
      await loadExpenses();
    } catch (err) {
      toast(err.message || "Failed to log expense", { duration: 4000 });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleApprove(id) {
    try {
      setActionLoading(true);
      await apiFetch(`/api/v2/admin/expenses/${id}/approve`, { method: "PATCH" });
      toast("Expense approved!");
      await loadExpenses();
    } catch (err) {
      toast(err.message, { duration: 4000 });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReject() {
    if (!rejectModal) return;
    try {
      setActionLoading(true);
      await apiFetch(`/api/v2/admin/expenses/${rejectModal.id || rejectModal._id}/reject`, {
        method: "PATCH",
        body: { reason: rejectReason },
      });
      toast("Expense rejected.");
      setRejectModal(null);
      setRejectReason("");
      await loadExpenses();
    } catch (err) {
      toast(err.message, { duration: 4000 });
    } finally {
      setActionLoading(false);
    }
  }

  const pendingTotal = expenses.filter(e => e.status === "pending").reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const approvedTotal = expenses.filter(e => e.status === "approved").reduce((s, e) => s + (Number(e.amount) || 0), 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <PageHeader
        title="Technician Expenses"
        subtitle="Review, verify receipts, and approve/reject field reimbursement claims"
        actions={
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <button
              onClick={() => { loadJobsForExpense(); setLogModalOpen(true); }}
              style={{
                padding: "7px 14px",
                borderRadius: 99,
                border: "none",
                background: "#0f172a",
                color: "#fff",
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              + Log Job Expense
            </button>
            {["all", "pending", "approved", "rejected"].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                style={{
                  padding: "6px 14px",
                  borderRadius: 99,
                  border: "1px solid",
                  borderColor: statusFilter === s ? "#4f46e5" : "#e2e8f0",
                  background: statusFilter === s ? "#4f46e5" : "#fff",
                  color: statusFilter === s ? "#fff" : "#64748b",
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: "pointer",
                  textTransform: "capitalize",
                }}
              >
                {s}
              </button>
            ))}
          </div>
        }
      />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
        <Card style={{ padding: 16, borderLeft: "4px solid #6366f1" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Total Claims</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: "#0f172a", marginTop: 4 }}>{expenses.length}</div>
        </Card>
        <Card style={{ padding: 16, borderLeft: "4px solid #f59e0b" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Pending Approval</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: "#d97706", marginTop: 4 }}>₹{pendingTotal.toLocaleString("en-IN")}</div>
        </Card>
        <Card style={{ padding: 16, borderLeft: "4px solid #10b981" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Approved Total</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: "#059669", marginTop: 4 }}>₹{approvedTotal.toLocaleString("en-IN")}</div>
        </Card>
      </div>

      <Card style={{ padding: 0 }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: "center", color: "#64748b" }}>Loading technician expenses...</div>
        ) : (
          <TableWrapper
            headers={["Technician", "Booking / Customer", "Description & Category", "Amount", "Receipt", "Submitted", "Status", "Actions"]}
            rows={expenses.map((e) => {
              const sc = e.status === "approved" ? { bg: "#dcfce7", color: "#15803d" } : e.status === "rejected" ? { bg: "#fee2e2", color: "#b91c1c" } : { bg: "#fef3c7", color: "#b45309" };
              return (
                <tr key={e.id || e._id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={TD_STYLE}>
                    <div style={{ fontWeight: 700, color: "#0f172a" }}>{e.technicianName}</div>
                    <div style={{ fontSize: 11, color: "#64748b" }}>{e.technicianPhone}</div>
                  </td>
                  <td style={TD_STYLE}>
                    {e.jobId ? (
                      <span
                        style={{
                          display: "inline-block",
                          padding: "2px 8px",
                          borderRadius: 6,
                          background: "#eef2ff",
                          color: "#4338ca",
                          border: "1px solid #c7d2fe",
                          fontSize: 11,
                          fontWeight: 800,
                          letterSpacing: 0.3,
                        }}
                      >
                        {e.bookingNumber || `JOB-${String(e.jobId).slice(-6).toUpperCase()}`}
                      </span>
                    ) : (
                      <span style={{ fontSize: 11, fontWeight: 600, color: "#94a3b8" }}>Unlinked (Legacy)</span>
                    )}
                    <div style={{ fontSize: 11, color: "#64748b", marginTop: 3 }}>{e.customerName || e.jobTitle || "—"}</div>
                  </td>
                  <td style={TD_STYLE}>
                    <div style={{ fontWeight: 600, color: "#0f172a" }}>{e.description}</div>
                    <div style={{ fontSize: 11, color: "#64748b" }}>{e.category || "General"}</div>
                    {(e.fromLocation || e.toLocation) && (
                      <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>
                        📍 {e.fromLocation || "Start"} → {e.toLocation || "End"}
                      </div>
                    )}
                    {e.totalKm != null && (
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#0284c7", marginTop: 2 }}>
                        Distance: {e.totalKm} km ({e.startKm ?? "—"} → {e.endKm ?? "—"} km @ ₹{e.ratePerKm ?? 5}/km)
                      </div>
                    )}
                  </td>
                  <td style={{ ...TD_STYLE, fontWeight: 800, color: "#0f172a" }}>₹{e.amount}</td>
                  <td style={TD_STYLE}>
                    {(e.startMeterPhotoUrl || e.endMeterPhotoUrl) ? (
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        {e.startMeterPhotoUrl && (
                          <div onClick={() => setPreviewUrl(e.startMeterPhotoUrl)} style={{ cursor: "pointer", textAlign: "center" }}>
                            <img src={e.startMeterPhotoUrl} alt="Start Odometer" style={{ width: 48, height: 38, objectFit: "cover", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                            <div style={{ fontSize: 9, fontWeight: 700, color: "#475569" }}>Start ({e.startKm} km)</div>
                          </div>
                        )}
                        {e.endMeterPhotoUrl && (
                          <div onClick={() => setPreviewUrl(e.endMeterPhotoUrl)} style={{ cursor: "pointer", textAlign: "center" }}>
                            <img src={e.endMeterPhotoUrl} alt="End Odometer" style={{ width: 48, height: 38, objectFit: "cover", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                            <div style={{ fontSize: 9, fontWeight: 700, color: "#475569" }}>End ({e.endKm} km)</div>
                          </div>
                        )}
                      </div>
                    ) : e.receiptUrl ? (
                      <button onClick={() => setPreviewUrl(e.receiptUrl)} style={{ border: "1px solid #cbd5e1", background: "#fff", borderRadius: 8, padding: "4px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer", color: "#4f46e5" }}>
                        View Receipt
                      </button>
                    ) : <span style={{ color: "#94a3b8", fontSize: 11 }}>No Receipt</span>}
                  </td>
                  <td style={TD_STYLE}>{new Date(e.date || e.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</td>
                  <td style={TD_STYLE}>
                    <span style={{ padding: "3px 10px", borderRadius: 99, background: sc.bg, color: sc.color, fontSize: 11, fontWeight: 800, textTransform: "uppercase" }}>
                      {e.status}
                    </span>
                    {e.rejectionReason && <div style={{ fontSize: 10, color: "#b91c1c", marginTop: 2 }}>{e.rejectionReason}</div>}
                  </td>
                  <td style={TD_STYLE}>
                    {e.status === "pending" ? (
                      <div style={{ display: "flex", gap: 6 }}>
                        <button disabled={actionLoading} onClick={() => handleApprove(e.id || e._id)} style={approveButton}>Approve</button>
                        <button disabled={actionLoading} onClick={() => { setRejectModal(e); setRejectReason(""); }} style={rejectButton}>Reject</button>
                      </div>
                    ) : (
                      <span style={{ fontSize: 11, color: "#94a3b8" }}>Reviewed</span>
                    )}
                  </td>
                </tr>
              );
            })}
          />
        )}
        {!loading && expenses.length === 0 && (
          <div style={{ padding: 40, textAlign: "center", color: "#94a3b8", fontSize: 13 }}>No expense claims found for this filter.</div>
        )}
      </Card>

      {previewUrl && (
        <Modal open={true} title="Receipt Preview" onClose={() => setPreviewUrl(null)}>
          <div style={{ textAlign: "center" }}>
            <img src={previewUrl} alt="Expense Receipt" style={{ maxWidth: "100%", maxHeight: "70vh", borderRadius: 12, border: "1px solid #e2e8f0" }} />
          </div>
        </Modal>
      )}

      {logModalOpen && (
        <Modal open={true} title="Log Expense Against Job / Work Order" onClose={() => setLogModalOpen(false)}>
          <form onSubmit={handleCreateAdminExpense} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={LABEL_STYLE}>Job / Work Order *</label>
              <select
                required
                value={newExp.jobId}
                onChange={(e) => setNewExp((prev) => ({ ...prev, jobId: e.target.value }))}
                style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }}
              >
                <option value="">-- Select an existing Job / Work Order --</option>
                {jobsList.map((j) => {
                  const jId = j._id || j.id;
                  const code = j.bookingNumber || `JOB-${String(jId).slice(-6).toUpperCase()}`;
                  return (
                    <option key={jId} value={jId}>
                      {code} — {j.customerName || j.title || "Work Order"}
                    </option>
                  );
                })}
              </select>
              {jobsList.length === 0 && (
                <div style={{ fontSize: 11, color: "#dc2626", marginTop: 4 }}>
                  No active jobs found. Expenses can only be booked against an existing job/task.
                </div>
              )}
            </div>
            <div>
              <label style={LABEL_STYLE}>Amount (INR) *</label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={newExp.amount}
                onChange={(e) => setNewExp((prev) => ({ ...prev, amount: e.target.value }))}
                style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }}
                placeholder="e.g. 500"
              />
            </div>
            <div>
              <label style={LABEL_STYLE}>Category</label>
              <select
                value={newExp.category}
                onChange={(e) => setNewExp((prev) => ({ ...prev, category: e.target.value }))}
                style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }}
              >
                <option value="General">General</option>
                <option value="Travel Allowance">Travel Allowance</option>
                <option value="Materials">Materials</option>
                <option value="Fuel">Fuel</option>
              </select>
            </div>
            <div>
              <label style={LABEL_STYLE}>Description / Purpose *</label>
              <input
                type="text"
                required
                value={newExp.description}
                onChange={(e) => setNewExp((prev) => ({ ...prev, description: e.target.value }))}
                style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }}
                placeholder="e.g. Cable connectors & site travel"
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
              <button type="button" onClick={() => setLogModalOpen(false)} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer" }}>Cancel</button>
              <button
                type="submit"
                disabled={actionLoading || !newExp.jobId}
                style={{
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "none",
                  background: !newExp.jobId ? "#cbd5e1" : "#0f172a",
                  color: "#fff",
                  fontWeight: 700,
                  cursor: !newExp.jobId ? "not-allowed" : "pointer",
                }}
              >
                {actionLoading ? "Saving..." : "Log Job Expense"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {rejectModal && (
        <Modal open={true} title="Reject Expense Claim" onClose={() => setRejectModal(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ fontSize: 13, color: "#475569" }}>
              Rejecting <b>₹{rejectModal.amount}</b> claim by <b>{rejectModal.technicianName}</b> ({rejectModal.description}).
            </div>
            <div>
              <label style={LABEL_STYLE}>Reason for Rejection (Optional)</label>
              <textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} style={{ ...INPUT_STYLE, width: "100%", marginTop: 4 }} placeholder="e.g. Unclear receipt or duplicate claim" />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button onClick={() => setRejectModal(null)} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer" }}>Cancel</button>
              <button disabled={actionLoading} onClick={handleReject} style={{ ...rejectButton, background: "#dc2626", color: "#fff" }}>Confirm Reject</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
