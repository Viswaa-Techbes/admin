"use client";

import React, { useState, useEffect, useMemo } from "react";
import { apiFetch } from "../lib/apiClient";
import { PageHeader, Card, ActionBtn, Modal } from "./UI";

function resolveMediaUrl(url) {
  if (!url || typeof url !== "string") return "";
  if (url.startsWith("/uploads/")) return `https://api.techbes.co.in${url}`;
  return url;
}

export function getKycDoc(tech, key) {
  if (tech?.kycDocuments && tech.kycDocuments[key] && tech.kycDocuments[key].url) {
    return {
      ...tech.kycDocuments[key],
      url: resolveMediaUrl(tech.kycDocuments[key].url),
    };
  }
  const legacyMapping = {
    aadhaarFront: tech?.kycDetails?.aadhaarImageFront,
    aadhaarBack: tech?.kycDetails?.aadhaarImageBack,
    panCard: tech?.kycDetails?.panImage,
    signature: tech?.kycDetails?.signatureImage,
    bankProof: null,
    selfie: tech?.profilePhoto,
  };
  const fallbackUrl = legacyMapping[key];
  if (fallbackUrl) {
    const resolved = resolveMediaUrl(fallbackUrl);
    return {
      url: resolved,
      type: resolved.toLowerCase().endsWith(".pdf") ? "pdf" : "image",
      publicId: "",
      uploadedAt: null,
    };
  }
  return null;
}

function DocumentReviewItem({ label, doc, onLightbox }) {
  const [zoom, setZoom] = React.useState(1);

  if (!doc || !doc.url) {
    return (
      <Card style={{ border: "1px dashed #cbd5e1", borderRadius: 8, padding: 16, textAlign: "center", color: "#64748b" }}>
        <strong>{label}:</strong> Document not uploaded
      </Card>
    );
  }

  const isPdf = doc.type === "pdf" || doc.url.toLowerCase().endsWith(".pdf");

  return (
    <Card style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, background: "#f8fafc" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <h5 style={{ margin: 0, fontSize: 13, color: "#475569" }}>{label}</h5>
        <div style={{ display: "flex", gap: 8 }}>
          {!isPdf && onLightbox && (
            <button
              type="button"
              onClick={() => onLightbox({ url: doc.url, title: label })}
              style={{ border: "none", fontSize: 11, padding: "4px 8px", background: "#dbeafe", borderRadius: 6, color: "#1d4ed8", fontWeight: 700, cursor: "pointer" }}
            >
              Zoom Lightbox
            </button>
          )}
          <a href={doc.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", fontSize: 11, padding: "4px 8px", background: "#e2e8f0", borderRadius: 6, color: "#334155", fontWeight: 600 }}>
            Open New Tab
          </a>
          <a href={doc.url} download style={{ textDecoration: "none", fontSize: 11, padding: "4px 8px", background: "#6366f1", borderRadius: 6, color: "#fff", fontWeight: 600 }}>
            Download
          </a>
        </div>
      </div>

      {isPdf ? (
        <div style={{ height: 350, borderRadius: 8, overflow: "hidden", border: "1px solid #cbd5e1" }}>
          <iframe src={doc.url} style={{ width: "100%", height: "100%", border: "none" }} title={label} />
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          <div style={{ position: "relative", overflow: "hidden", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", width: "100%", display: "flex", justifyContent: "center", alignItems: "center" }}>
            <img
              src={doc.url}
              alt={label}
              onClick={() => onLightbox && onLightbox({ url: doc.url, title: label })}
              style={{
                maxHeight: 220,
                objectFit: "contain",
                transform: `scale(${zoom})`,
                transition: "transform 0.2s",
                cursor: onLightbox ? "pointer" : "default",
              }}
            />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} style={{ padding: "4px 8px", background: "#fff", border: "1px solid #cbd5e1", borderRadius: 4, cursor: "pointer", fontSize: 11 }}>Zoom -</button>
            <button type="button" onClick={() => setZoom(1)} style={{ padding: "4px 8px", background: "#fff", border: "1px solid #cbd5e1", borderRadius: 4, cursor: "pointer", fontSize: 11 }}>Reset</button>
            <button type="button" onClick={() => setZoom((z) => Math.min(3, z + 0.25))} style={{ padding: "4px 8px", background: "#fff", border: "1px solid #cbd5e1", borderRadius: 4, cursor: "pointer", fontSize: 11 }}>Zoom +</button>
          </div>
        </div>
      )}
    </Card>
  );
}

export function KycProofModal({ tech, onClose, footerActions = null }) {
  const [lightbox, setLightbox] = useState(null);
  if (!tech) return null;

  return (
    <>
      <Modal open={true} title={`KYC Proofs & Documents — ${tech.name}`} onClose={onClose}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 24, maxHeight: "72vh", overflowY: "auto", paddingRight: 8 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Card style={{ padding: 16, background: "#f8fafc" }}>
              <h4 style={{ margin: "0 0 12px 0", fontSize: 15 }}>Staff Details</h4>
              <p style={{ margin: "4px 0", fontSize: 13 }}><strong>Name:</strong> {tech.name}</p>
              <p style={{ margin: "4px 0", fontSize: 13 }}><strong>Mobile:</strong> {tech.mobileNumber || tech.phone || "—"}</p>
              <p style={{ margin: "4px 0", fontSize: 13 }}><strong>KYC Status:</strong> {tech.kycStatus || "Pending"}</p>
              <p style={{ margin: "4px 0", fontSize: 13 }}><strong>Account:</strong> {tech.isApproved ? "Approved" : "Pending Approval"}</p>
            </Card>

            <Card style={{ padding: 16, background: "#f8fafc" }}>
              <h4 style={{ margin: "0 0 12px 0", fontSize: 15 }}>Identity Numbers</h4>
              <p style={{ margin: "4px 0", fontSize: 13 }}><strong>Aadhaar:</strong> {tech.kycDetails?.aadhaarNumber || "Not Provided"}</p>
              <p style={{ margin: "4px 0", fontSize: 13 }}><strong>PAN:</strong> {tech.kycDetails?.panNumber || "Not Provided"}</p>
            </Card>

            <Card style={{ padding: 16, background: "#f8fafc" }}>
              <h4 style={{ margin: "0 0 12px 0", fontSize: 15 }}>Bank Details</h4>
              <p style={{ margin: "4px 0", fontSize: 13 }}><strong>Account Name:</strong> {tech.kycDetails?.bankDetails?.accountName || "N/A"}</p>
              <p style={{ margin: "4px 0", fontSize: 13 }}><strong>Account Number:</strong> {tech.kycDetails?.bankDetails?.accountNumber || "N/A"}</p>
              <p style={{ margin: "4px 0", fontSize: 13 }}><strong>IFSC Code:</strong> {tech.kycDetails?.bankDetails?.ifscCode || "N/A"}</p>
              <p style={{ margin: "4px 0", fontSize: 13 }}><strong>Bank Name:</strong> {tech.kycDetails?.bankDetails?.bankName || "N/A"}</p>
            </Card>

            <Card style={{ padding: 16, background: "#f8fafc" }}>
              <h4 style={{ margin: "0 0 12px 0", fontSize: 15 }}>Skills</h4>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {tech.skills?.length > 0 ? (
                  tech.skills.map((s) => <span key={s} style={{ padding: "2px 8px", background: "#e2e8f0", borderRadius: 12, fontSize: 12 }}>{s}</span>)
                ) : (
                  <span style={{ color: "#94a3b8", fontSize: 12 }}>No skills listed</span>
                )}
              </div>
            </Card>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <DocumentReviewItem label="Profile Photo / Selfie" doc={getKycDoc(tech, "selfie")} onLightbox={setLightbox} />
            <DocumentReviewItem label="Aadhaar Card (Front)" doc={getKycDoc(tech, "aadhaarFront")} onLightbox={setLightbox} />
            <DocumentReviewItem label="Aadhaar Card (Back)" doc={getKycDoc(tech, "aadhaarBack")} onLightbox={setLightbox} />
            <DocumentReviewItem label="Digital Signature" doc={getKycDoc(tech, "signature")} onLightbox={setLightbox} />
            <DocumentReviewItem label="PAN Card / ID" doc={getKycDoc(tech, "panCard")} onLightbox={setLightbox} />
            <DocumentReviewItem label="Bank Proof / Certificates" doc={getKycDoc(tech, "bankProof")} onLightbox={setLightbox} />
          </div>
        </div>
        {footerActions}
      </Modal>

      {lightbox && (
        <Modal open={true} title={lightbox.title} onClose={() => setLightbox(null)}>
          <div style={{ textAlign: "center" }}>
            <img src={lightbox.url} alt={lightbox.title} style={{ maxWidth: "100%", maxHeight: "75vh", borderRadius: 12, objectFit: "contain", border: "1px solid #e2e8f0" }} />
          </div>
        </Modal>
      )}
    </>
  );
}

export function KycApprovalsPage() {
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("pending"); // 'pending' | 'approved' | 'all'
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedTech, setSelectedTech] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectMode, setRejectMode] = useState(null);

  const fetchKycList = async (tab = activeTab) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/v2/admin/kyc?status=${tab}`);
      setTechnicians(res.data || []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKycList(activeTab);
  }, [activeTab]);

  const filteredTechnicians = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return technicians;
    return technicians.filter(
      (t) =>
        (t.name || "").toLowerCase().includes(q) ||
        (t.mobileNumber || t.phone || "").toLowerCase().includes(q) ||
        (t.email || "").toLowerCase().includes(q)
    );
  }, [technicians, searchQuery]);

  const handleApprove = async (id) => {
    if (!confirm("Are you sure you want to approve this technician's KYC?")) return;
    try {
      await apiFetch(`/api/v2/kyc/admin/${id}/approve`, { method: "PUT" });
      alert("KYC Approved! Employee & attendance access activated.");
      setSelectedTech(null);
      fetchKycList(activeTab);
    } catch (err) {
      alert("Error approving: " + err.message);
    }
  };

  const handleRejectConfirm = async (id) => {
    if (!rejectReason.trim()) {
      alert("Please enter a reason.");
      return;
    }
    try {
      const endpoint = rejectMode === "reupload" ? `/api/v2/kyc/admin/${id}/request-reupload` : `/api/v2/kyc/admin/${id}/reject`;
      await apiFetch(endpoint, {
        method: "PUT",
        body: { reason: rejectReason },
      });
      alert(rejectMode === "reupload" ? "Reupload requested!" : "KYC Rejected.");
      setSelectedTech(null);
      setIsRejecting(false);
      setRejectReason("");
      fetchKycList(activeTab);
    } catch (err) {
      alert("Error rejecting: " + err.message);
    }
  };

  const handleToggleAccountApproval = async (tech) => {
    const nextApproved = !Boolean(tech.isApproved);
    try {
      await apiFetch(`/api/v2/admin/employees/${tech._id}/approve`, {
        method: "PATCH",
        body: { isApproved: nextApproved },
      });
      alert(nextApproved ? "Account approved!" : "Account approval revoked.");
      fetchKycList(activeTab);
    } catch (err) {
      alert("Error updating account approval: " + err.message);
    }
  };

  const tabBtn = (id, label) => ({
    padding: "8px 16px",
    borderRadius: 99,
    border: "1px solid",
    borderColor: activeTab === id ? "#4f46e5" : "#e2e8f0",
    background: activeTab === id ? "#4f46e5" : "#ffffff",
    color: activeTab === id ? "#ffffff" : "#475569",
    fontWeight: 700,
    fontSize: 12.5,
    cursor: "pointer",
  });

  return (
    <div>
      <PageHeader
        title="Technician KYC Approvals & Proofs"
        subtitle={`${filteredTechnicians.length} ${activeTab === "pending" ? "pending" : activeTab === "approved" ? "approved" : "total"} submissions`}
        actions={
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name or mobile..."
            style={{ padding: "8px 14px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 13, minWidth: 220 }}
          />
        }
      />

      <div style={{ display: "flex", gap: 10, marginBottom: 18, flexWrap: "wrap" }}>
        <button type="button" onClick={() => setActiveTab("pending")} style={tabBtn("pending")}>Pending Review</button>
        <button type="button" onClick={() => setActiveTab("approved")} style={tabBtn("approved")}>Approved Staff Proofs</button>
        <button type="button" onClick={() => setActiveTab("all")} style={tabBtn("all")}>All Submissions</button>
      </div>

      {loading ? (
        <div style={{ padding: 24 }}>Loading KYC submissions...</div>
      ) : error ? (
        <div style={{ padding: 24, color: "red" }}>Error: {error}</div>
      ) : filteredTechnicians.length === 0 ? (
        <Card style={{ padding: 40, textAlign: "center", color: "#64748b" }}>
          No KYC submissions found for this filter.
        </Card>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {filteredTechnicians.map((tech) => {
            const kycBadge =
              tech.kycStatus === "Approved"
                ? { bg: "#dcfce7", color: "#15803d" }
                : tech.kycStatus === "Rejected"
                ? { bg: "#fee2e2", color: "#b91c1c" }
                : { bg: "#fef3c7", color: "#b45309" };
            return (
              <Card key={tech._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", padding: 16 }}>
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <h3 style={{ margin: 0 }}>{tech.name}</h3>
                    <span style={{ padding: "2px 10px", borderRadius: 99, fontSize: 11, fontWeight: 700, background: kycBadge.bg, color: kycBadge.color }}>
                      KYC: {tech.kycStatus}
                    </span>
                    <span style={{ padding: "2px 10px", borderRadius: 99, fontSize: 11, fontWeight: 700, background: tech.isApproved ? "#dbeafe" : "#f1f5f9", color: tech.isApproved ? "#1d4ed8" : "#475569" }}>
                      {tech.isApproved ? "Account Approved" : "Pending Account Approval"}
                    </span>
                  </div>
                  <p style={{ margin: "4px 0", color: "#64748b", fontSize: 14 }}>
                    {tech.email ? `${tech.email} • ` : ""}{tech.mobileNumber || tech.phone}
                  </p>
                  <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                    {tech.skills?.map((skill) => (
                      <span key={skill} style={{ padding: "2px 8px", background: "#f1f5f9", borderRadius: 12, fontSize: 12 }}>{skill}</span>
                    ))}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => handleToggleAccountApproval(tech)}
                    style={{
                      border: "none",
                      borderRadius: 8,
                      padding: "8px 14px",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      background: tech.isApproved ? "#fee2e2" : "#16a34a",
                      color: tech.isApproved ? "#b91c1c" : "#ffffff",
                    }}
                  >
                    {tech.isApproved ? "Revoke Approval" : "Approve Account"}
                  </button>
                  <ActionBtn label="View Proofs & Documents" primary onClick={() => setSelectedTech(tech)} />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {selectedTech && (
        <KycProofModal
          tech={selectedTech}
          onClose={() => {
            setSelectedTech(null);
            setIsRejecting(false);
            setRejectMode(null);
          }}
          footerActions={
            selectedTech.kycStatus !== "Approved" ? (
              <div style={{ display: "flex", gap: 12, marginTop: 24, paddingTop: 16, borderTop: "1px solid #e2e8f0" }}>
                {isRejecting ? (
                  <div style={{ flex: 1, display: "flex", gap: 8 }}>
                    <input
                      type="text"
                      placeholder={rejectMode === "reupload" ? "Reason for reupload request..." : "Reason for rejection..."}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      style={{ flex: 1, padding: "8px 12px", border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13 }}
                    />
                    <button onClick={() => handleRejectConfirm(selectedTech._id)} style={{ padding: "8px 16px", background: rejectMode === "reupload" ? "#f59e0b" : "#ef4444", color: "white", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: "bold", fontSize: 13 }}>
                      {rejectMode === "reupload" ? "Confirm Reupload" : "Confirm Reject"}
                    </button>
                    <button onClick={() => { setIsRejecting(false); setRejectMode(null); }} style={{ padding: "8px 16px", background: "#f1f5f9", color: "#475569", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 13 }}>Cancel</button>
                  </div>
                ) : (
                  <>
                    <button onClick={() => handleApprove(selectedTech._id)} style={{ flex: 1, padding: "12px", background: "#10b981", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: "bold" }}>Approve Technician</button>
                    <button onClick={() => { setIsRejecting(true); setRejectMode("reupload"); }} style={{ flex: 1, padding: "12px", background: "#f59e0b", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: "bold" }}>Request Reupload</button>
                    <button onClick={() => { setIsRejecting(true); setRejectMode("reject"); }} style={{ flex: 1, padding: "12px", background: "#ef4444", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: "bold" }}>Reject Application</button>
                  </>
                )}
              </div>
            ) : null
          }
        />
      )}
    </div>
  );
}
