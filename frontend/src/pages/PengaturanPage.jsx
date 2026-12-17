import { useEffect, useState } from 'react';
import { Alert, Col, Form, Modal, Row, Spinner } from 'react-bootstrap';
import { api } from '../api/client';
import { EyeIcon, EyeOffIcon, TrashIcon } from '../components/Icons';
import PasswordStrength from '../components/PasswordStrength';
import { supabase } from '../lib/supabase';
import { PASSWORD_RULES } from '../utils/password';

const PIN_REJECT_MESSAGE = 'PIN Owner salah (wajib 6 digit angka). Perubahan ditolak.';
const PIN_HELP_TEXT =
  'Perubahan tarif, profil toko, dan data karyawan memerlukan verifikasi PIN Owner (6 digit angka) sebelum disimpan.';

function VisibilityToggle({ visible, onToggle, label }) {
  const text = visible ? `Sembunyikan ${label}` : `Lihat ${label}`;
  return (
    <button
      type="button"
      onClick={onToggle}
      className="btn btn-link position-absolute top-50 end-0 translate-middle-y d-flex align-items-center px-2 text-decoration-none"
      style={{ color: 'var(--ocean-primary)', minHeight: '44px' }}
      aria-label={text}
      aria-pressed={visible}
      title={text}
    >
      {visible ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
    </button>
  );
}

export default function PengaturanPage() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [prices, setPrices] = useState({});
  const [sabunPrice, setSabunPrice] = useState('2000');
  const [pelembutPrice, setPelembutPrice] = useState('2000');
  const [storeForm, setStoreForm] = useState({ name: '', shortName: '', address: '', whatsapp: '', terms: '' });

  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState('Kasir');
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffStep, setStaffStep] = useState('form'); // 'form' | 'pin'
  const [staffPin, setStaffPin] = useState('');
  const [showStaffPin, setShowStaffPin] = useState(false);
  const [staffError, setStaffError] = useState('');
  const [staffSaving, setStaffSaving] = useState(false);

  const [currentEmail, setCurrentEmail] = useState('');
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailForm, setEmailForm] = useState({ email: '', password: '' });
  const [showEmailPassword, setShowEmailPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailNotice, setEmailNotice] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);

  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdForm, setPwdForm] = useState({ old: '', next: '', confirm: '' });
  const [showPwd, setShowPwd] = useState({ old: false, next: false, confirm: false });
  const [pwdError, setPwdError] = useState('');
  const [pwdNotice, setPwdNotice] = useState('');
  const [pwdResetNotice, setPwdResetNotice] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  const [ownerPinOpen, setOwnerPinOpen] = useState(false);
  const [pinStep, setPinStep] = useState('verify'); // 'verify' | 'new' | 'recover'
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [recoverForm, setRecoverForm] = useState({ password: '', newPin: '' });
  const [showOwnerPin, setShowOwnerPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [showConfirmPin, setShowConfirmPin] = useState(false);
  const [showRecoverPassword, setShowRecoverPassword] = useState(false);
  const [showRecoverPin, setShowRecoverPin] = useState(false);
  const [ownerPinError, setOwnerPinError] = useState('');
  const [ownerPinNotice, setOwnerPinNotice] = useState('');
  const [ownerPinSaving, setOwnerPinSaving] = useState(false);

  const [pinModal, setPinModal] = useState(null); // null | 'prices' | 'delete'
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinMode, setPinMode] = useState('verify'); // 'verify' | 'reset'
  const [resetForm, setResetForm] = useState({ password: '', newPin: '' });
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showResetPin, setShowResetPin] = useState(false);
  const [pinNotice, setPinNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await api.getSettings();
        const data = res.data;
        setSettings(data);
        const priceMap = {};
        data.services.forEach((s) => {
          priceMap[s.id] = String(s.price);
        });
        setPrices(priceMap);
        setSabunPrice(String(data.addons.sabun));
        setPelembutPrice(String(data.addons.pelembut));
        setStoreForm(data.store);
      } catch (err) {
        setError(err.message || 'Gagal memuat pengaturan.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setCurrentEmail(data?.user?.email || ''));
  }, []);

  function openPinModal(action, target = null) {
    setFeedback({ type: '', text: '' });
    setDeleteTarget(target);
    setPin('');
    setPinError('');
    setPinNotice('');
    setPinMode('verify');
    setResetForm({ password: '', newPin: '' });
    setShowResetPassword(false);
    setShowResetPin(false);
    setPinModal(action);
  }

  function closePinModal() {
    setPinModal(null);
    setDeleteTarget(null);
    setPin('');
    setPinError('');
    setPinNotice('');
    setPinMode('verify');
    setResetForm({ password: '', newPin: '' });
    setShowResetPassword(false);
    setShowResetPin(false);
  }

  function handleSavePrices(e) {
    e.preventDefault();
    openPinModal('prices');
  }

  function openStaffModal() {
    setStaffName('');
    setStaffRole('Kasir');
    setStaffPin('');
    setShowStaffPin(false);
    setStaffError('');
    setStaffStep('form');
    setStaffModalOpen(true);
  }

  function closeStaffModal() {
    if (staffSaving) return;
    setStaffModalOpen(false);
    setStaffPin('');
    setStaffError('');
    setStaffStep('form');
  }

  function handleStaffNext(e) {
    e.preventDefault();
    setStaffError('');
    if (!staffName.trim()) {
      setStaffError('Nama karyawan wajib diisi.');
      return;
    }
    setStaffPin('');
    setStaffStep('pin');
  }

  async function handleSaveStaff(e) {
    e.preventDefault();
    setStaffError('');
    if (staffPin.length !== 6) {
      setStaffError(PIN_REJECT_MESSAGE);
      return;
    }
    setStaffSaving(true);
    try {
      const res = await api.createStaff({ pin: staffPin, name: staffName.trim(), role: staffRole });
      // Muat ulang dari server agar daftar yang tampil benar-benar yang tersimpan.
      const fresh = await api.getSettings();
      setSettings(fresh.data);
      setStaffModalOpen(false);
      setStaffStep('form');
      setStaffPin('');
      setFeedback({
        type: 'success',
        text: `Karyawan ${res.data.name} (${res.data.id}) berhasil ditambahkan.`
      });
    } catch (err) {
      setStaffError(err.status === 403 ? PIN_REJECT_MESSAGE : err.message || 'Gagal menambahkan karyawan.');
    } finally {
      setStaffSaving(false);
    }
  }

  function openEmailModal() {
    setEmailForm({ email: '', password: '' });
    setShowEmailPassword(false);
    setEmailError('');
    setEmailNotice('');
    setEmailModalOpen(true);
  }

  function closeEmailModal() {
    if (emailSaving) return;
    setEmailModalOpen(false);
    setEmailError('');
    setEmailNotice('');
  }

  async function handleUpdateEmail(e) {
    e.preventDefault();
    setEmailError('');
    setEmailNotice('');
    const nextEmail = emailForm.email.trim();
    if (!/^\S+@\S+\.\S+$/.test(nextEmail)) {
      setEmailError('Masukkan alamat email yang valid.');
      return;
    }
    if (!emailForm.password) {
      setEmailError('Kata sandi akun Owner wajib diisi.');
      return;
    }
    setEmailSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) throw new Error('Sesi login tidak ditemukan. Silakan login ulang.');
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: emailForm.password
      });
      if (signInError) {
        setEmailError('Kata sandi akun Owner salah.');
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({ email: nextEmail });
      if (updateError) throw updateError;
      setEmailForm({ email: '', password: '' });
      setEmailNotice(
        'Permintaan perubahan email dikirim. Konfirmasi lewat tautan di kotak masuk email lama dan email baru sebelum berlaku.'
      );
    } catch (err) {
      setEmailError(err.message || 'Gagal memperbarui email.');
    } finally {
      setEmailSaving(false);
    }
  }

  function openPwdModal() {
    setPwdForm({ old: '', next: '', confirm: '' });
    setShowPwd({ old: false, next: false, confirm: false });
    setPwdError('');
    setPwdNotice('');
    setPwdResetNotice('');
    setPwdModalOpen(true);
  }

  function closePwdModal() {
    if (pwdSaving) return;
    setPwdModalOpen(false);
    setPwdError('');
    setPwdNotice('');
    setPwdResetNotice('');
  }

  async function handleSendPasswordReset() {
    setPwdError('');
    setPwdNotice('');
    setPwdResetNotice('');
    const userEmail = currentEmail || (await supabase.auth.getUser()).data?.user?.email;
    if (!userEmail) {
      setPwdError('Email akun Owner tidak ditemukan. Silakan login ulang.');
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(userEmail, {
      redirectTo: `${window.location.origin}/login`
    });
    if (error) {
      setPwdError(error.message || 'Gagal mengirim tautan pemulihan kata sandi.');
      return;
    }
    setPwdResetNotice(`Tautan pemulihan kata sandi telah dikirim ke ${userEmail}. Periksa kotak masuk atau folder spam.`);
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwdError('');
    setPwdNotice('');
    if (!pwdForm.old) {
      setPwdError('Kata sandi lama wajib diisi.');
      return;
    }
    const unmet = PASSWORD_RULES.filter((rule) => !rule.test(pwdForm.next));
    if (unmet.length > 0) {
      setPwdError(`Kata sandi baru belum memenuhi syarat: ${unmet.map((rule) => rule.label.toLowerCase()).join(', ')}.`);
      return;
    }
    if (pwdForm.next !== pwdForm.confirm) {
      setPwdError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    setPwdSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) throw new Error('Sesi login tidak ditemukan. Silakan login ulang.');
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: pwdForm.old
      });
      if (signInError) {
        setPwdError('Kata sandi lama salah.');
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({ password: pwdForm.next });
      if (updateError) throw updateError;
      setPwdForm({ old: '', next: '', confirm: '' });
      setPwdNotice('Kata sandi berhasil diperbarui.');
    } catch (err) {
      setPwdError(err.message || 'Gagal memperbarui kata sandi.');
    } finally {
      setPwdSaving(false);
    }
  }

  function openOwnerPinModal() {
    setPinStep('verify');
    setOldPin('');
    setNewPin('');
    setConfirmPin('');
    setRecoverForm({ password: '', newPin: '' });
    setShowOwnerPin(false);
    setShowNewPin(false);
    setShowConfirmPin(false);
    setShowRecoverPassword(false);
    setShowRecoverPin(false);
    setOwnerPinError('');
    setOwnerPinNotice('');
    setOwnerPinOpen(true);
  }

  function closeOwnerPinModal() {
    if (ownerPinSaving) return;
    setOwnerPinOpen(false);
    setOwnerPinError('');
    setOwnerPinNotice('');
  }

  async function handleVerifyOldPin(e) {
    e.preventDefault();
    setOwnerPinError('');
    setOwnerPinNotice('');
    if (!/^\d{6}$/.test(oldPin)) {
      setOwnerPinError('PIN lama wajib 6 digit angka.');
      return;
    }
    setOwnerPinSaving(true);
    try {
      await api.verifyOwnerPin(oldPin);
      setPinStep('new');
    } catch (err) {
      setOwnerPinError(err.status === 403 ? 'PIN lama salah.' : err.message || 'Gagal memverifikasi PIN lama.');
    } finally {
      setOwnerPinSaving(false);
    }
  }

  async function handleSaveOwnerPin(e) {
    e.preventDefault();
    setOwnerPinError('');
    setOwnerPinNotice('');
    if (!/^\d{6}$/.test(newPin)) {
      setOwnerPinError('PIN baru wajib 6 digit angka.');
      return;
    }
    if (newPin !== confirmPin) {
      setOwnerPinError('Konfirmasi PIN baru tidak cocok.');
      return;
    }
    setOwnerPinSaving(true);
    try {
      await api.updateOwnerPin({ oldPin, newPin });
      setNewPin('');
      setConfirmPin('');
      setOldPin('');
      setPinStep('verify');
      setOwnerPinNotice('PIN Owner berhasil diperbarui.');
    } catch (err) {
      setOwnerPinError(err.status === 401 ? 'PIN lama salah.' : err.message || 'Gagal memperbarui PIN Owner.');
    } finally {
      setOwnerPinSaving(false);
    }
  }

  async function handleRecoverPin(e) {
    e.preventDefault();
    setOwnerPinError('');
    setOwnerPinNotice('');
    if (!recoverForm.password) {
      setOwnerPinError('Kata sandi akun Owner wajib diisi.');
      return;
    }
    if (!/^\d{6}$/.test(recoverForm.newPin)) {
      setOwnerPinError('PIN baru wajib 6 digit angka.');
      return;
    }
    setOwnerPinSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) throw new Error('Sesi login tidak ditemukan. Silakan login ulang.');
      await api.resetOwnerPin({ email: user.email, password: recoverForm.password, newPin: recoverForm.newPin });
      setRecoverForm({ password: '', newPin: '' });
      setPinStep('verify');
      setOwnerPinNotice('PIN Owner baru berhasil disimpan. Gunakan PIN baru untuk verifikasi.');
    } catch (err) {
      setOwnerPinError(err.message || 'Gagal menyetel ulang PIN Owner.');
    } finally {
      setOwnerPinSaving(false);
    }
  }

  async function handleConfirmPin(e) {
    e.preventDefault();
    if (pin.length !== 6) {
      setPinError(PIN_REJECT_MESSAGE);
      return;
    }
    setSaving(true);
    setPinError('');
    try {
      if (pinModal === 'prices') {
        const payload = {
          pin,
          services: settings.services.map((s) => ({ id: s.id, price: Number(prices[s.id]) })),
          addons: { sabun: Number(sabunPrice), pelembut: Number(pelembutPrice) },
          store: storeForm
        };
        const res = await api.updateSettings(payload);
        setSettings(res.data);
        setFeedback({ type: 'success', text: 'Tarif layanan dan profil toko berhasil diperbarui.' });
      } else if (pinModal === 'delete') {
        await api.deleteStaff(deleteTarget.id, pin);
        // Muat ulang dari server agar daftar karyawan mencerminkan data terbaru.
        const fresh = await api.getSettings();
        setSettings(fresh.data);
        setFeedback({
          type: 'success',
          text: `Karyawan ${deleteTarget.name} (${deleteTarget.id}) berhasil dihapus.`
        });
      }
      closePinModal();
    } catch (err) {
      if ([400, 401, 403].includes(err.status)) {
        setPin('');
        setPinError(PIN_REJECT_MESSAGE);
      } else {
        setPinError(err.message || 'Gagal menyimpan perubahan.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleResetPin(e) {
    e.preventDefault();
    if (!resetForm.password) {
      setPinError('Kata sandi akun Owner wajib diisi.');
      return;
    }
    if (!/^\d{6}$/.test(resetForm.newPin)) {
      setPinError('PIN baru wajib 6 digit angka.');
      return;
    }
    setSaving(true);
    setPinError('');
    setPinNotice('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) throw new Error('Sesi login tidak ditemukan. Silakan login ulang.');
      await api.resetOwnerPin({
        email: user.email,
        password: resetForm.password,
        newPin: resetForm.newPin
      });
      setPinMode('verify');
      setPin('');
      setResetForm({ password: '', newPin: '' });
      setPinNotice('PIN Owner baru berhasil disimpan. Gunakan PIN baru untuk menyimpan perubahan.');
    } catch (err) {
      setPinError(err.message || 'Gagal menyetel ulang PIN Owner.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="widi-card widi-loading">
        <Spinner animation="border" role="status" />
      </div>
    );
  }

  if (error) return <Alert variant="danger">{error}</Alert>;

  return (
    <div className="widi-fade-in">
      <div className="mb-4">
        <div className="widi-breadcrumb">WIDI LAUNDRY / PENGATURAN</div>
        <h1 className="widi-page-title">Pengaturan Tarif &amp; Toko</h1>
        <div className="widi-subtitle">
          Perubahan tarif, profil toko, dan data karyawan memerlukan verifikasi PIN Owner (6 digit angka) sebelum disimpan.
        </div>
      </div>

      {feedback.text && (
        <Alert variant={feedback.type} dismissible onClose={() => setFeedback({ type: '', text: '' })}>
          {feedback.text}
        </Alert>
      )}



      <Row className="g-4 align-items-stretch">
        <Col lg={7}>
          <section className="widi-card h-100 d-flex flex-column">
            <h2 className="h6 fw-bold mb-3">Tarif Layanan &amp; Informasi Nota</h2>
            <Form onSubmit={handleSavePrices}>
              <Row className="g-3 mb-3">
                {settings.services.map((svc) => (
                  <Col sm={6} key={svc.id}>
                    <Form.Group controlId={`price-${svc.id}`}>
                      <Form.Label className="small fw-semibold">
                        {svc.name} ({svc.coins_per_machine} koin)
                      </Form.Label>
                      <Form.Control
                        type="number"
                        min="1000"
                        step="500"
                        className="widi-input"
                        value={prices[svc.id] ?? ''}
                        onChange={(e) => setPrices((p) => ({ ...p, [svc.id]: e.target.value }))}
                      />
                    </Form.Group>
                  </Col>
                ))}
                <Col sm={6}>
                  <Form.Group controlId="price-sabun">
                    <Form.Label className="small fw-semibold">Sabun (per sachet)</Form.Label>
                    <Form.Control
                      type="number"
                      min="0"
                      step="500"
                      className="widi-input"
                      value={sabunPrice}
                      onChange={(e) => setSabunPrice(e.target.value)}
                    />
                  </Form.Group>
                </Col>
                <Col sm={6}>
                  <Form.Group controlId="price-pelembut">
                    <Form.Label className="small fw-semibold">Pelembut (per sachet)</Form.Label>
                    <Form.Control
                      type="number"
                      min="0"
                      step="500"
                      className="widi-input"
                      value={pelembutPrice}
                      onChange={(e) => setPelembutPrice(e.target.value)}
                    />
                  </Form.Group>
                </Col>
              </Row>

              <hr style={{ borderColor: 'var(--border-subtle)' }} />

              <Row className="g-3 mb-3">
                <Col sm={6}>
                  <Form.Group controlId="store-name">
                    <Form.Label className="small fw-semibold">Nama Toko</Form.Label>
                    <Form.Control
                      type="text"
                      className="widi-input"
                      value={storeForm.name}
                      onChange={(e) => setStoreForm((s) => ({ ...s, name: e.target.value }))}
                    />
                  </Form.Group>
                </Col>
                <Col sm={6}>
                  <Form.Group controlId="store-wa">
                    <Form.Label className="small fw-semibold">WhatsApp Toko</Form.Label>
                    <Form.Control
                      type="text"
                      className="widi-input"
                      value={storeForm.whatsapp}
                      onChange={(e) => setStoreForm((s) => ({ ...s, whatsapp: e.target.value }))}
                    />
                  </Form.Group>
                </Col>
                <Col xs={12}>
                  <Form.Group controlId="store-address">
                    <Form.Label className="small fw-semibold">Alamat Toko</Form.Label>
                    <Form.Control
                      type="text"
                      className="widi-input"
                      value={storeForm.address}
                      onChange={(e) => setStoreForm((s) => ({ ...s, address: e.target.value }))}
                    />
                  </Form.Group>
                </Col>
                <Col xs={12}>
                  <Form.Group controlId="store-terms">
                    <Form.Label className="small fw-semibold">Syarat &amp; Ketentuan Nota</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={2}
                      className="widi-input"
                      value={storeForm.terms}
                      onChange={(e) => setStoreForm((s) => ({ ...s, terms: e.target.value }))}
                    />
                  </Form.Group>
                </Col>
              </Row>

              <button type="submit" disabled={saving} className="btn-widi-primary">
                {saving ? 'Menyimpan...' : 'Simpan Tarif & Profil Toko'}
              </button>
            </Form>
          </section>
        </Col>

        <Col lg={5}>
          <div className="d-flex flex-column gap-4 h-100">
            <section className="widi-card d-flex flex-column">
              <h2 className="h6 fw-bold mb-3">Karyawan ({settings.staff.length})</h2>
              <ul className="list-unstyled d-flex flex-column gap-2 mb-4">
                {settings.staff.map((st) => (
                  <li
                    key={st.id}
                    className="widi-subtle-box py-2 px-3 d-flex justify-content-between align-items-center"
                  >
                    <div>
                      <div className="fw-semibold small">{st.name}</div>
                      <div className="small" style={{ color: 'var(--text-muted)' }}>
                        {st.id}
                      </div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="widi-badge widi-badge--ocean">{st.role}</span>
                      <button
                        type="button"
                        className="btn-widi-outline py-1 px-2 small d-inline-flex align-items-center gap-1"
                        disabled={saving}
                        onClick={() => openPinModal('delete', st)}
                      >
                        <TrashIcon size={14} />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <button type="button" className="btn-widi-primary w-100 mt-auto" onClick={openStaffModal}>
                + Tambah Karyawan
              </button>
            </section>

            <section className="widi-card mt-auto">
              <h2 className="h6 fw-bold mb-3">Pengaturan Akun</h2>

              <div className="widi-subtle-box p-3 mb-2">
                <div className="fw-semibold small mb-1">Email Akun Owner</div>
                <div className="small mb-2" style={{ color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                  {currentEmail || '-'}
                </div>
                <button type="button" className="btn-widi-outline w-100" onClick={openEmailModal}>
                  Perbarui Email
                </button>
              </div>

              <div className="widi-subtle-box p-3 mb-2">
                <div className="fw-semibold small mb-1">Kata Sandi</div>
                <div className="small mb-2" style={{ color: 'var(--text-muted)' }}>
                  Ganti kata sandi akun Owner secara berkala.
                </div>
                <button type="button" className="btn-widi-outline w-100" onClick={openPwdModal}>
                  Perbarui Kata Sandi
                </button>
              </div>

              <div className="widi-subtle-box p-3">
                <div className="fw-semibold small mb-1">PIN Owner</div>
                <div className="small mb-2" style={{ color: 'var(--text-muted)' }}>
                  PIN 6 digit untuk menyimpan tarif dan mengelola karyawan.
                </div>
                <button type="button" className="btn-widi-outline w-100" onClick={openOwnerPinModal}>
                  Perbarui PIN
                </button>
              </div>
            </section>
          </div>
        </Col>
      </Row>

      <Modal
        show={staffModalOpen}
        onHide={closeStaffModal}
        centered
        backdrop="static"
        keyboard={!staffSaving}
      >
        <Modal.Header closeButton={!staffSaving}>
          <Modal.Title className="h6 fw-bold mb-0">
            {staffStep === 'pin' ? 'Verifikasi PIN Owner' : 'Tambah Karyawan'}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={staffStep === 'pin' ? handleSaveStaff : handleStaffNext} noValidate>
          <Modal.Body>
            {staffError && (
              <Alert variant="danger" className="py-2 small">
                {staffError}
              </Alert>
            )}
            {staffStep === 'pin' ? (
              <>
                <p className="small" style={{ color: 'var(--text-muted)' }}>
                  Masukkan PIN Owner 6 digit untuk menyimpan karyawan {staffName.trim()}.
                </p>
                <Form.Group controlId="staff-pin">
                  <Form.Label className="small fw-semibold">PIN Owner</Form.Label>
                  <div className="position-relative">
                    <Form.Control
                      type={showStaffPin ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={6}
                      className="widi-input pe-5"
                      value={staffPin}
                      onChange={(e) => setStaffPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      autoFocus
                    />
                    <VisibilityToggle
                      visible={showStaffPin}
                      label="PIN Owner"
                      onToggle={() => setShowStaffPin((prev) => !prev)}
                    />
                  </div>
                </Form.Group>
              </>
            ) : (
              <>
                <Form.Group className="mb-2" controlId="staff-name">
                  <Form.Label className="small fw-semibold">Nama Karyawan</Form.Label>
                  <Form.Control
                    type="text"
                    className="widi-input"
                    placeholder="Contoh: Raka"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    autoFocus
                  />
                </Form.Group>
                <Form.Group controlId="staff-role">
                  <Form.Label className="small fw-semibold">Peran</Form.Label>
                  <Form.Select
                    className="widi-input"
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value)}
                  >
                    <option value="Kasir">Kasir</option>
                  </Form.Select>
                </Form.Group>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            {staffStep === 'pin' ? (
              <button
                type="button"
                className="btn-widi-outline"
                disabled={staffSaving}
                onClick={() => {
                  setStaffError('');
                  setStaffPin('');
                  setStaffStep('form');
                }}
              >
                Kembali
              </button>
            ) : (
              <button type="button" className="btn-widi-outline" disabled={staffSaving} onClick={closeStaffModal}>
                Batal
              </button>
            )}
            <button type="submit" className="btn-widi-primary" disabled={staffSaving}>
              {staffSaving ? 'Menyimpan...' : 'Simpan Karyawan'}
            </button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal
        show={emailModalOpen}
        onHide={closeEmailModal}
        centered
        backdrop="static"
        keyboard={!emailSaving}
        className="widi-account-modal"
      >
        <Modal.Header closeButton={!emailSaving}>
          <Modal.Title className="widi-modal-title">Perbarui Email</Modal.Title>
          <p className="widi-modal-subtitle">
            Masukkan email baru dan kata sandi akun Owner untuk konfirmasi.
          </p>
        </Modal.Header>
        <Form onSubmit={handleUpdateEmail} noValidate>
          <Modal.Body>
            <p className="small mb-3" style={{ color: 'var(--text-muted)', wordBreak: 'break-all' }}>
              Email saat ini: <span className="fw-semibold">{currentEmail || '-'}</span>
            </p>
            {emailNotice && (
              <Alert variant="success" className="py-2 small">
                {emailNotice}
              </Alert>
            )}
            {emailError && (
              <Alert variant="danger" className="py-2 small">
                {emailError}
              </Alert>
            )}
            <Form.Group className="mb-2" controlId="account-new-email">
              <Form.Label className="small fw-semibold">Email Baru</Form.Label>
              <Form.Control
                type="email"
                className="widi-input"
                value={emailForm.email}
                onChange={(e) => setEmailForm((f) => ({ ...f, email: e.target.value }))}
                autoFocus
              />
            </Form.Group>
            <Form.Group controlId="account-email-password">
              <Form.Label className="small fw-semibold">Kata Sandi Akun Owner</Form.Label>
              <div className="position-relative">
                <Form.Control
                  type={showEmailPassword ? 'text' : 'password'}
                  className="widi-input pe-5"
                  value={emailForm.password}
                  onChange={(e) => setEmailForm((f) => ({ ...f, password: e.target.value }))}
                  autoComplete="current-password"
                />
                <VisibilityToggle
                  visible={showEmailPassword}
                  label="kata sandi akun Owner"
                  onToggle={() => setShowEmailPassword((prev) => !prev)}
                />
              </div>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <button type="submit" className="btn-widi-primary" disabled={emailSaving}>
              {emailSaving ? 'Menyimpan...' : 'Simpan Email'}
            </button>
            <button
              type="button"
              className="widi-modal-cancel"
              disabled={emailSaving}
              onClick={closeEmailModal}
            >
              Batal
            </button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal
        show={pwdModalOpen}
        onHide={closePwdModal}
        centered
        backdrop="static"
        keyboard={!pwdSaving}
        className="widi-account-modal"
      >
        <Modal.Header closeButton={!pwdSaving}>
          <Modal.Title className="widi-modal-title">Perbarui Kata Sandi</Modal.Title>
          <p className="widi-modal-subtitle">
            Verifikasi kata sandi lama, lalu tentukan kata sandi baru.
          </p>
        </Modal.Header>
        <Form onSubmit={handleChangePassword} noValidate>
          <Modal.Body>
            {pwdNotice && (
              <Alert variant="success" className="py-2 small">
                {pwdNotice}
              </Alert>
            )}
            {pwdResetNotice && (
              <Alert variant="success" className="py-2 small">
                {pwdResetNotice}
              </Alert>
            )}
            {pwdError && (
              <Alert variant="danger" className="py-2 small">
                {pwdError}
              </Alert>
            )}
            <Form.Group className="mb-2" controlId="pwd-old">
              <Form.Label className="small fw-semibold">Kata Sandi Lama</Form.Label>
              <div className="position-relative">
                <Form.Control
                  type={showPwd.old ? 'text' : 'password'}
                  className="widi-input pe-5"
                  value={pwdForm.old}
                  onChange={(e) => setPwdForm((f) => ({ ...f, old: e.target.value }))}
                  autoComplete="current-password"
                  autoFocus
                />
                <VisibilityToggle
                  visible={showPwd.old}
                  label="kata sandi lama"
                  onToggle={() => setShowPwd((s) => ({ ...s, old: !s.old }))}
                />
              </div>
              <button
                type="button"
                className="btn btn-link btn-sm p-0 mt-2 text-decoration-none"
                onClick={handleSendPasswordReset}
              >
                Lupa kata sandi?
              </button>
            </Form.Group>
            <Form.Group className="mb-2" controlId="pwd-new">
              <Form.Label className="small fw-semibold">Kata Sandi Baru</Form.Label>
              <div className="position-relative">
                <Form.Control
                  type={showPwd.next ? 'text' : 'password'}
                  className="widi-input pe-5"
                  placeholder="Minimal 8 karakter"
                  value={pwdForm.next}
                  onChange={(e) => setPwdForm((f) => ({ ...f, next: e.target.value }))}
                  autoComplete="new-password"
                />
                <VisibilityToggle
                  visible={showPwd.next}
                  label="kata sandi baru"
                  onToggle={() => setShowPwd((s) => ({ ...s, next: !s.next }))}
                />
              </div>
              <PasswordStrength value={pwdForm.next} />
            </Form.Group>
            <Form.Group controlId="pwd-confirm">
              <Form.Label className="small fw-semibold">Konfirmasi Kata Sandi Baru</Form.Label>
              <div className="position-relative">
                <Form.Control
                  type={showPwd.confirm ? 'text' : 'password'}
                  className="widi-input pe-5"
                  value={pwdForm.confirm}
                  onChange={(e) => setPwdForm((f) => ({ ...f, confirm: e.target.value }))}
                  autoComplete="new-password"
                />
                <VisibilityToggle
                  visible={showPwd.confirm}
                  label="konfirmasi kata sandi baru"
                  onToggle={() => setShowPwd((s) => ({ ...s, confirm: !s.confirm }))}
                />
              </div>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <button type="submit" className="btn-widi-primary" disabled={pwdSaving}>
              {pwdSaving ? 'Menyimpan...' : 'Simpan Kata Sandi'}
            </button>
            <button
              type="button"
              className="widi-modal-cancel"
              disabled={pwdSaving}
              onClick={closePwdModal}
            >
              Batal
            </button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal
        show={ownerPinOpen}
        onHide={closeOwnerPinModal}
        centered
        backdrop="static"
        keyboard={!ownerPinSaving}
        className="widi-account-modal"
      >
        <Modal.Header closeButton={!ownerPinSaving}>
          <Modal.Title className="widi-modal-title">
            {pinStep === 'verify' ? 'Perbarui PIN' : pinStep === 'recover' ? 'Lupa PIN Owner' : 'Buat PIN Baru'}
          </Modal.Title>
          <p className="widi-modal-subtitle">
            {pinStep === 'verify'
              ? 'Masukkan PIN Owner 6 digit yang berlaku saat ini untuk membuat PIN baru'
              : pinStep === 'recover'
                ? 'Verifikasi kata sandi akun Owner, lalu tentukan PIN Owner baru.'
                : 'PIN lama terverifikasi. Tentukan PIN Owner baru (6 digit angka).'}
          </p>
        </Modal.Header>
        <Form
          onSubmit={pinStep === 'verify' ? handleVerifyOldPin : pinStep === 'recover' ? handleRecoverPin : handleSaveOwnerPin}
          noValidate
        >
          <Modal.Body>
            {ownerPinNotice && (
              <Alert variant="success" className="py-2 small">
                {ownerPinNotice}
              </Alert>
            )}
            {ownerPinError && (
              <Alert variant="danger" className="py-2 small">
                {ownerPinError}
              </Alert>
            )}

            {pinStep === 'verify' && (
              <>
                <Form.Group controlId="owner-old-pin">
                  <Form.Label className="small fw-semibold">PIN Lama</Form.Label>
                  <div className="position-relative">
                    <Form.Control
                      type={showOwnerPin ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={6}
                      className="widi-input pe-5"
                      value={oldPin}
                      onChange={(e) => setOldPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      autoFocus
                    />
                    <VisibilityToggle
                      visible={showOwnerPin}
                      label="PIN lama"
                      onToggle={() => setShowOwnerPin((prev) => !prev)}
                    />
                  </div>
                </Form.Group>
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 mt-2 text-decoration-none"
                  disabled={ownerPinSaving}
                  onClick={() => {
                    setOwnerPinError('');
                    setPinStep('recover');
                  }}
                >
                  Lupa PIN?
                </button>
              </>
            )}

            {pinStep === 'new' && (
              <>
                <Form.Group className="mb-2" controlId="owner-new-pin">
                  <Form.Label className="small fw-semibold">PIN Baru</Form.Label>
                  <div className="position-relative">
                    <Form.Control
                      type={showNewPin ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={6}
                      className="widi-input pe-5"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      autoFocus
                    />
                    <VisibilityToggle
                      visible={showNewPin}
                      label="PIN baru"
                      onToggle={() => setShowNewPin((prev) => !prev)}
                    />
                  </div>
                </Form.Group>
                <Form.Group controlId="owner-confirm-pin">
                  <Form.Label className="small fw-semibold">Konfirmasi PIN Baru</Form.Label>
                  <div className="position-relative">
                    <Form.Control
                      type={showConfirmPin ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={6}
                      className="widi-input pe-5"
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                    <VisibilityToggle
                      visible={showConfirmPin}
                      label="konfirmasi PIN baru"
                      onToggle={() => setShowConfirmPin((prev) => !prev)}
                    />
                  </div>
                </Form.Group>
              </>
            )}

            {pinStep === 'recover' && (
              <>
                <Form.Group className="mb-2" controlId="owner-recover-password">
                  <Form.Label className="small fw-semibold">Kata Sandi Akun Owner</Form.Label>
                  <div className="position-relative">
                    <Form.Control
                      type={showRecoverPassword ? 'text' : 'password'}
                      className="widi-input pe-5"
                      value={recoverForm.password}
                      onChange={(e) => setRecoverForm((f) => ({ ...f, password: e.target.value }))}
                      autoComplete="current-password"
                      autoFocus
                    />
                    <VisibilityToggle
                      visible={showRecoverPassword}
                      label="kata sandi akun Owner"
                      onToggle={() => setShowRecoverPassword((prev) => !prev)}
                    />
                  </div>
                </Form.Group>
                <Form.Group controlId="owner-recover-pin">
                  <Form.Label className="small fw-semibold">PIN Baru</Form.Label>
                  <div className="position-relative">
                    <Form.Control
                      type={showRecoverPin ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={6}
                      className="widi-input pe-5"
                      value={recoverForm.newPin}
                      onChange={(e) =>
                        setRecoverForm((f) => ({ ...f, newPin: e.target.value.replace(/\D/g, '').slice(0, 6) }))
                      }
                    />
                    <VisibilityToggle
                      visible={showRecoverPin}
                      label="PIN baru"
                      onToggle={() => setShowRecoverPin((prev) => !prev)}
                    />
                  </div>
                </Form.Group>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            {pinStep === 'verify' ? (
              <>
                <button type="submit" className="btn-widi-primary" disabled={ownerPinSaving}>
                  {ownerPinSaving ? 'Memeriksa...' : 'Lanjutkan'}
                </button>
                <button
                  type="button"
                  className="widi-modal-cancel"
                  disabled={ownerPinSaving}
                  onClick={closeOwnerPinModal}
                >
                  Batal
                </button>
              </>
            ) : (
              <>
                <button type="submit" className="btn-widi-primary" disabled={ownerPinSaving}>
                  {ownerPinSaving ? 'Menyimpan...' : 'Simpan PIN Baru'}
                </button>
                <button
                  type="button"
                  className="widi-modal-cancel"
                  disabled={ownerPinSaving}
                  onClick={() => {
                    setOwnerPinError('');
                    setPinStep('verify');
                  }}
                >
                  Kembali
                </button>
              </>
            )}
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal
        show={Boolean(pinModal)}
        onHide={() => {
          if (!saving) closePinModal();
        }}
        centered
        backdrop="static"
        keyboard={!saving}
      >
        <Modal.Header closeButton={!saving}>
          <Modal.Title className="h6 fw-bold mb-0">
            {pinMode === 'reset' ? 'Atur Ulang PIN Owner' : 'Verifikasi PIN Owner'}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={pinMode === 'reset' ? handleResetPin : handleConfirmPin}>
          <Modal.Body>
            {pinMode === 'reset' ? (
              <>
                <p className="small" style={{ color: 'var(--text-muted)' }}>
                  Verifikasi kata sandi akun Owner yang sedang login, lalu tentukan PIN Owner baru.
                </p>
                {pinError && (
                  <Alert variant="danger" className="py-2 small">
                    {pinError}
                  </Alert>
                )}
                <Form.Group controlId="owner-password" className="mb-3">
                  <Form.Label className="small fw-semibold">Kata sandi akun Owner</Form.Label>
                  <div className="position-relative">
                    <Form.Control
                      type={showResetPassword ? 'text' : 'password'}
                      className="widi-input pe-5"
                      value={resetForm.password}
                      onChange={(e) => setResetForm((f) => ({ ...f, password: e.target.value }))}
                      autoComplete="current-password"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((prev) => !prev)}
                      className="btn btn-link position-absolute top-50 end-0 translate-middle-y d-flex align-items-center px-2 text-decoration-none"
                      style={{ color: 'var(--ocean-primary)', minHeight: '44px' }}
                      aria-label={showResetPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      aria-pressed={showResetPassword}
                      title={showResetPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    >
                      {showResetPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                    </button>
                  </div>
                </Form.Group>
                <Form.Group controlId="owner-new-pin">
                  <Form.Label className="small fw-semibold">PIN Baru</Form.Label>
                  <div className="position-relative">
                    <Form.Control
                      type={showResetPin ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={6}
                      className="widi-input pe-5"
                      value={resetForm.newPin}
                      onChange={(e) =>
                        setResetForm((f) => ({ ...f, newPin: e.target.value.replace(/\D/g, '').slice(0, 6) }))
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPin((prev) => !prev)}
                      className="btn btn-link position-absolute top-50 end-0 translate-middle-y d-flex align-items-center px-2 text-decoration-none"
                      style={{ color: 'var(--ocean-primary)', minHeight: '44px' }}
                      aria-label={showResetPin ? 'Sembunyikan PIN baru' : 'Lihat PIN baru'}
                      aria-pressed={showResetPin}
                      title={showResetPin ? 'Sembunyikan PIN baru' : 'Lihat PIN baru'}
                    >
                      {showResetPin ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                    </button>
                  </div>
                </Form.Group>
              </>
            ) : (
              <>
                <p className="small" style={{ color: 'var(--text-muted)' }}>
                  {PIN_HELP_TEXT}
                </p>
                {pinModal === 'delete' && deleteTarget && (
                  <div className="small fw-semibold mb-2">
                    Karyawan yang dihapus: {deleteTarget.name} ({deleteTarget.id})
                  </div>
                )}
                {pinNotice && (
                  <Alert variant="success" className="py-2 small">
                    {pinNotice}
                  </Alert>
                )}
                {pinError && (
                  <Alert variant="danger" className="py-2 small">
                    {pinError}
                  </Alert>
                )}
                <Form.Group controlId="owner-pin">
                  <Form.Label className="small fw-semibold">PIN Owner</Form.Label>
                  <Form.Control
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={6}
                    className="widi-input"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    autoFocus
                  />
                </Form.Group>
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 mt-2 text-decoration-none"
                  disabled={saving}
                  onClick={() => {
                    setPinError('');
                    setPinNotice('');
                    setPinMode('reset');
                  }}
                >
                  Lupa PIN?
                </button>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            {pinMode === 'reset' ? (
              <>
                <button
                  type="button"
                  className="btn-widi-outline"
                  disabled={saving}
                  onClick={() => {
                    setPinError('');
                    setPinMode('verify');
                  }}
                >
                  Kembali
                </button>
                <button type="submit" className="btn-widi-primary" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan PIN Baru'}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn-widi-outline" disabled={saving} onClick={closePinModal}>
                  Batal
                </button>
                <button type="submit" className="btn-widi-primary" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Konfirmasi & Simpan'}
                </button>
              </>
            )}
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
