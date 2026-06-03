export function normalizeOptionalString(value?: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

const SENSITIVE_KEY_PATTERNS = [
  /password/i, /token/i, /secret/i, /credential/i, /apikey/i,
  /hash/i, /salt/i, /pin/i, /cvv/i, /private/i, /passphrase/i,
];

export function sanitizeMetadata(
  obj: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEY_PATTERNS.some((p) => p.test(key))) continue;
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      result[key] = sanitizeMetadata(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }
  return result;
}
