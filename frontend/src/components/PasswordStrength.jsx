import { PASSWORD_RULES, getPasswordStrength } from '../utils/password';

export default function PasswordStrength({ value }) {
  const strength = getPasswordStrength(value);

  return (
    <div className="mt-2" aria-live="polite">
      <div className="d-flex justify-content-between align-items-center small mb-1">
        <span style={{ color: 'var(--text-muted)' }}>Kekuatan kata sandi</span>
        <span className="fw-semibold" style={{ color: strength.color }}>
          {strength.label}
        </span>
      </div>
      <div style={{ height: '6px', borderRadius: '999px', backgroundColor: '#E5E7EB', overflow: 'hidden' }}>
        <div
          style={{
            width: `${strength.percent}%`,
            height: '100%',
            backgroundColor: strength.color,
            transition: 'width 0.2s ease, background-color 0.2s ease'
          }}
        />
      </div>
      <ul className="list-unstyled mt-2 mb-0 small" style={{ display: 'grid', gap: '0.3rem' }}>
        {PASSWORD_RULES.map((rule, index) => {
          const met = strength.passed[index];
          return (
            <li
              key={rule.label}
              className="d-flex align-items-center gap-2"
              style={{ color: met ? 'var(--text-primary)' : 'var(--text-muted)' }}
            >
              {met ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" fill="#16A34A" />
                  <path
                    d="M7.8 12.4L10.6 15.2L16.2 9.4"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.5" />
                </svg>
              )}
              {rule.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
