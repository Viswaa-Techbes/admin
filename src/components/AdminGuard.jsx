"use client";
import { useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from 'next/navigation';

export default function AdminGuard({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (!loading) return;
    const timeout = setTimeout(() => {
      router.replace('/login');
    }, 8000);
    return () => clearTimeout(timeout);
  }, [loading, router]);

  if (loading) return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9', color: '#475569', gap: 12 }}>
      <div style={{ fontSize: 15, fontWeight: 600 }}>Checking authentication…</div>
    </div>
  );
  if (!user) return null;
  return <>{children}</>;
}
