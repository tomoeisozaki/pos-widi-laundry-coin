import { useCallback, useEffect, useState } from 'react';
import { Alert, Col, Form, Modal, Row, Spinner } from 'react-bootstrap';
import { api } from '../api/client';
import { EditIcon, TrashIcon } from '../components/Icons';

const SEGMENTS = ['Keluarga pasien', 'Ibu rumah tangga', 'Anak kos'];

export default function PelangganPage() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState({ type: '', text: '' });

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [segment, setSegment] = useState('Keluarga pasien');
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formMsg, setFormMsg] = useState({ type: '', text: '' });

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', phone: '', segment: 'Keluarga pasien', consent: false });
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadCustomers = useCallback(async (q = '') => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getCustomers(q);
      setCustomers(res.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar pelanggan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => loadCustomers(search), 200);
    return () => clearTimeout(timer);
  }, [search, loadCustomers]);

  async function handleAddCustomer(e) {
    e.preventDefault();
    setFormMsg({ type: '', text: '' });
    setSaving(true);
    try {
      await api.createCustomer({ name, phone, segment, consent });
      setFormMsg({ type: 'success', text: 'Data pelanggan berhasil disimpan.' });
      setName('');
      setPhone('');
      setConsent(false);
      await loadCustomers(search);
    } catch (err) {
      setFormMsg({ type: 'danger', text: err.message || 'Gagal menyimpan pelanggan.' });
    } finally {
      setSaving(false);
    }
  }

  function openEdit(customer) {
    setEditTarget(customer);
    setEditForm({
      name: customer.name,
      phone: customer.phone || '',
      segment: customer.segment || 'Keluarga pasien',
      consent: Boolean(customer.consent)
    });
    setEditError('');
    setActionMsg({ type: '', text: '' });
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    setEditError('');
    const trimmedPhone = editForm.phone.trim();
    if (editForm.consent && !trimmedPhone) {
      setEditError('Nomor WhatsApp wajib diisi jika persetujuan kontak dicentang.');
      return;
    }
    if (!editForm.consent && trimmedPhone) {
      setEditError('Persetujuan pelanggan wajib dicentang untuk menyimpan nomor WhatsApp.');
      return;
    }

    setSavingEdit(true);
    try {
      const res = await api.updateCustomer(editTarget.id, { ...editForm, phone: trimmedPhone });
      setCustomers((prev) => prev.map((c) => (c.id === editTarget.id ? res.data : c)));
      setEditTarget(null);
      setActionMsg({ type: 'success', text: `Data ${res.data.name} berhasil diperbarui.` });
    } catch (err) {
      setEditError(err.message || 'Gagal memperbarui data pelanggan.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteCustomer() {
    if (!deleteTarget) return;
    setDeleteError('');
    setDeleting(true);
    try {
      await api.deleteCustomer(deleteTarget.id);
      setCustomers((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setActionMsg({ type: 'success', text: `Data ${deleteTarget.name} berhasil dihapus.` });
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err.message || 'Gagal menghapus data pelanggan.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <div className="mb-4">
        <div className="widi-breadcrumb">WIDI LAUNDRY / PELANGGAN</div>
        <h1 className="widi-page-title">Data Pelanggan</h1>
        <div className="widi-subtitle">
          Nomor WhatsApp hanya disimpan apabila pelanggan menyetujui pencatatan kontak.
        </div>
      </div>

      <Row className="g-4 align-items-start">
        <Col lg={4}>
          <section className="widi-card">
            <h2 className="h6 fw-bold mb-3">Tambah pelanggan</h2>
            {formMsg.text && (
              <Alert variant={formMsg.type} className="small py-2">
                {formMsg.text}
              </Alert>
            )}
            <Form onSubmit={handleAddCustomer}>
              <Form.Group className="mb-3" controlId="cust-name">
                <Form.Label className="small fw-semibold">Nama pelanggan</Form.Label>
                <Form.Control
                  type="text"
                  className="widi-input"
                  placeholder="Nama lengkap"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="cust-phone">
                <Form.Label className="small fw-semibold">Nomor WhatsApp</Form.Label>
                <Form.Control
                  type="tel"
                  className="widi-input"
                  placeholder="08xx-xxxx-xxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="cust-segment">
                <Form.Label className="small fw-semibold">Segmen pelanggan</Form.Label>
                <Form.Select
                  className="widi-input"
                  value={segment}
                  onChange={(e) => setSegment(e.target.value)}
                >
                  {SEGMENTS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Check
                id="cust-consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                label="Pelanggan setuju nomor WhatsApp disimpan untuk info cucian"
                className="small mb-3"
              />
              <button type="submit" disabled={saving} className="btn-widi-primary w-100">
                {saving ? 'Menyimpan...' : 'Simpan Pelanggan'}
              </button>
            </Form>
          </section>
        </Col>

        <Col lg={8}>
          <section className="widi-card">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h2 className="h6 fw-bold mb-0">Daftar pelanggan tersimpan ({customers.length})</h2>
              <Form.Control
                type="search"
                className="widi-input"
                style={{ maxWidth: '260px' }}
                placeholder="Cari nama atau no. WA..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {actionMsg.text && (
              <Alert
                variant={actionMsg.type}
                className="small py-2"
                dismissible
                onClose={() => setActionMsg({ type: '', text: '' })}
              >
                {actionMsg.text}
              </Alert>
            )}

            {loading ? (
              <div className="text-center py-4">
                <Spinner animation="border" size="sm" />
              </div>
            ) : error ? (
              <Alert variant="danger">{error}</Alert>
            ) : customers.length === 0 ? (
              <div className="text-center py-4" style={{ color: 'var(--text-muted)' }}>
                Belum ada pelanggan yang cocok dengan pencarian.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr className="small" style={{ color: 'var(--text-muted)' }}>
                      <th>ID</th>
                      <th>Nama</th>
                      <th>Segmen</th>
                      <th>No. WhatsApp</th>
                      <th>Persetujuan</th>
                      <th className="text-end">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((c) => (
                      <tr key={c.id}>
                        <td className="small fw-semibold">{c.id}</td>
                        <td className="small fw-semibold">{c.name}</td>
                        <td className="small">{c.segment}</td>
                        <td className="small">{c.phone || '-'}</td>
                        <td>
                          <span className={`widi-badge ${c.consent ? 'widi-badge--ocean' : 'widi-badge--neutral'}`}>
                            {c.consent ? 'Disetujui' : 'Tidak ada'}
                          </span>
                        </td>
                        <td>
                          <div className="d-flex justify-content-end gap-2">
                            <button
                              type="button"
                              className="btn-widi-outline btn-widi-icon"
                              style={{ color: 'var(--ocean-primary)' }}
                              onClick={() => openEdit(c)}
                              aria-label={`Edit data ${c.name}`}
                              title="Edit"
                            >
                              <EditIcon />
                            </button>
                            <button
                              type="button"
                              className="btn-widi-danger btn-widi-icon"
                              onClick={() => {
                                setDeleteError('');
                                setDeleteTarget(c);
                              }}
                              aria-label={`Hapus data ${c.name}`}
                              title="Hapus"
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </Col>
      </Row>

      <Modal
        show={Boolean(editTarget)}
        onHide={() => setEditTarget(null)}
        centered
        aria-labelledby="edit-customer-title"
      >
        <Form onSubmit={handleSaveEdit}>
          <Modal.Header closeButton className="border-0 pb-0">
            <Modal.Title id="edit-customer-title" className="h6 fw-bold mb-0">
              Edit data pelanggan
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {editError && (
              <Alert variant="danger" className="small py-2">
                {editError}
              </Alert>
            )}
            <Form.Group className="mb-3" controlId="edit-cust-name">
              <Form.Label className="small fw-semibold">Nama lengkap</Form.Label>
              <Form.Control
                type="text"
                className="widi-input"
                value={editForm.name}
                onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="edit-cust-phone">
              <Form.Label className="small fw-semibold">Nomor WhatsApp</Form.Label>
              <Form.Control
                type="tel"
                className="widi-input"
                placeholder="08xx-xxxx-xxxx"
                value={editForm.phone}
                onChange={(e) => setEditForm((prev) => ({ ...prev, phone: e.target.value }))}
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="edit-cust-segment">
              <Form.Label className="small fw-semibold">Segmen pelanggan</Form.Label>
              <Form.Select
                className="widi-input"
                value={editForm.segment}
                onChange={(e) => setEditForm((prev) => ({ ...prev, segment: e.target.value }))}
              >
                {SEGMENTS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Check
              id="edit-cust-consent"
              type="checkbox"
              checked={editForm.consent}
              onChange={(e) => setEditForm((prev) => ({ ...prev, consent: e.target.checked }))}
              label="Pelanggan setuju nomor WhatsApp disimpan untuk info cucian"
              className="small"
            />
          </Modal.Body>
          <Modal.Footer className="border-0">
            <button type="button" className="btn-widi-outline" onClick={() => setEditTarget(null)}>
              Batal
            </button>
            <button type="submit" disabled={savingEdit} className="btn-widi-primary">
              {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal
        show={Boolean(deleteTarget)}
        onHide={() => setDeleteTarget(null)}
        centered
        aria-labelledby="delete-customer-title"
      >
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title id="delete-customer-title" className="h6 fw-bold mb-0">
            Hapus data pelanggan
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {deleteError && (
            <Alert variant="danger" className="small py-2">
              {deleteError}
            </Alert>
          )}
          <p className="mb-0">
            Yakin ingin menghapus data pelanggan <strong>{deleteTarget?.name}</strong> ({deleteTarget?.id})?
          </p>
          <p className="small mb-0 mt-2" style={{ color: 'var(--text-muted)' }}>
            Nota lama tetap tersimpan, tetapi tidak lagi terhubung ke data pelanggan ini.
          </p>
        </Modal.Body>
        <Modal.Footer className="border-0">
          <button type="button" className="btn-widi-outline" onClick={() => setDeleteTarget(null)}>
            Batal
          </button>
          <button type="button" disabled={deleting} className="btn-widi-danger px-3" onClick={handleDeleteCustomer}>
            {deleting ? 'Menghapus...' : 'Hapus Pelanggan'}
          </button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
