import { useEffect, useMemo, useState } from 'react';
import { Alert, Col, Form, Row, Spinner } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { CalendarIcon, CoinIcon, PrinterIcon, WasherIcon } from '../components/Icons';
import { formatDateIndo, formatRupiah, formatTimeIndo } from '../utils/format';

const BASE_SERVICES = [
  { id: 'cuci', name: 'Cuci', coins: 1, subtitle: '1 koin cuci per mesin' },
  { id: 'cuci-kering', name: 'Cuci + Kering', coins: 2, subtitle: '2 koin cuci & pengering' },
  { id: 'kering', name: 'Kering', coins: 1, subtitle: '1 koin pengering per mesin' }
];

export default function KasirPage({ user, staff }) {
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState(null);
  const [activeOrdersCount, setActiveOrdersCount] = useState(0);
  const [machineMeta, setMachineMeta] = useState({ washerTotal: 6, dryerTotal: 6, washerBusy: 0, dryerBusy: 0 });
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState('');

  // Step 1: Customer
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [consent, setConsent] = useState(false);

  // Step 2-5: Weight, Service, Addons, Mode
  const [beratKg, setBeratKg] = useState('0');
  const [baseServiceId, setBaseServiceId] = useState(null);
  const [executionMode, setExecutionMode] = useState(null); // 'self_service' | 'turunin' | 'lipat'
  const [sabunQty, setSabunQty] = useState(0);
  const [pelembutQty, setPelembutQty] = useState(0);

  // Step 6: Payment
  const [metodeBayar, setMetodeBayar] = useState('QRIS');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoadingInit(true);
      setInitError('');
      try {
        const [svcRes, ordRes] = await Promise.all([
          api.getServices(),
          api.getOrders({ status: 'Aktif' })
        ]);
        if (!active) return;
        setCatalog(svcRes.data);
        setActiveOrdersCount(ordRes.data.length);
        if (ordRes.meta?.machines) setMachineMeta(ordRes.meta.machines);
      } catch (err) {
        if (active) setInitError(err.message || 'Gagal memuat katalog layanan.');
      } finally {
        if (active) setLoadingInit(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const q = customerSearch.trim();
    if (!q) {
      setCustomerResults([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.getCustomers(q);
        setCustomerResults(res.data || []);
      } catch {
        setCustomerResults([]);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [customerSearch]);

  const selectedService = useMemo(() => {
    if (!catalog?.services || !baseServiceId) return null;
    let targetId = baseServiceId;
    if (executionMode === 'turunin' && baseServiceId === 'cuci-kering') targetId = 'cuci-kering-turunin';
    if (executionMode === 'lipat') targetId = 'cuci-kering-lipat';
    const service = catalog.services.find((s) => s.id === targetId);
    if (service && executionMode === 'turunin' && targetId !== 'cuci-kering-turunin') {
      return {
        ...service,
        name: `${service.name} + Turunin`,
        price: service.price + (catalog.turuninFee ?? 5000)
      };
    }
    return service || null;
  }, [catalog, baseServiceId, executionMode]);

  const summary = useMemo(() => {
    const weight = Number(beratKg);
    const validWeight = Number.isFinite(weight) && weight > 0;
    const cap = catalog?.capacityKg || 8;
    const jumlahMesin = validWeight ? Math.ceil(weight / cap) : 0;
    const coinsPerMachine = selectedService?.coins_per_machine || 0;
    const jumlahKoin = jumlahMesin * coinsPerMachine;
    const servicePrice = selectedService?.price || 0;
    const biayaLayanan = jumlahMesin * servicePrice;
    const hargaSabun = catalog?.addons?.sabun ?? 2000;
    const hargaPelembut = catalog?.addons?.pelembut ?? 2000;
    const biayaSabun = Number(sabunQty) * hargaSabun;
    const biayaPelembut = Number(pelembutQty) * hargaPelembut;
    const total = biayaLayanan + biayaSabun + biayaPelembut;
    const isSelfService = executionMode
      ? executionMode === 'self_service'
      : selectedService?.mode === 'self_service';
    const estimasiMenit = isSelfService ? (selectedService?.duration_min || 80) : 120;
    const estimasiDate = new Date(Date.now() + estimasiMenit * 60 * 1000).toISOString();

    return {
      validWeight,
      weight,
      cap,
      jumlahMesin,
      jumlahKoin,
      servicePrice,
      biayaLayanan,
      hargaSabun,
      hargaPelembut,
      biayaSabun,
      biayaPelembut,
      total,
      isSelfService,
      estimasiDate
    };
  }, [beratKg, catalog, selectedService, executionMode, sabunQty, pelembutQty]);

  function handleSelectBaseService(id) {
    setBaseServiceId(id);
    if (id !== 'cuci-kering' && executionMode === 'lipat') {
      setExecutionMode(null);
    }
  }

  function handleSelectMode(mode) {
    setExecutionMode(mode);
    if (mode === 'lipat' && baseServiceId !== 'cuci-kering') {
      setBaseServiceId('cuci-kering');
    }
  }

  function handlePickExistingCustomer(cust) {
    setSelectedCustomerId(cust.id);
    setCustomerName(cust.name);
    setCustomerPhone(cust.phone || '');
    setConsent(Boolean(cust.consent && cust.phone));
    setCustomerSearch('');
    setCustomerResults([]);
  }

  function adjustWeight(delta) {
    const current = Number(beratKg) || 0;
    const next = Math.max(0, Math.round((current + delta) * 10) / 10);
    setBeratKg(String(next));
  }

  function resetForm() {
    setCustomerSearch('');
    setCustomerResults([]);
    setSelectedCustomerId(null);
    setCustomerPhone('');
    setCustomerName('');
    setConsent(false);
    setBeratKg('0');
    setBaseServiceId(null);
    setExecutionMode(null);
    setSabunQty(0);
    setPelembutQty(0);
    setMetodeBayar('QRIS');
    setSubmitError('');
  }

  async function submitOrder(shouldPrint) {
    setSubmitError('');
    if (!summary.validWeight) {
      setSubmitError('Berat cucian wajib diisi dan harus lebih dari 0 kg.');
      return;
    }
    if (!selectedService) {
      setSubmitError('Pilih Layanan koin terlebih dahulu.');
      return;
    }
    if (!executionMode) {
      setSubmitError('Pilih Mode pengerjaan terlebih dahulu.');
      return;
    }
    if (consent && !customerPhone.trim()) {
      setSubmitError('Isi nomor WhatsApp pelanggan jika persetujuan kontak dicentang.');
      return;
    }
    if (sabunQty === '' || pelembutQty === '') {
      setSubmitError('Isi jumlah sachet untuk bahan tambahan yang dibeli.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createOrder({
        customer_id: selectedCustomerId,
        customer_name: customerName.trim() || 'Pelanggan Walk-in',
        customer_phone: consent ? customerPhone.trim() : '',
        consent,
        berat_kg: summary.weight,
        service_id: selectedService.id,
        sabun_qty: sabunQty,
        pelembut_qty: pelembutQty,
        jasa_turunin: executionMode === 'turunin' && baseServiceId !== 'cuci-kering',
        metode_bayar: metodeBayar,
        staff_id: staff?.id,
        staff_name: staff?.name,
        staff_code: staff?.code,
        kasir_name: staff?.name || user?.name || 'Dewi'
      });
      resetForm();
      navigate(`/invoice/${res.data.invoice_token}`, {
        state: { order: res.data, autoPrint: shouldPrint }
      });
    } catch (err) {
      setSubmitError(err.message || 'Gagal menyimpan order.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingInit) {
    return (
      <div className="widi-card widi-loading">
        <Spinner animation="border" role="status" />
        <p className="mt-3 mb-0" style={{ color: 'var(--text-muted)' }}>
          Memuat katalog layanan dan ketersediaan mesin...
        </p>
      </div>
    );
  }

  if (initError) {
    return (
      <Alert variant="danger" className="d-flex justify-content-between align-items-center">
        <span>{initError}</span>
        <button type="button" className="btn-widi-outline" onClick={() => window.location.reload()}>
          Muat Ulang
        </button>
      </Alert>
    );
  }

  return (
    <div className="widi-fade-in">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <div className="widi-breadcrumb">WIDI LAUNDRY / KASIR</div>
          <h1 className="widi-page-title">Order Baru</h1>
          <div className="widi-subtitle">
            {formatDateIndo(new Date().toISOString())} &middot; Jam buka{' '}
            {String(catalog?.hours?.open ?? 7).padStart(2, '0')}.00 -{' '}
            {String(catalog?.hours?.close ?? 21).padStart(2, '0')}.00 WITA
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-widi-outline"
            onClick={() => navigate('/status')}
          >
            <WasherIcon size={17} />
            <span>{activeOrdersCount} cucian aktif</span>
          </button>
          <div className="widi-subtle-box py-2 px-3 d-flex align-items-center gap-2 small">
            <CoinIcon size={16} />
            <span>
              Mesin: {machineMeta.washerTotal - machineMeta.washerBusy}/{machineMeta.washerTotal} cuci &middot;{' '}
              {machineMeta.dryerTotal - machineMeta.dryerBusy}/{machineMeta.dryerTotal} pengering kosong
            </span>
          </div>
        </div>
      </div>

      {submitError && (
        <Alert variant="danger" dismissible onClose={() => setSubmitError('')} className="mb-3">
          {submitError}
        </Alert>
      )}

      <Row className="g-4 align-items-start">
        {/* Form column (bottom on mobile matching wireframe, left on desktop) */}
        <Col lg={8} className="order-2 order-lg-1 d-flex flex-column gap-3">
          {/* Flowchart Step 1 & Pelanggan */}
          <section className="widi-card" aria-labelledby="section-pelanggan">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h2 id="section-pelanggan" className="h6 fw-bold mb-0">
                1. Data Pelanggan
              </h2>
              <span className="small" style={{ color: 'var(--text-muted)' }}>
                Pelanggan lama terisi otomatis dari pencarian
              </span>
            </div>

            <Form.Group className="mb-3 position-relative" controlId="kasir-search-customer">
              <Form.Label className="small fw-semibold">Cari pelanggan lama (nama / no. HP)</Form.Label>
              <Form.Control
                type="search"
                className="widi-input"
                placeholder="Ketik nama atau nomor WhatsApp untuk mencari..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
              />
              {customerResults.length > 0 && (
                <div
                  className="bg-white border rounded-3 shadow-sm mt-1 p-1 position-absolute w-100"
                  style={{ zIndex: 20, maxHeight: '200px', overflowY: 'auto' }}
                >
                  {customerResults.map((cust) => (
                    <button
                      key={cust.id}
                      type="button"
                      onClick={() => handlePickExistingCustomer(cust)}
                      className="btn btn-light w-100 text-start d-flex justify-content-between align-items-center py-2 px-3"
                    >
                      <span className="fw-semibold small">{cust.name}</span>
                      <span className="small" style={{ color: 'var(--text-muted)' }}>
                        {cust.phone || 'Tanpa nomor'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </Form.Group>

            <Row className="g-3">
              <Col md={6}>
                <Form.Group controlId="kasir-phone">
                  <Form.Label className="small fw-semibold">No. WhatsApp</Form.Label>
                  <Form.Control
                    type="tel"
                    className="widi-input"
                    placeholder="08xx-xxxx-xxxx"
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      setSelectedCustomerId(null);
                    }}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="kasir-name">
                  <Form.Label className="small fw-semibold">Nama pelanggan</Form.Label>
                  <Form.Control
                    type="text"
                    className="widi-input"
                    placeholder="Nama pelanggan (opsional)"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      setSelectedCustomerId(null);
                    }}
                  />
                </Form.Group>
              </Col>
            </Row>

            <div className="mt-3">
              <Form.Check
                id="kasir-consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                label="Pelanggan menyetujui penyimpanan nomor HP untuk notifikasi status cucian"
                className="small"
              />
              {!consent && customerPhone.trim() && (
                <div className="small mt-1" style={{ color: 'var(--amber-text)' }}>
                  Tanpa centang persetujuan, nomor WhatsApp tidak akan disimpan ke database.
                </div>
              )}
            </div>
          </section>

          {/* Flowchart Step 2: Timbang cucian */}
          <section className="widi-card" aria-labelledby="section-timbang">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h2 id="section-timbang" className="h6 fw-bold mb-0">
                2. Timbang Cucian
              </h2>
              <span className="widi-badge widi-badge--ocean">
                Maks {summary.cap} kg per mesin &rarr; {summary.jumlahMesin} mesin
              </span>
            </div>

            <Row className="g-3 align-items-center">
              <Col sm={7}>
                <Form.Label htmlFor="kasir-berat" className="small fw-semibold">
                  Berat cucian (kg)
                </Form.Label>
                <div className="d-flex align-items-center gap-2">
                  <button
                    type="button"
                    className="btn-widi-outline px-3"
                    aria-label="Kurangi berat 0,5 kg"
                    onClick={() => adjustWeight(-0.5)}
                  >
                    &minus;
                  </button>
                  <Form.Control
                    id="kasir-berat"
                    type="number"
                    min="0"
                    step="0.1"
                    className="widi-input text-center fw-bold"
                    value={beratKg}
                    onChange={(e) => {
                      const next = e.target.value;
                      if (next === '' || Number(next) >= 0) setBeratKg(next);
                    }}
                  />
                  <button
                    type="button"
                    className="btn-widi-primary px-3"
                    aria-label="Tambah berat 0,5 kg"
                    onClick={() => adjustWeight(0.5)}
                  >
                    +
                  </button>
                </div>
              </Col>
              <Col sm={5}>
                <div className="widi-subtle-box">
                  <div className="small" style={{ color: 'var(--text-muted)' }}>
                    Kalkulasi mesin otomatis
                  </div>
                  <div className="fw-bold fs-5">
                    {summary.jumlahMesin} mesin{selectedService && ` (${summary.jumlahKoin} koin)`}
                  </div>
                  {!selectedService && summary.validWeight && (
                    <ul className="small list-unstyled mb-0 mt-1">
                      {BASE_SERVICES.map((service) => {
                        const entry = catalog?.services?.find((item) => item.id === service.id);
                        const coins = entry?.coins_per_machine ?? service.coins;
                        return <li key={service.id}>{service.name} · {summary.jumlahMesin * coins} koin</li>;
                      })}
                    </ul>
                  )}
                </div>
              </Col>
            </Row>
          </section>

          {/* Flowchart Step 3, 4, 5: Layanan, Sabun/Pelembut, Mode Pengerjaan */}
          <section className="widi-card" aria-labelledby="section-layanan">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h2 id="section-layanan" className="h6 fw-bold mb-0">
                3. Pilih Layanan, Bahan Tambahan &amp; Mode Pengerjaan
              </h2>
              <span className="small" style={{ color: 'var(--text-muted)' }}>
                1 koin = {formatRupiah(catalog?.coinValue || 10000)}
              </span>
            </div>

            <div className="small fw-semibold mb-2">Layanan koin</div>
            <Row className="g-2 mb-3">
              {BASE_SERVICES.map((svc) => {
                const catalogEntry = catalog?.services?.find((s) => s.id === svc.id);
                const selected = baseServiceId === svc.id;
                return (
                  <Col md={4} key={svc.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectBaseService(svc.id)}
                      className={`widi-service-card${selected ? ' is-selected' : ''}`}
                      aria-pressed={selected}
                    >
                      <div className="d-flex justify-content-between align-items-start gap-2">
                        <span className="fw-bold">{svc.name}</span>
                        <span className="widi-badge widi-badge--ocean">{svc.coins} koin</span>
                      </div>
                      <div className="small mt-1" style={{ color: 'var(--text-muted)' }}>
                        {formatRupiah(catalogEntry?.price || 10000)} / mesin
                      </div>
                    </button>
                  </Col>
                );
              })}
            </Row>

            <div className="small fw-semibold mb-2">Mode pengerjaan</div>
            <Row className="g-2 mb-3">
              <Col md={4}>
                <button
                  type="button"
                  onClick={() => handleSelectMode('self_service')}
                  className={`widi-service-card${executionMode === 'self_service' ? ' is-selected' : ''}`}
                  aria-pressed={executionMode === 'self_service'}
                >
                  <div className="fw-bold">Self service</div>
                  <div className="small" style={{ color: 'var(--text-muted)' }}>
                    Gratis &middot; kerjakan di mesin
                  </div>
                </button>
              </Col>
              <Col md={4}>
                <button
                  type="button"
                  onClick={() => handleSelectMode('turunin')}
                  className={`widi-service-card${executionMode === 'turunin' ? ' is-selected' : ''}`}
                  aria-pressed={executionMode === 'turunin'}
                >
                  <div className="fw-bold">Jasa + Turunin</div>
                  <div className="small" style={{ color: 'var(--text-muted)' }}>
                    +{formatRupiah(catalog?.turuninFee ?? 5000)}/mesin
                  </div>
                </button>
              </Col>
              <Col md={4}>
                <button
                  type="button"
                  onClick={() => handleSelectMode('lipat')}
                  className={`widi-service-card${executionMode === 'lipat' ? ' is-selected' : ''}`}
                  aria-pressed={executionMode === 'lipat'}
                >
                  <div className="fw-bold">Jasa + Lipat</div>
                  <div className="small" style={{ color: 'var(--text-muted)' }}>
                    +Rp 10.000/mesin (Cuci+Kering)
                  </div>
                </button>
              </Col>
            </Row>

            <div className="small fw-semibold mb-2">Sabun dan pelembut (beli di toko atau bawa sendiri)</div>
            <Row className="g-2">
              {[
                { name: 'Sabun', quantity: sabunQty, setQuantity: setSabunQty, price: summary.hargaSabun },
                { name: 'Pelembut', quantity: pelembutQty, setQuantity: setPelembutQty, price: summary.hargaPelembut }
              ].map(({ name, quantity, setQuantity, price }) => {
                const buying = quantity !== 0;
                return (
                  <Col sm={6} key={name}>
                    <button
                      type="button"
                      onClick={() => setQuantity(buying ? 0 : 1)}
                      className={`widi-service-card${buying ? ' is-selected' : ''}`}
                      aria-pressed={buying}
                    >
                      <div className="d-flex justify-content-between align-items-center gap-2">
                        <span className="fw-bold">{name}</span>
                        <span className="small fw-semibold" style={{ color: 'var(--ocean-primary)' }}>
                          {buying ? `Beli (${formatRupiah(price)}/sachet)` : 'Bawa sendiri (Rp 0)'}
                        </span>
                      </div>
                    </button>
                    {buying && (
                      <Form.Group className="mt-2" controlId={`kasir-qty-${name.toLowerCase()}`}>
                        <Form.Label className="small fw-semibold">Jumlah sachet {name.toLowerCase()}</Form.Label>
                        <Form.Control
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max="2147483647"
                          step="1"
                          className="widi-input"
                          value={quantity}
                          onChange={(event) => {
                            const { value, valueAsNumber: next } = event.target;
                            if (value === '') setQuantity('');
                            else if (Number.isInteger(next) && next > 0 && next <= 2_147_483_647) setQuantity(next);
                          }}
                        />
                      </Form.Group>
                    )}
                  </Col>
                );
              })}
            </Row>
          </section>
        </Col>

        {/* Summary & Payment column (top on mobile matching wireframe, sticky right on desktop) */}
        <Col lg={4} className="order-1 order-lg-2">
          <aside className="widi-card position-sticky" style={{ top: '84px' }} aria-label="Ringkasan order">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 fw-bold mb-0">Ringkasan</h2>
              <span className="small" style={{ color: 'var(--text-muted)' }}>
                {summary.validWeight ? `${summary.weight} kg · ${summary.jumlahMesin} mesin` : '0 kg'}
              </span>
            </div>

            <div className="d-flex flex-column gap-2 pb-3 border-bottom" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="d-flex justify-content-between align-items-start gap-2">
                <div>
                  <div className="fw-semibold small">{selectedService?.name || 'Pilih layanan koin'}</div>
                  {selectedService && (
                    <div className="small" style={{ color: 'var(--text-muted)' }}>
                      {summary.jumlahMesin} mesin &times; {formatRupiah(summary.servicePrice)} ({summary.jumlahKoin} koin)
                    </div>
                  )}
                </div>
                <span className="fw-semibold small">{formatRupiah(summary.biayaLayanan)}</span>
              </div>

              {sabunQty > 0 && (
                <div className="d-flex justify-content-between align-items-center small">
                  <span>Sabun ({sabunQty} sachet)</span>
                  <span className="fw-semibold">{formatRupiah(summary.biayaSabun)}</span>
                </div>
              )}

              {pelembutQty > 0 && (
                <div className="d-flex justify-content-between align-items-center small">
                  <span>Pelembut ({pelembutQty} sachet)</span>
                  <span className="fw-semibold">{formatRupiah(summary.biayaPelembut)}</span>
                </div>
              )}
            </div>

            <div className="d-flex justify-content-between align-items-center my-3">
              <span className="fw-bold">Total</span>
              <span className="fw-bold fs-4" style={{ color: 'var(--ocean-primary)' }}>
                {formatRupiah(summary.total)}
              </span>
            </div>

            <div className="widi-subtle-box mb-3 d-flex align-items-start gap-2">
              <span className="mt-1" style={{ color: 'var(--ocean-primary)' }}>
                <CalendarIcon size={16} />
              </span>
              <div className="small">
                <div style={{ color: 'var(--text-muted)' }}>
                  {!executionMode
                    ? 'Alur pengerjaan'
                    : summary.isSelfService
                      ? 'Alur Self Service'
                      : 'Estimasi selesai (Jasa Petugas)'}
                </div>
                <div className="fw-semibold">
                  {!executionMode
                    ? 'Pilih mode pengerjaan'
                    : summary.isSelfService
                      ? `Struk koin (${summary.jumlahKoin} koin) -> baca petunjuk di mesin`
                      : `${formatDateIndo(summary.estimasiDate)} · pukul ${formatTimeIndo(summary.estimasiDate)}`}
                </div>
              </div>
            </div>

            <div className="mb-3">
              <div className="small fw-semibold mb-2">Metode bayar</div>
              <Row className="g-2">
                {(catalog?.paymentMethods || ['Tunai', 'QRIS']).map((method) => (
                  <Col xs={6} key={method}>
                    <button
                      type="button"
                      onClick={() => setMetodeBayar(method)}
                      className={`btn-widi-choice${metodeBayar === method ? ' is-selected' : ''}`}
                      aria-pressed={metodeBayar === method}
                    >
                      {method}
                    </button>
                  </Col>
                ))}
              </Row>
            </div>

            <div className="d-flex flex-column gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitOrder(true)}
                className="btn-widi-primary w-100"
              >
                <PrinterIcon size={18} />
                <span>{submitting ? 'Menyimpan...' : 'Simpan & cetak struk'}</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitOrder(false)}
                className="btn-widi-outline w-100"
              >
                Simpan transaksi
              </button>
            </div>
          </aside>
        </Col>
      </Row>
    </div>
  );
}
