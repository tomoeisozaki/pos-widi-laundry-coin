import { useEffect, useState } from 'react';
import { Alert, Form, Modal } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { homeForRole, resolveRole } from '../lib/authRole';
import { clearActiveStaff } from '../lib/activeStaff';
import PasswordStrength from '../components/PasswordStrength';
import { BrandShirtIcon, ChartBarIcon, EyeIcon, EyeOffIcon, LockIcon, ReceiptIcon, WasherIcon } from '../components/Icons';
import { PASSWORD_RULES } from '../utils/password';

const RESET_SENT_MESSAGE =
  'Tautan pengaturan ulang kata sandi telah dikirim ke email Anda. Silakan periksa kotak masuk atau folder spam.';

function isRecoveryUrl() {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const search = new URLSearchParams(window.location.search);
  return hash.get('type') === 'recovery' || search.get('type') === 'recovery';
}

export default function LoginPage({ recovery: recoveryFromApp = false, onRecoveryDone }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const [isRecovering, setIsRecovering] = useState(() => recoveryFromApp || isRecoveryUrl());
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [recoveryError, setRecoveryError] = useState('');
  const [recoveryLoading, setRecoveryLoading] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    if (recoveryFromApp) setIsRecovering(true);
  }, [recoveryFromApp]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovering(true);
        setRecoveryError('');
        setNotice('');
        window.history.replaceState(null, '', window.location.pathname);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  function openForgotModal() {
    setResetEmail(identifier.includes('@') ? identifier.trim() : '');
    setResetError('');
    setResetSent(false);
    setForgotOpen(true);
  }

  function closeForgotModal() {
    if (resetLoading) return;
    setForgotOpen(false);
    setResetError('');
    setResetSent(false);
  }

  async function handleResetRequest(e) {
    e.preventDefault();
    setResetError('');
    const email = resetEmail.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setResetError('Masukkan alamat email yang valid.');
      return;
    }
    setResetLoading(true);
    try {
      const { error: resetAuthError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + '/login'
      });
      if (resetAuthError) throw resetAuthError;
      setResetSent(true);
    } catch (err) {
      setResetError(err.message || 'Gagal mengirim tautan pengaturan ulang kata sandi.');
    } finally {
      setResetLoading(false);
    }
  }

  async function handleUpdatePassword(e) {
    e.preventDefault();
    setRecoveryError('');
    if (!newPassword || !confirmPassword) {
      setRecoveryError('Kata sandi baru dan konfirmasi wajib diisi.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setRecoveryError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    const unmet = PASSWORD_RULES.filter((rule) => !rule.test(newPassword));
    if (unmet.length > 0) {
      setRecoveryError(`Kata sandi belum memenuhi syarat: ${unmet.map((rule) => rule.label.toLowerCase()).join(', ')}.`);
      return;
    }
    setRecoveryLoading(true);
    try {
      const { error: updateAuthError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateAuthError) throw updateAuthError;
      try {
        await supabase.auth.signOut();
      } catch {
        // Sesi lokal tetap dibersihkan di bawah agar pengguna kembali ke form login.
      }
      for (const storage of [localStorage, sessionStorage]) {
        Object.keys(storage)
          .filter((key) => key.startsWith('sb-'))
          .forEach((key) => storage.removeItem(key));
      }
      clearActiveStaff();
      window.history.replaceState(null, '', window.location.pathname);
      setNewPassword('');
      setConfirmPassword('');
      setIsRecovering(false);
      setNotice('Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru.');
      onRecoveryDone?.();
    } catch (err) {
      setRecoveryError(err.message || 'Gagal memperbarui kata sandi.');
    } finally {
      setRecoveryLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!identifier.trim() || !password) {
      setError('Email dan kata sandi wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      // Setiap login baru wajib memilih ulang identitas kasir.
      clearActiveStaff();
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: identifier.trim(),
        password
      });
      if (authError) throw authError;
      navigate(homeForRole(resolveRole(data.user)));
    } catch (err) {
      setError(err.message || 'Gagal masuk ke dashboard.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="widi-login-shell">
      <aside className="widi-login-hero">
        <div className="d-flex align-items-center gap-3 position-relative" style={{ zIndex: 1 }}>
          <span className="widi-brand-mark widi-brand-mark--translucent">
            <BrandShirtIcon size={22} />
          </span>
          <div>
            <div className="fw-bold fs-5">Widi Laundry</div>
            <div style={{ fontSize: '0.84rem', color: '#D6EAF1' }}>Clean care, made simple.</div>
          </div>
        </div>

        <div className="my-4 position-relative" style={{ zIndex: 1 }}>
          <div
            className="text-uppercase fw-semibold mb-2"
            style={{ fontSize: '0.75rem', letterSpacing: '0.14em', color: '#C7E0E9' }}
          >
            LAUNDRY MANAGEMENT SYSTEM
          </div>
          <h1 style={{ fontSize: 'clamp(2.1rem, 3.6vw, 3.1rem)', fontWeight: 700, lineHeight: 1.12 }}>
            Urus laundry jadi lebih <span className="widi-login-serif fw-normal">mudah.</span>
          </h1>
          <p className="mt-3 mb-4" style={{ color: '#E4F0F5', maxWidth: '420px', fontSize: '0.98rem' }}>
            Kelola pesanan koin, pantau proses cucian, dan lihat laporan usaha dalam satu tempat.
          </p>

          <div className="d-flex flex-column gap-3 mt-4">
            <div className="d-flex align-items-center gap-3">
              <span className="widi-brand-mark widi-brand-mark--translucent">
                <ReceiptIcon size={18} />
              </span>
              <div>
                <div className="fw-semibold">Kasir lebih praktis</div>
                <div style={{ fontSize: '0.85rem', color: '#C7E0E9' }}>
                  Hitung mesin otomatis (maks 8 kg/mesin) dan catat pembayaran.
                </div>
              </div>
            </div>
            <div className="d-flex align-items-center gap-3">
              <span className="widi-brand-mark widi-brand-mark--translucent">
                <WasherIcon size={18} />
              </span>
              <div>
                <div className="fw-semibold">Status selalu terpantau</div>
                <div style={{ fontSize: '0.85rem', color: '#C7E0E9' }}>
                  Lacak setiap tahap pengerjaan hingga siap diambil pelanggan.
                </div>
              </div>
            </div>
            <div className="d-flex align-items-center gap-3">
              <span className="widi-brand-mark widi-brand-mark--translucent">
                <ChartBarIcon size={18} />
              </span>
              <div>
                <div className="fw-semibold">Laporan lebih jelas</div>
                <div style={{ fontSize: '0.85rem', color: '#C7E0E9' }}>
                  Pantau pendapatan harian, metode bayar, dan ekspor CSV.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="position-relative" style={{ zIndex: 1, fontSize: '0.82rem', color: '#C7E0E9' }}>
          &copy; 2026 Widi Laundry Coin Gatsu &middot; Sistem kasir &amp; operasional
        </div>
      </aside>

      <main className="widi-login-form-pane">
        <div className="widi-login-card">
          <div className="d-flex d-lg-none align-items-center gap-2 mb-4">
            <span className="widi-brand-mark">
              <BrandShirtIcon size={20} />
            </span>
            <span className="fw-bold fs-5">Widi Laundry</span>
          </div>

          {isRecovering ? (
            <>
              <div
                className="text-uppercase fw-bold mb-1"
                style={{ fontSize: '0.75rem', letterSpacing: '0.1em', color: 'var(--ocean-primary)' }}
              >
                PEMULIHAN AKUN
              </div>
              <h1 className="h2 fw-bold mb-1">Atur ulang kata sandi</h1>
              <p className="mb-4" style={{ color: 'var(--text-muted)', fontSize: '0.94rem' }}>
                Masukkan kata sandi baru untuk akun Widi Laundry Anda.
              </p>

              {recoveryError && (
                <Alert variant="danger" className="py-2 small">
                  {recoveryError}
                </Alert>
              )}

              <Form onSubmit={handleUpdatePassword} noValidate>
                <Form.Group className="mb-3" controlId="recovery-new-password">
                  <Form.Label className="fw-semibold small">Kata sandi baru</Form.Label>
                  <div className="position-relative">
                    <span className="widi-input-icon" aria-hidden="true">
                      <LockIcon size={17} />
                    </span>
                    <Form.Control
                      type={showNewPassword ? 'text' : 'password'}
                      className="widi-input has-icon pe-5"
                      placeholder="Minimal 8 karakter"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      className="btn btn-link position-absolute top-50 end-0 translate-middle-y d-flex align-items-center px-2 text-decoration-none"
                      style={{ color: 'var(--ocean-primary)', minHeight: '44px' }}
                      aria-label={showNewPassword ? 'Sembunyikan kata sandi baru' : 'Lihat kata sandi baru'}
                      aria-pressed={showNewPassword}
                      title={showNewPassword ? 'Sembunyikan kata sandi baru' : 'Lihat kata sandi baru'}
                    >
                      {showNewPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                    </button>
                  </div>

                  <PasswordStrength value={newPassword} />
                </Form.Group>

                <Form.Group className="mb-4" controlId="recovery-confirm-password">
                  <Form.Label className="fw-semibold small">Konfirmasi kata sandi baru</Form.Label>
                  <div className="position-relative">
                    <span className="widi-input-icon" aria-hidden="true">
                      <LockIcon size={17} />
                    </span>
                    <Form.Control
                      type={showConfirmPassword ? 'text' : 'password'}
                      className="widi-input has-icon pe-5"
                      placeholder="Ulangi kata sandi baru"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="btn btn-link position-absolute top-50 end-0 translate-middle-y d-flex align-items-center px-2 text-decoration-none"
                      style={{ color: 'var(--ocean-primary)', minHeight: '44px' }}
                      aria-label={
                        showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Lihat konfirmasi kata sandi'
                      }
                      aria-pressed={showConfirmPassword}
                      title={
                        showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Lihat konfirmasi kata sandi'
                      }
                    >
                      {showConfirmPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                    </button>
                  </div>
                </Form.Group>

                <button type="submit" disabled={recoveryLoading} className="btn-widi-primary w-100">
                  <span>{recoveryLoading ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}</span>
                </button>
              </Form>
            </>
          ) : (
            <>
              <div
                className="text-uppercase fw-bold mb-1"
                style={{ fontSize: '0.75rem', letterSpacing: '0.1em', color: 'var(--ocean-primary)' }}
              >
                SELAMAT DATANG KEMBALI
              </div>
              <h1 className="h2 fw-bold mb-1">Masuk ke akun Anda</h1>
              <p className="mb-4" style={{ color: 'var(--text-muted)', fontSize: '0.94rem' }}>
                Silakan masuk untuk melanjutkan ke dashboard Widi Laundry.
              </p>

              {notice && (
                <Alert variant="success" className="widi-auth-success py-2 small">
                  {notice}
                </Alert>
              )}

              {error && (
                <Alert variant="danger" className="py-2 small">
                  {error}
                </Alert>
              )}

              <Form onSubmit={handleSubmit} noValidate>
                <Form.Group className="mb-3" controlId="login-identifier">
                  <Form.Label className="fw-semibold small">Email</Form.Label>
                  <div className="position-relative">
                    <span className="widi-input-icon" aria-hidden="true">@</span>
                    <Form.Control
                      type="email"
                      className="widi-input has-icon"
                      placeholder="Masukkan email"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      autoComplete="username"
                    />
                  </div>
                </Form.Group>

                <Form.Group className="mb-3" controlId="login-password">
                  <Form.Label className="fw-semibold small">Kata sandi</Form.Label>
                  <div className="position-relative">
                    <span className="widi-input-icon" aria-hidden="true">
                      <LockIcon size={17} />
                    </span>
                    <Form.Control
                      type={showPassword ? 'text' : 'password'}
                      className="widi-input has-icon pe-5"
                      placeholder="Masukkan kata sandi"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="btn btn-link position-absolute top-50 end-0 translate-middle-y d-flex align-items-center px-2 text-decoration-none"
                      style={{ color: 'var(--ocean-primary)', minHeight: '44px' }}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      aria-pressed={showPassword}
                      title={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    >
                      {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                    </button>
                  </div>
                </Form.Group>

                <div className="mb-4 d-flex align-items-center justify-content-between gap-2 flex-wrap">
                  <Form.Check
                    id="login-remember"
                    type="checkbox"
                    label="Ingat saya"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="small"
                  />
                  <button type="button" className="widi-auth-link" onClick={openForgotModal}>
                    Lupa kata sandi?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-widi-primary w-100"
                >
                  <span>{loading ? 'Memproses...' : 'Masuk ke Dashboard'}</span>
                  {!loading && <span aria-hidden="true" style={{ fontSize: '1.1rem', lineHeight: 1 }}>↗</span>}
                </button>
              </Form>
            </>
          )}

          <div className="text-center mt-4">
            <div className="small fw-medium" style={{ color: 'var(--text-muted)' }}>
              Akses dashboard Widi Laundry Coin Gatsu
            </div>
          </div>
        </div>
      </main>

      <Modal show={forgotOpen} onHide={closeForgotModal} centered contentClassName="widi-auth-modal">
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="h5 fw-bold">Lupa kata sandi?</Modal.Title>
        </Modal.Header>
        <Modal.Body className="pt-2">
          {resetSent ? (
            <>
              <Alert variant="success" className="widi-auth-success small mb-3">
                {RESET_SENT_MESSAGE}
              </Alert>
              <button type="button" className="btn-widi-primary w-100" onClick={closeForgotModal}>
                Kembali ke Login
              </button>
            </>
          ) : (
            <>
              <p className="small mb-3" style={{ color: 'var(--text-muted)' }}>
                Masukkan email terdaftar. Kami akan mengirim tautan untuk mengatur ulang kata sandi Anda.
              </p>
              {resetError && (
                <Alert variant="danger" className="py-2 small">
                  {resetError}
                </Alert>
              )}
              <Form onSubmit={handleResetRequest} noValidate>
                <Form.Group className="mb-3" controlId="reset-email">
                  <Form.Label className="fw-semibold small">Email terdaftar</Form.Label>
                  <Form.Control
                    type="email"
                    className="widi-input"
                    placeholder="nama@email.com"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    autoComplete="email"
                  />
                </Form.Group>
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn-widi-outline flex-fill"
                    onClick={closeForgotModal}
                    disabled={resetLoading}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn-widi-primary flex-fill" disabled={resetLoading}>
                    {resetLoading ? 'Mengirim...' : 'Kirim Tautan'}
                  </button>
                </div>
              </Form>
            </>
          )}
        </Modal.Body>
      </Modal>
    </div>
  );
}
