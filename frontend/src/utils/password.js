export const PASSWORD_RULES = [
  { label: 'Minimal 8 karakter', test: (value) => value.length >= 8 },
  { label: 'Huruf besar dan huruf kecil', test: (value) => /[a-z]/.test(value) && /[A-Z]/.test(value) },
  { label: 'Minimal 1 angka', test: (value) => /\d/.test(value) },
  { label: 'Minimal 1 simbol', test: (value) => /[^A-Za-z0-9]/.test(value) }
];

// 4 syarat -> 5 label: 0-1 lemah, 2 cukup, 3-4 kuat.
const STRENGTH_STEPS = [
  { label: 'Sangat Lemah', color: '#DC2626' },
  { label: 'Lemah', color: '#DC2626' },
  { label: 'Cukup', color: '#F59E0B' },
  { label: 'Kuat', color: '#16A34A' },
  { label: 'Sangat Kuat', color: '#16A34A' }
];

export function getPasswordStrength(value) {
  if (!value) return { label: 'Sangat Lemah', color: '#9CA3AF', percent: 0, passed: PASSWORD_RULES.map(() => false) };
  const passed = PASSWORD_RULES.map((rule) => rule.test(value));
  const count = passed.filter(Boolean).length;
  return {
    ...STRENGTH_STEPS[count],
    percent: (count / PASSWORD_RULES.length) * 100,
    passed
  };
}
