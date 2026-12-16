import { useState } from 'react';
import { Alert, Col, Form, Row, Spinner } from 'react-bootstrap';
import { api } from '../api/client';

const QUICK_PROMPTS = [
  'Berapa tarif cuci dan kering per mesin?',
  'Jam buka dan tutup toko?',
  'Berapa kapasitas maksimal per mesin?',
  'Bagaimana cara lacak nota cucian saya?',
  'Berapa omzet dan jumlah pelanggan hari ini?',
  'Buatkan laporan keuangan minggu ini'
];

// Gemini kadang membalas dengan **tebal**; render jadi <strong> agar tidak tampil mentah.
function renderText(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx}>{part.slice(2, -2)}</strong>
    ) : (
      part
    )
  );
}

export default function AsistenAIPage() {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Halo! Tanyakan informasi seputar tarif koin, jam operasional, kapasitas mesin, atau alur layanan di Widi Laundry Coin.',
      meta: ''
    }
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function sendQuestion(questionText) {
    const text = questionText.trim();
    if (!text || sending) return;

    setError('');
    setMessages((prev) => [...prev, { role: 'user', text, meta: '' }]);
    setInput('');
    setSending(true);
    try {
      const res = await api.askAssistant(text);
      const data = res.data;
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply,
          meta:
            data.source === 'gemini'
              ? `Gemini (${data.intent})`
              : data.ai_online
                ? `Basis pengetahuan lokal (${data.intent})`
                : `Fallback lokal (${data.intent})`
        }
      ]);
    } catch (err) {
      setError(err.message || 'Gagal menghubungi asisten.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <div className="mb-4">
        <div className="widi-breadcrumb">WIDI LAUNDRY / ASISTEN</div>
        <h1 className="widi-page-title">Asisten Informasi Laundry</h1>
        <div className="widi-subtitle">
          Asisten cerdas untuk membantu analisis laporan, cek data pelanggan, dan informasi operasional Widi Laundry Coin.
        </div>
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <section
        className="widi-card d-flex flex-column"
        style={{ width: '100%', minHeight: 'calc(100vh - 220px)' }}
      >
        <Row className="g-2 mb-3">
          {QUICK_PROMPTS.map((q) => (
            <Col xs={12} sm={6} xl={4} key={q}>
              <button
                type="button"
                onClick={() => sendQuestion(q)}
                className="btn-widi-outline w-100 h-100 text-start py-2 px-3 small"
              >
                {q}
              </button>
            </Col>
          ))}
        </Row>

        <div
          className="d-flex flex-column gap-3 mb-3 p-3 rounded-3"
          style={{
            backgroundColor: 'var(--bg-page)',
            flex: '1 1 auto',
            minHeight: 0,
            overflowY: 'auto'
          }}
        >
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`d-flex flex-column ${m.role === 'user' ? 'align-items-end' : 'align-items-start'}`}
            >
              <div
                className="p-3 rounded-3"
                style={{
                  maxWidth: '85%',
                  backgroundColor: m.role === 'user' ? 'var(--ocean-primary)' : 'var(--bg-card)',
                  color: m.role === 'user' ? '#ffffff' : 'var(--text-primary)',
                  border: m.role === 'user' ? 'none' : '1px solid var(--border-subtle)'
                }}
              >
                <div className="small" style={{ whiteSpace: 'pre-wrap' }}>
                  {renderText(m.text)}
                </div>
                {m.meta && (
                  <div className="mt-1" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {m.meta}
                  </div>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="d-flex align-items-center gap-2 small" style={{ color: 'var(--text-muted)' }}>
              <Spinner animation="border" size="sm" role="status" />
              <span>Asisten sedang menyiapkan jawaban...</span>
            </div>
          )}
        </div>

        <Form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="d-flex flex-column flex-sm-row gap-2"
        >
          <Form.Label htmlFor="assistant-input" className="visually-hidden">
            Tulis pertanyaan seputar laundry
          </Form.Label>
          <Form.Control
            id="assistant-input"
            type="text"
            className="widi-input"
            placeholder="Tulis pertanyaan seputar tarif, jam buka, atau alur layanan..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button type="submit" disabled={sending || !input.trim()} className="btn-widi-primary px-4 flex-shrink-0">
            {sending ? 'Mengirim...' : 'Kirim'}
          </button>
        </Form>
      </section>
    </div>
  );
}
