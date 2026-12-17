import { useEffect, useRef, useState } from 'react';
import { Alert, Form, Spinner } from 'react-bootstrap';
import { api } from '../api/client';
import { RobotChatIcon } from './Icons';

const QUICK_PROMPTS = [
  { label: 'Tarif Cuci & Kering', query: 'Berapa tarif cuci dan kering per mesin?' },
  { label: 'Jam Operasional', query: 'Jam buka dan tutup toko?' },
  { label: 'Kapasitas Mesin', query: 'Berapa kapasitas maksimal per mesin?' },
  { label: 'Cek Omzet & Laporan', query: 'Berapa omzet dan jumlah pelanggan hari ini?' }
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

const INITIAL_MESSAGE = {
  role: 'assistant',
  text: 'Halo! Tanyakan informasi seputar tarif koin, jam operasional, kapasitas mesin, atau omzet Widi Laundry Coin.',
  meta: '',
  time: ''
};

function formatTimeNow() {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export default function FloatingAIChat({ open: controlledOpen, onOpenChange } = {}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next) => {
    const value = typeof next === 'function' ? next(open) : next;
    if (onOpenChange) onOpenChange(value);
    else setInternalOpen(value);
  };
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [copiedIdx, setCopiedIdx] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, sending]);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  async function sendQuestion(questionText) {
    const text = questionText.trim();
    if (!text || sending) return;

    setError('');
    setMessages((prev) => [...prev, { role: 'user', text, meta: '', time: formatTimeNow() }]);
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
          time: formatTimeNow(),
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

  function handleReset() {
    setMessages([INITIAL_MESSAGE]);
    setError('');
    setCopiedIdx(null);
  }

  function handleCopy(text, idx) {
    navigator.clipboard?.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  }

  return (
    <div className={`widi-ai-widget no-print${open ? ' is-open' : ''}`}>
      {open && (
        <section
          className="widi-ai-panel"
          role="dialog"
          aria-label="Asisten Widi Laundry"
        >
          <header className="widi-ai-header widi-ai-header--mobile">
            <div className="d-flex align-items-center gap-2">
              <span className="widi-ai-avatar">
                <RobotChatIcon size={20} />
              </span>
              <div>
                <div className="fw-bold small lh-sm">Asisten Widi Laundry</div>
                <div className="widi-ai-status">
                  <span className="widi-ai-dot" aria-hidden="true" />
                  <span>Online • Siap membantu</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              className="widi-ai-close"
              aria-label="Tutup asisten AI"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </header>

          <div className="widi-ai-body">
            <div className="widi-ai-main">
              <header className="widi-ai-main-header">
                <div className="d-flex align-items-center gap-2">
                  <span className="widi-ai-main-icon">
                    <RobotChatIcon size={18} />
                  </span>
                  <div>
                    <div className="fw-bold small lh-sm" style={{ color: 'var(--text-primary)' }}>
                      Asisten Widi Laundry
                    </div>
                    <div className="widi-ai-status" style={{ color: 'var(--text-muted)' }}>
                      <span className="widi-ai-dot" aria-hidden="true" />
                      <span>Online • Siap membantu</span>
                    </div>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-1">
                  <button
                    type="button"
                    className="widi-ai-main-action"
                    aria-label="Reset riwayat chat"
                    title="Reset chat"
                    onClick={handleReset}
                  >
                    ↺
                  </button>
                  <button
                    type="button"
                    className="widi-ai-main-close"
                    aria-label="Tutup asisten AI"
                    onClick={() => setOpen(false)}
                  >
                    ×
                  </button>
                </div>
              </header>

              {error && (
                <Alert variant="danger" dismissible onClose={() => setError('')} className="py-2 px-3 small mb-2">
                  {error}
                </Alert>
              )}

              <div className="widi-ai-messages">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`d-flex flex-column ${m.role === 'user' ? 'align-items-end' : 'align-items-start'}`}
                  >
                    <div className={`widi-ai-bubble ${m.role === 'user' ? 'is-user' : 'is-assistant'}`}>
                      <div style={{ whiteSpace: 'pre-wrap' }}>{renderText(m.text)}</div>
                      {m.role === 'user' && m.time && (
                        <div className="widi-ai-user-time">{m.time}</div>
                      )}
                      {m.role === 'assistant' && (m.meta || idx > 0) && (
                        <div className="widi-ai-assistant-foot">
                          {m.meta && <span className="widi-ai-meta">{m.meta}</span>}
                          {idx > 0 && (
                            <button
                              type="button"
                              className="widi-ai-copy-btn"
                              onClick={() => handleCopy(m.text, idx)}
                            >
                              {copiedIdx === idx ? 'Tersalin' : 'Salin'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {sending && (
                  <div className="d-flex align-items-center gap-2 small" style={{ color: 'var(--text-muted)' }}>
                    <Spinner animation="border" size="sm" />
                    <span>Menganalisis data...</span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="widi-ai-chips" aria-label="Pertanyaan cepat">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    disabled={sending}
                    onClick={() => sendQuestion(q.query)}
                    className="widi-ai-chip"
                  >
                    {q.label}
                  </button>
                ))}
              </div>

              <Form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendQuestion(input);
                }}
                className="widi-ai-input-card"
              >
                <Form.Control
                  as="textarea"
                  rows={2}
                  className="widi-ai-textarea"
                  placeholder="Tulis pertanyaan... (Enter kirim, Shift+Enter baris baru)"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendQuestion(input);
                    }
                  }}
                  disabled={sending}
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="widi-ai-send"
                  aria-label="Kirim pertanyaan"
                >
                  ↑
                </button>
              </Form>
            </div>
          </div>
        </section>
      )}

      <button
        type="button"
        className="widi-ai-fab"
        aria-label={open ? 'Tutup Asisten Widi Laundry' : 'Buka Asisten Widi Laundry'}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <RobotChatIcon size={26} />
      </button>
    </div>
  );
}
