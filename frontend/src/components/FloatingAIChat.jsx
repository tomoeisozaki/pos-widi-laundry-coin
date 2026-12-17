import { useEffect, useRef, useState } from 'react';
import { Alert, Form } from 'react-bootstrap';
import { api } from '../api/client';
import { ChartBarIcon, ClockIcon, CoinIcon, RobotChatIcon, WasherIcon } from './Icons';

const QUICK_PROMPTS = [
  { label: 'Tarif Cuci & Kering', query: 'Berapa tarif cuci dan kering per mesin?', icon: CoinIcon },
  { label: 'Jam Operasional', query: 'Jam buka dan tutup toko?', icon: ClockIcon },
  { label: 'Kapasitas Mesin', query: 'Berapa kapasitas maksimal per mesin?', icon: WasherIcon },
  { label: 'Cek Omzet & Laporan', query: 'Berapa omzet dan jumlah pelanggan hari ini?', icon: ChartBarIcon, ownerOnly: true }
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

function formatTimeNow() {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export default function FloatingAIChat({ open: controlledOpen, onOpenChange, user } = {}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next) => {
    const value = typeof next === 'function' ? next(open) : next;
    if (onOpenChange) onOpenChange(value);
    else setInternalOpen(value);
  };
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [copiedIdx, setCopiedIdx] = useState(null);
  const messagesEndRef = useRef(null);
  const hasConversation = messages.length > 0;
  const greetingName = user?.name || (user?.role === 'owner' ? 'Owner' : 'Kasir');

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

  function handleCopy(text, idx) {
    navigator.clipboard?.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  }

  return (
    <div className={`widi-ai-widget no-print${open ? ' is-open' : ''}`}>
      {open && (
        <section className="widi-ai-panel" role="dialog" aria-label="Asisten Widi Laundry">
          <header className="widi-ai-topbar">
            <div className="widi-ai-topbar-id">
              <span className="widi-ai-avatar">
                <RobotChatIcon size={20} />
              </span>
              <div>
                <div className="widi-ai-topbar-title">Asisten Widi Laundry</div>
                <div className="widi-ai-status">
                  <span className="widi-ai-dot" aria-hidden="true" />
                  <span>Online</span>
                </div>
              </div>
            </div>
            <div className="widi-ai-topbar-actions">
              <button
                type="button"
                className="widi-ai-icon-btn"
                aria-label="Tutup asisten AI"
                title="Tutup"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>
          </header>

          {error && (
            <Alert
              variant="danger"
              dismissible
              onClose={() => setError('')}
              className="widi-ai-alert py-2 px-3 small"
            >
              {error}
            </Alert>
          )}

          <div className="widi-ai-content">
            {hasConversation ? (
              <div className="widi-ai-messages">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`widi-ai-msg d-flex flex-column ${m.role === 'user' ? 'align-items-end' : 'align-items-start'}`}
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
                  <div className="widi-ai-msg widi-ai-msg--typing d-flex justify-content-start">
                    <div className="widi-ai-bubble is-assistant widi-ai-typing" role="status" aria-live="polite">
                      <span className="widi-ai-typing-dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                      <span className="widi-ai-typing-label">Menganalisis data...</span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            ) : (
              <div className="widi-ai-welcome">
                <span className="widi-ai-welcome-logo">
                  <RobotChatIcon size={42} />
                </span>
                <div className="widi-ai-welcome-greeting">Halo {greetingName},</div>
                <h2 className="widi-ai-welcome-title">Selamat datang! Ada yang bisa dibantu?</h2>
                <p className="widi-ai-welcome-text">
                  Silakan pilih pertanyaan cepat di bawah atau ketik pertanyaan seputar Widi Laundry.
                </p>
              </div>
            )}
          </div>

          <div className="widi-ai-composer">
            <div className="widi-ai-chips" aria-label="Pertanyaan cepat">
              {QUICK_PROMPTS.filter((q) => !q.ownerOnly || user?.canReadReports).map((q) => {
                const Icon = q.icon;
                return (
                  <button
                    key={q.label}
                    type="button"
                    disabled={sending}
                    onClick={() => sendQuestion(q.query)}
                    className="widi-ai-chip"
                  >
                    <span className="widi-ai-chip-icon" aria-hidden="true">
                      <Icon size={15} />
                    </span>
                    <span>{q.label}</span>
                  </button>
                );
              })}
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
                aria-label="Tulis pertanyaan"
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
        </section>
      )}

      <button
        type="button"
        className="widi-ai-fab"
        aria-label={open ? 'Tutup Asisten Widi Laundry' : 'Buka Asisten Widi Laundry'}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <RobotChatIcon size={28} />
      </button>
    </div>
  );
}
