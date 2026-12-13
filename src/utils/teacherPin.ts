const PIN_SALT = 'ck-teacher-pin-v3:';

// Salted SHA-256 digest of default 4-digit PIN (5879)
export const DEFAULT_TEACHER_PIN_HASH =
  '148fda14eea7f75b597d2ebe2d28834e38cbaaf6f4151ad261739b52df53a7dd';

export function isValidTeacherPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export async function hashTeacherPin(pin: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${PIN_SALT}${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyTeacherPin(candidate: string, storedHash?: string): Promise<boolean> {
  if (!isValidTeacherPin(candidate)) return false;
  const expected =
    storedHash && /^[0-9a-f]{64}$/.test(storedHash) ? storedHash : DEFAULT_TEACHER_PIN_HASH;
  const actual = await hashTeacherPin(candidate);
  return actual === expected;
}
