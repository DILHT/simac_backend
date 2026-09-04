import type { Request } from "express";

export function generateTxRef() {
  return `SIMAC-DON-${Date.now()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

/** Quotable handle for a goods offer — shown to the donor, used in replies. */
export function generateInKindReference() {
  return `SIMAC-GIFT-${Date.now()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export function splitFullName(fullName: string) {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] ?? fullName.trim();
  const lastName = parts.slice(1).join(" ") || firstName;
  return { firstName, lastName };
}

export function getBaseUrl(req: Request) {
  return `${req.protocol}://${req.get("host")}`;
}
