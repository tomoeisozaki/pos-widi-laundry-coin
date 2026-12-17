import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { api } from './api/client';
import { homeForRole, resolveRole } from './lib/authRole';
import { clearActiveStaff, readActiveStaff, saveActiveStaff } from './lib/activeStaff';
import AppShell from './components/AppShell';
import ProtectedRoute from './components/ProtectedRoute';
import AsistenAIPage from './pages/AsistenAIPage';
import InvoicePage from './pages/InvoicePage';
import KasirPage from './pages/KasirPage';
import LaporanPage from './pages/LaporanPage';
import LoginPage from './pages/LoginPage';
import PelangganPage from './pages/PelangganPage';
import PengaturanPage from './pages/PengaturanPage';
import StatusPage from './pages/StatusPage';

const KASIR_ONLY = ['kasir'];
const OWNER_ONLY = ['owner'];
const STAFF_FETCH_TIMEOUT_MS = 30_000;

function isRecoveryRedirect() {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const search = new URLSearchParams(window.location.search);
  return hash.get('type') === 'recovery' || search.get('type') === 'recovery';
}

function mapSupabaseUser(sbUser) {
  if (!sbUser) return null;
  return {
    id: sbUser.id,
    email: sbUser.email,
    name: sbUser.user_metadata?.name || sbUser.email?.split('@')[0] || 'Kasir',
    role: resolveRole(sbUser)
  };
}

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [recoveryMode, setRecoveryMode] = useState(isRecoveryRedirect);
  const [staffList, setStaffList] = useState([]);
  const [activeStaff, setActiveStaff] = useState(readActiveStaff);
  const [staffPickerOpen, setStaffPickerOpen] = useState(false);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffLoadError, setStaffLoadError] = useState(null);
  const [staffReloadKey, setStaffReloadKey] = useState(0);

  function chooseStaff(staff) {
    const next = { id: staff.id, name: staff.name, code: staff.id };
    setActiveStaff(next);
    saveActiveStaff(next);
    setStaffPickerOpen(false);
  }

  useEffect(() => {
    if (session?.user?.role !== 'kasir') {
      setStaffList([]);
      setStaffPickerOpen(false);
      setActiveStaff(null);
      setStaffLoading(false);
      setStaffLoadError(null);
      return undefined;
    }
    let alive = true;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), STAFF_FETCH_TIMEOUT_MS);
    setStaffLoading(true);
    setStaffLoadError(null);
    api.getSettings({ signal: controller.signal })
      .then((res) => {
        if (!alive) return;
        const list = res.data.staff || [];
        setStaffList(list);
        const saved = readActiveStaff();
        const matched = saved && list.find((s) => s.id === saved.id);
        if (matched) {
          // Same login session (e.g. page refresh): keep the chosen identity.
          setActiveStaff({ id: matched.id, name: matched.name, code: matched.id });
          setStaffPickerOpen(false);
        } else {
          setActiveStaff(null);
          setStaffPickerOpen(true);
        }
      })
      .catch((error) => {
        if (!alive) return;
        setStaffList([]);
        setActiveStaff(null);
        setStaffLoadError(error?.status ? 'server' : 'connection');
        setStaffPickerOpen(true);
      })
      .finally(() => {
        if (alive) setStaffLoading(false);
      });
    return () => {
      alive = false;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [session?.user?.role, session?.user?.id, staffReloadKey]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: current } }) => {
      setSession(current ? { user: mapSupabaseUser(current.user), token: current.access_token } : null);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      if (event === 'SIGNED_OUT') setRecoveryMode(false);
      setSession(nextSession ? { user: mapSupabaseUser(nextSession.user), token: nextSession.access_token } : null);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  function handleRecoveryDone() {
    setRecoveryMode(false);
    setSession(null);
    setActiveStaff(null);
    setStaffList([]);
    setStaffPickerOpen(false);
  }

  async function handleLogout() {
    try {
      await supabase.auth.signOut();
    } catch {
      // Tetap bersihkan sesi lokal bila revoke token di server gagal.
    }
    clearActiveStaff();
    for (const storage of [localStorage, sessionStorage]) {
      Object.keys(storage)
        .filter((key) => key.startsWith('sb-'))
        .forEach((key) => storage.removeItem(key));
    }
    setSession(null);
    setActiveStaff(null);
    setStaffList([]);
    setStaffPickerOpen(false);
  }

  const home = homeForRole(session?.user?.role);
  const staff = {
    list: staffList,
    active: activeStaff,
    open: staffPickerOpen,
    loading: staffLoading,
    error: staffLoadError,
    select: chooseStaff,
    reload: () => setStaffReloadKey((key) => key + 1)
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            session?.user && !recoveryMode ? (
              <Navigate to={home} replace />
            ) : (
              <LoginPage recovery={recoveryMode} onRecoveryDone={handleRecoveryDone} />
            )
          }
        />

        <Route
          path="/kasir"
          element={
            <ProtectedRoute session={session} authLoading={authLoading} onLogout={handleLogout} staff={staff} allow={KASIR_ONLY}>
              <KasirPage user={session?.user} staff={activeStaff} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/status"
          element={
            <ProtectedRoute session={session} authLoading={authLoading} onLogout={handleLogout} staff={staff} allow={KASIR_ONLY}>
              <StatusPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/invoice"
          element={
            <ProtectedRoute session={session} authLoading={authLoading} onLogout={handleLogout} staff={staff} allow={KASIR_ONLY}>
              <InvoicePage staff={activeStaff} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/invoice/:token"
          element={
            session?.user ? (
              <AppShell user={session.user} onLogout={handleLogout} staff={staff}>
                <InvoicePage staff={activeStaff} />
              </AppShell>
            ) : (
              <InvoicePage isPublicView />
            )
          }
        />
        <Route
          path="/laporan"
          element={
            <ProtectedRoute session={session} authLoading={authLoading} onLogout={handleLogout} staff={staff} allow={OWNER_ONLY}>
              <LaporanPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pelanggan"
          element={
            <ProtectedRoute session={session} authLoading={authLoading} onLogout={handleLogout} staff={staff} allow={OWNER_ONLY}>
              <PelangganPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pengaturan"
          element={
            <ProtectedRoute session={session} authLoading={authLoading} onLogout={handleLogout} staff={staff} allow={OWNER_ONLY}>
              <PengaturanPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/asisten"
          element={
            <ProtectedRoute session={session} authLoading={authLoading} onLogout={handleLogout} staff={staff} allow={OWNER_ONLY}>
              <AsistenAIPage />
            </ProtectedRoute>
          }
        />
        <Route path="/asisten-ai" element={<Navigate to="/asisten" replace />} />

        <Route path="*" element={<Navigate to={session?.user ? home : '/login'} replace />} />
      </Routes>
    </BrowserRouter>
  );
}
