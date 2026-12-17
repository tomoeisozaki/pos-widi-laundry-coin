import { useEffect, useRef, useState } from 'react';
import { Container, Modal } from 'react-bootstrap';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BrandShirtIcon, ChartBarIcon, MenuIcon, ReceiptIcon, WasherIcon } from './Icons';
import FloatingAIChat from './FloatingAIChat';
import { homeForRole } from '../lib/authRole';

const NAV_BY_ROLE = {
  kasir: [
    { to: '/kasir', label: 'Kasir', icon: WasherIcon },
    { to: '/status', label: 'Status', icon: WasherIcon },
    { to: '/invoice', label: 'Invoice', icon: ReceiptIcon }
  ],
  owner: [
    { to: '/laporan', label: 'Laporan', icon: ChartBarIcon },
    { to: '/pelanggan', label: 'Pelanggan' },
    { to: '/pengaturan', label: 'Pengaturan' }
  ]
};

export default function AppShell({ user, onLogout, staff, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const navItems = NAV_BY_ROLE[user?.role] || NAV_BY_ROLE.kasir;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    function handleKey(e) {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        triggerRef.current?.focus();
      }
    }
    function handleClickOutside(e) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target)
      ) {
        setMobileOpen(false);
      }
    }
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [mobileOpen]);

  async function handleLogoutClick() {
    await onLogout();
    navigate('/login');
  }

  return (
    <div className={`min-vh-100 d-flex flex-column widi-app-shell${aiOpen ? ' is-ai-open' : ''}`}>
      <header className={`widi-navbar no-print${staff?.open ? ' widi-navbar--staff-picker' : ''}`}>
        <Container fluid="xl" className="py-2 px-3 px-md-4 position-relative">
          <div className="d-flex align-items-center justify-content-between gap-3">
            <Link to={homeForRole(user?.role)} className="d-flex align-items-center gap-2 text-decoration-none">
              <span className="widi-brand-mark">
                <BrandShirtIcon size={22} />
              </span>
              <div>
                <div className="fw-bold" style={{ color: 'var(--text-primary)', lineHeight: 1.2 }}>
                  Widi Laundry
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Sistem kasir laundry
                </div>
              </div>
            </Link>

            <nav aria-label="Navigasi utama" className="d-none d-lg-flex align-items-center gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `widi-nav-link${isActive ? ' is-active' : ''}`}
                >
                  {item.label}
                </NavLink>
              ))}

              {user?.role === 'kasir' && (
                <span className="widi-badge widi-badge--ocean ms-2">
                  Kasir: {staff?.active ? `${staff.active.name} (${staff.active.code})` : 'Belum dipilih'}
                </span>
              )}

              <button
                type="button"
                onClick={handleLogoutClick}
                className="widi-nav-link text-danger border-0 bg-transparent"
              >
                Keluar
              </button>
            </nav>

            <button
              ref={triggerRef}
              type="button"
              className="btn-widi-outline d-lg-none px-3"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-popover"
              aria-label="Buka menu navigasi"
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              <MenuIcon size={20} />
              <span className="small fw-semibold">Menu</span>
            </button>
          </div>

          {mobileOpen && (
            <nav
              ref={popoverRef}
              id="mobile-nav-popover"
              aria-label="Navigasi seluler"
              className="widi-mobile-popover d-lg-none"
            >
              <div className="d-flex flex-column gap-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) => `widi-nav-link w-100${isActive ? ' is-active' : ''}`}
                    >
                      {Icon && <Icon size={17} />}
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
                <hr className="my-1" style={{ borderColor: 'var(--border-subtle)' }} />
                {user?.role === 'kasir' && (
                  <span className="widi-badge widi-badge--ocean my-1">
                    Kasir: {staff?.active ? `${staff.active.name} (${staff.active.code})` : 'Belum dipilih'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleLogoutClick}
                  className="widi-nav-link w-100 text-start text-danger"
                >
                  Keluar ({user?.name || 'Kasir'})
                </button>
              </div>
            </nav>
          )}
        </Container>
      </header>

      <main className="flex-grow-1 py-3 py-md-4 no-print">
        <Container fluid="xl" className="px-3 px-md-4">
          {children}
        </Container>
      </main>
      <FloatingAIChat open={aiOpen} onOpenChange={setAiOpen} user={user} />

      <footer className="py-3 px-3 px-md-4 no-print" style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
        <Container fluid="xl">
          <span>&copy; 2026 Widi Laundry Coin Gatsu &middot; Sistem kasir &amp; operasional</span>
        </Container>
      </footer>

      {user?.role === 'kasir' && (
        <Modal
          show={Boolean(staff?.open)}
          onHide={() => {}}
          backdrop="static"
          keyboard={false}
          centered
          aria-labelledby="staff-picker-title"
        >
          <Modal.Header className="border-0 pb-0">
            <Modal.Title id="staff-picker-title" className="h6 fw-bold mb-0">
              Siapa kasir yang bertugas hari ini?
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {staff?.loading ? (
              <div className="small" style={{ color: 'var(--text-muted)' }}>Memuat daftar karyawan...</div>
            ) : staff?.error ? (
              <div className="d-flex flex-column gap-3">
                <p className="small mb-0" role="alert" style={{ color: 'var(--text-muted)' }}>
                  {staff.error === 'connection'
                    ? 'Gagal terhubung ke server. Server mungkin sedang memulai ulang (tunggu ±30 detik).'
                    : 'Gagal memuat daftar karyawan. Silakan coba lagi.'}
                </p>
                <div className="d-flex flex-column gap-2">
                  <button type="button" onClick={staff.reload} className="btn-widi-primary">
                    Coba Muat Ulang
                  </button>
                  <button type="button" onClick={handleLogoutClick} className="btn btn-outline-danger">
                    Keluar
                  </button>
                </div>
              </div>
            ) : staff?.list?.length ? (
              <>
                <p className="small mb-3" style={{ color: 'var(--text-muted)' }}>
                  Identitas ini dicatat pada setiap nota dan struk 58 mm. Pilih sekali per login; untuk
                  ganti petugas, klik <strong>Keluar</strong> lalu login kembali.
                </p>
                <div className="d-flex flex-column gap-2">
                  {staff.list.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => staff.select(item)}
                      className="btn-widi-outline justify-content-between"
                    >
                      <span>
                        {item.name} ({item.id})
                      </span>
                      <span className="small" style={{ color: 'var(--text-muted)' }}>
                        {item.role}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="d-flex flex-column gap-3">
                <div className="small" style={{ color: 'var(--text-muted)' }}>
                  Belum ada karyawan terdaftar. Minta owner menambahkannya di Pengaturan.
                </div>
                <div className="d-flex flex-column gap-2">
                  <button type="button" onClick={staff.reload} className="btn-widi-primary">
                    Muat Ulang
                  </button>
                  <button type="button" onClick={handleLogoutClick} className="btn btn-outline-danger">
                    Keluar
                  </button>
                </div>
              </div>
            )}
          </Modal.Body>
        </Modal>
      )}
    </div>
  );
}
