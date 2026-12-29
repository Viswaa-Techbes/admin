"use client";

import React, { useState, useEffect } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Sidebar, TopNavbar } from "../../components/LayoutModern";
import { ToastProvider } from "../../components/UI";
import { DashboardPage } from "../../components/ManagerDashboard";
import { 
  CustomersPage, 
  EmployeeManagementPage,
  CustomerManagementPage,
  ProjectsPage, 
  ServiceRequestsPage,
  RequestsPage,
  ReviewsPage,
  ServicesPage,
  AddressesPage,
  PaymentsPage,
  TrackingPage,
  AttendancePage,
  NotificationsPage,
  SettingsPage,
  AdmissionsPage,
  StudentProfilesPage,
  AdmissionPaymentsPage,
  CourseAssignmentPage,
  AdmissionAnalyticsPage,
  CategoryManagementPage,
  TechnicianExpensesPage
} from "../../components/AdminPagesModern";
import { CctvPricingManagementPage } from "../../components/CctvPricingManagementPage";
import { io } from "socket.io-client";
import { CancellationsPage, TechPerformancePage, PenaltiesPage } from "../../components/DispatchAdminPages";
import { AnalyticsPage } from "../../components/AnalyticsPage";
import DomainAnalyticsPage from "../../components/analytics/DomainAnalyticsPage";
import MainSiteAnalyticsDashboard from "../../components/analytics/MainSiteAnalyticsDashboard";
import { WorksheetsPage } from "../../components/WorksheetsPage";
import { KycApprovalsPage } from "../../components/KycApprovalsPage";
import { AllowancesPage } from "../../components/AllowancesPage";
import { AmcManagementPage } from "../../components/AmcManagementPage";
import { CctvMasterclassPage } from "../../components/CctvMasterclassPage";
import { QuoteRequestsPage } from "../../components/QuoteRequestsPage";
import { ApartmentManagementPage } from "../../components/ApartmentManagementPage";
import { InventoryManagementPage } from "../../components/InventoryManagementPage";
import { CareersPage } from "../../components/CareersPage";
import { SystemMonitorPage } from "../../components/SystemMonitorPage";
import { apiFetch, getPublicApiBaseUrl } from "../../lib/apiClient";

export default function AdminDashboardContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [mounted, setMounted] = useState(false);
  const [activePage, setActivePage] = useState("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [user, setUser] = useState({ name: "Admin", role: "admin" });
  const [notifCount, setNotifCount] = useState(0);
  const [pendingExpensesCount, setPendingExpensesCount] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!mounted) return;
    
    // Connect to Socket.io backend for real-time dashboard updates
    const socket = io(getPublicApiBaseUrl(), {
      path: "/socket.io",
      transports: ["websocket", "polling"]
    });

    socket.on("connect", () => {
      console.log("[Admin Socket] Connected successfully");
      socket.emit("join_admin");
    });

    const handleUpdate = (data) => {
      console.log("[Admin Socket] Received real-time update event:", data);
      setRefreshKey(k => k + 1);
    };

    socket.on("newBooking", handleUpdate);
    socket.on("jobStatusUpdated", handleUpdate);
    socket.on("bookingStatusUpdated", handleUpdate);
    socket.on("technicianDeclined", handleUpdate);
    socket.on("technicianStatusUpdate", handleUpdate);
    socket.on("technicianLocationUpdate", handleUpdate);
    socket.on("bookingAssigned", handleUpdate);

    return () => {
      socket.disconnect();
    };
  }, [mounted]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const authTimer = setTimeout(() => controller.abort(), 8000);

    const clearStaleSessionAndRedirect = () => {
      try {
        localStorage.removeItem('token');
        localStorage.removeItem('auth-token');
      } catch (_) {}
      if (typeof document !== 'undefined') {
        document.cookie = 'auth-token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      }
      if (active) router.replace('/login');
    };

    async function checkAuth() {
      try {
        const localToken = typeof window !== 'undefined' ? (localStorage.getItem('token') || localStorage.getItem('auth-token')) : null;
        if (localToken && typeof document !== 'undefined' && !document.cookie.includes('auth-token=')) {
          document.cookie = `auth-token=${encodeURIComponent(localToken)}; path=/; max-age=604800; SameSite=Lax`;
        }
        const headers = localToken ? { Authorization: `Bearer ${localToken}` } : {};
        const res = await fetch('/api/auth/me', {
          credentials: 'include',
          cache: 'no-store',
          headers,
          signal: controller.signal,
        });
        if (!res.ok) {
          clearStaleSessionAndRedirect();
          return;
        }
        const payload = await res.json();
        if (!payload?.user) {
          clearStaleSessionAndRedirect();
          return;
        }
        if (active) {
          setUser(payload.user);
          setMounted(true);
        }
      } catch (err) {
        clearStaleSessionAndRedirect();
      } finally {
        clearTimeout(authTimer);
      }
    }
    checkAuth();
    return () => {
      active = false;
      clearTimeout(authTimer);
      controller.abort();
    };
  }, [router]);

  useEffect(() => {
    if (!mounted) return;

    const syncPageFromUrl = () => {
      const path = pathname || '';
      
      if (path.includes('/admin/admissions/')) {
        const parts = path.split('/').filter(Boolean);
        setActivePage('admissions');
        setSelectedId(parts[parts.length - 1]);
      } 
      else if (path.includes('/admin/cctv-masterclass')) setActivePage('cctv-masterclass');
      else if (path.includes('/admin/quotes')) setActivePage('quotes');
      else if (path.includes('/admin/customers')) setActivePage('technicians');
      else if (path.includes('/admin/leads')) setActivePage('leads');
      else if (path.includes('/admin/bookings') || path.includes('/admin/service-requests')) setActivePage('service-requests');
      else if (path.includes('/admin/apartments')) setActivePage('apartments');
      else if (path.includes('/admin/projects') || path.includes('/admin/jobs')) setActivePage('jobs');
      else if (path.includes('/admin/amc')) setActivePage('amc');
      else if (path.includes('/admin/cancellations')) setActivePage('cancellations');
      else if (path.includes('/admin/services')) setActivePage('services');
      else if (path.includes('/admin/catalog')) setActivePage('catalog');
      else if (path.includes('/admin/inventory')) setActivePage('inventory');
      else if (path.includes('/admin/cctv-pricing')) setActivePage('cctv-pricing');
      else if (path.includes('/admin/expenses')) setActivePage('expenses');
      else if (path.includes('/admin/allowances')) setActivePage('allowances');
      else if (path.includes('/admin/tracking')) setActivePage('tracking');
      else if (path.includes('/admin/attendance')) setActivePage('attendance');
      else if (path.includes('/admin/tech-performance') || path.includes('/admin/performance')) setActivePage('tech-performance');
      else if (path.includes('/admin/requests') || path.includes('/admin/completion-requests')) setActivePage('requests');
      else if (path.includes('/admin/worksheets')) setActivePage('worksheets');
      else if (path.includes('/admin/employees') || path.includes('/admin/members')) setActivePage('members');
      else if (path.includes('/admin/kyc-approvals') || path.includes('/admin/kyc')) setActivePage('kyc-approvals');
      else if (path.includes('/admin/reviews')) setActivePage('reviews');
      else if (path.includes('/admin/penalties')) setActivePage('penalties');
      else if (path.includes('/admin/careers')) setActivePage('careers');
      else if (path.includes('/admin/applications') || path.includes('/admin/admissions')) setActivePage('admissions');
      else if (path.includes('/admin/students') || path.includes('/admin/student-profiles')) setActivePage('student-profiles');
      else if (path.includes('/admin/admission-payments')) setActivePage('admission-payments');
      else if (path.includes('/admin/assignments') || path.includes('/admin/course-assignment')) setActivePage('course-assignment');
      else if (path.includes('/admin/admission-analytics')) setActivePage('admission-analytics');
      else if (path.includes('/admin/analytics-main')) setActivePage('analytics-main');
      else if (path.includes('/admin/analytics-members')) setActivePage('analytics-members');
      else if (path.includes('/admin/analytics-skills')) setActivePage('analytics-skills');
      else if (path.includes('/admin/analytics') || path.includes('/admin/reports')) setActivePage('reports');
      else if (path.includes('/admin/payments') || path.includes('/admin/finance')) setActivePage('payments');
      else if (path.includes('/admin/addresses')) setActivePage('addresses');
      else if (path.includes('/admin/notifications')) setActivePage('notifications');
      else if (path.includes('/admin/system-monitor')) setActivePage('system-monitor');
      else if (path.includes('/admin/settings')) setActivePage('settings');
      else if (path === '/admin' || path === '/admin/') setActivePage('dashboard');
    };

    syncPageFromUrl();
  }, [mounted, pathname]);

  useEffect(() => {
    if (!mounted) return;

    const fetchNotificationsCount = async () => {
      try {
        const [notifRes, expRes] = await Promise.allSettled([
          apiFetch("/api/v2/notifications"),
          apiFetch("/api/v2/admin/expenses?status=pending"),
        ]);
        if (notifRes?.status === "fulfilled" && notifRes.value) {
          const p = notifRes.value.payload || notifRes.value;
          const list = p.data ?? p ?? [];
          setNotifCount(Array.isArray(list) ? list.filter(n => !n.isRead).length : 0);
        }
        if (expRes?.status === "fulfilled" && expRes.value) {
          const eList = expRes.value.data ?? expRes.value.payload?.data ?? [];
          setPendingExpensesCount(Array.isArray(eList) ? eList.length : 0);
        }
      } catch (err) {
        console.error("Failed to fetch notification/expense count:", err.message);
      }
    };

    fetchNotificationsCount();
    const interval = setInterval(fetchNotificationsCount, 8000); // refresh every 8s
    return () => clearInterval(interval);
  }, [mounted, activePage]);

  if (!mounted) return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#f1f5f9", color: "#475569", gap: 12 }}>
      <div style={{ width: 32, height: 32, border: "3px solid #cbd5e1", borderTopColor: "#4f46e5", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <div style={{ fontSize: 15, fontWeight: 600 }}>Loading TechBes Admin…</div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );

  const logout = async () => {
    document.cookie = "auth-token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  };

  const PAGE_TO_ROUTE = {
    dashboard: '/admin',
    technicians: '/admin/customers',
    leads: '/admin/leads',
    quotes: '/admin/quotes',
    apartments: '/admin/apartments',
    'service-requests': '/admin/bookings',
    jobs: '/admin/projects',
    amc: '/admin/amc',
    cancellations: '/admin/cancellations',
    services: '/admin/services',
    catalog: '/admin/catalog',
    inventory: '/admin/inventory',
    'cctv-pricing': '/admin/cctv-pricing',
    expenses: '/admin/expenses',
    allowances: '/admin/allowances',
    tracking: '/admin/tracking',
    attendance: '/admin/attendance',
    'tech-performance': '/admin/tech-performance',
    requests: '/admin/requests',
    worksheets: '/admin/worksheets',
    members: '/admin/employees',
    'kyc-approvals': '/admin/kyc-approvals',
    reviews: '/admin/reviews',
    penalties: '/admin/penalties',
    careers: '/admin/careers',
    admissions: '/admin/applications',
    'student-profiles': '/admin/students',
    'admission-payments': '/admin/admission-payments',
    'course-assignment': '/admin/assignments',
    'admission-analytics': '/admin/admission-analytics',
    'cctv-masterclass': '/admin/cctv-masterclass',
    'analytics-main': '/admin/analytics-main',
    'analytics-members': '/admin/analytics-members',
    'analytics-skills': '/admin/analytics-skills',
    payments: '/admin/payments',
    reports: '/admin/reports',
    addresses: '/admin/addresses',
    notifications: '/admin/notifications',
    'system-monitor': '/admin/system-monitor',
    settings: '/admin/settings',
  };

  const navigate = (page) => {
    setActivePage(page);
    const newPath = PAGE_TO_ROUTE[page] || '/admin';
    router.push(newPath);
  };

  const pages = {
    dashboard: <DashboardPage onNavigate={navigate} />,
    members: <EmployeeManagementPage />,
    technicians: <CustomerManagementPage />,
    leads: <CustomersPage />,
    jobs: <ProjectsPage />,
    "service-requests": <ServiceRequestsPage />,
    expenses: <TechnicianExpensesPage />,
    allowances: <AllowancesPage />,
    cancellations: <CancellationsPage />,
    "tech-performance": <TechPerformancePage />,
    penalties: <PenaltiesPage />,
    requests: <RequestsPage />,
    reviews: <ReviewsPage />,
    services: <ServicesPage />,
    addresses: <AddressesPage />,
    payments: <PaymentsPage />,
    admissions: <AdmissionsPage selectedId={selectedId} onSelect={(id) => { setSelectedId(id); try { window.history.pushState({}, '', `/admin/admissions/${id}`); } catch(e){} }} />,
    "student-profiles": <StudentProfilesPage onView={(id) => { setSelectedId(id); navigate('admissions'); }} />,
    "admission-payments": <AdmissionPaymentsPage onView={(id) => { setSelectedId(id); navigate('admissions'); }} />,
    "course-assignment": <CourseAssignmentPage />,
    "admission-analytics": <AdmissionAnalyticsPage />,
    tracking: <TrackingPage />,
    attendance: <AttendancePage />,
    notifications: <NotificationsPage />,
    reports: <AnalyticsPage />,
    worksheets: <WorksheetsPage />,
    "analytics-main": <MainSiteAnalyticsDashboard />,
    "analytics-members": <DomainAnalyticsPage domain="members.techbes.co.in" title="Members Portal Analytics" />,
    "analytics-skills": <DomainAnalyticsPage domain="skills.techbes.co.in" title="Skills Portal Analytics" />,
    "kyc-approvals": <KycApprovalsPage />,
    "system-monitor": <SystemMonitorPage />,
    settings: <SettingsPage />,
    catalog: <CategoryManagementPage />,
    inventory: <InventoryManagementPage />,
    "cctv-pricing": <CctvPricingManagementPage />,
    amc: <AmcManagementPage />,
    "cctv-masterclass": <CctvMasterclassPage />,
    quotes: <QuoteRequestsPage />,
    apartments: <ApartmentManagementPage />,
    careers: <CareersPage />,
  };

class PageErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("[Admin Page Error Boundary]:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 32, maxWidth: 600, margin: "40px auto", background: "#ffffff", borderRadius: 16, border: "1px solid #fee2e2", boxShadow: "0 10px 15px -3px rgba(0,0,0,0.05)", textAlign: "center" }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>⚠️</div>
          <h3 style={{ fontSize: 18, fontWeight: 750, color: "#991b1b", margin: "0 0 8px" }}>
            Something went wrong while loading this section
          </h3>
          <p style={{ fontSize: 13, color: "#64748b", margin: "0 0 20px" }}>
            {this.state.error?.message || "An unexpected error occurred while rendering the page component."}
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, error: null })}
              style={{ padding: "8px 18px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#f8fafc", color: "#334155", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{ padding: "8px 18px", borderRadius: 10, border: "none", background: "#6366f1", color: "#ffffff", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

  return (
    <div style={{ display: "flex", height: "100vh", background: "#f1f5f9", fontFamily: "'Geist', 'DM Sans', system-ui, sans-serif" }}>
      <Sidebar 
        active={activePage} 
        setActive={navigate}
        collapsed={collapsed} 
        setCollapsed={setCollapsed} 
        user={user} 
        onLogout={logout} 
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        pendingExpensesCount={pendingExpensesCount}
      />
      
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <ToastProvider>
          <TopNavbar 
            page={activePage} 
            notifCount={notifCount} 
            user={user} 
            onLogout={logout} 
            onNotifClick={() => navigate("notifications")}
            onMenuClick={() => setMobileOpen(true)}
          />
          
          <main key={refreshKey} style={{ flex: 1, overflowY: "auto", padding: "24px" }}>
            <div style={{ maxWidth: "1400px", margin: "0 auto" }}>
              <PageErrorBoundary key={activePage}>
                {pages[activePage] || pages.dashboard}
              </PageErrorBoundary>
            </div>
          </main>
        </ToastProvider>
      </div>
    </div>
  );
}
