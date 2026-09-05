import bcrypt from 'bcryptjs';

/**
 * Password hashing utility.
 *
 * Centralizes:
 *   - The cost factor (so we can raise it project-wide later)
 *   - The hash + verify functions (always use bcrypt.compare — never ===)
 *   - Password-strength validation (single source of truth)
 *
 * If we ever swap to argon2, only this file changes.
 */

const BCRYPT_COST  = 10;

/**
 * Hash a plaintext password.
 * ~80ms at cost 10. Always await.
 */
export const hashPassword = async (plaintext: string): Promise<string> => {
    return await bcrypt.hash(plaintext, BCRYPT_COST);
};

/**
 * Constant-time comparison of a plaintext password against a stored hash.
 * Returns true if they match, false otherwise.
 *
 * Never use `===` for this — bcrypt.compare is timing-safe.
 */

export const verifyPassword = async (plaintext:string, hash: string): Promise<boolean> => {
    if(!plaintext || !hash) return false; // Handle null/undefined inputs gracefully
    return bcrypt.compare(plaintext, hash);
};

/**
 * Validate password strength.
 *
 * Rules (deliberately moderate — too strict pushes users to "Password123!"
 * patterns that are actually easier to guess than long random passphrases):
 *   - 8+ characters
 *   - At least one letter
 *   - At least one number
 *
 * We do NOT require special chars or mixed case — modern guidance (NIST 800-63B)
 * deprecates those rules in favor of length + breach checking.
 */

export type PasswordValidation = {
    ok : boolean;
    reason?: string;
};

export const validatePasswordStrength = (plaintext: string): PasswordValidation => {
if (typeof plaintext !== 'string') {
    return { ok: false, reason: 'Password must be a string.' };
}

if (plaintext.length < 8){
    return { ok: false, reason: 'Password must be at least 8 characters long.' };
}

if (plaintext.length > 128) {
    // Defensive: bcrypt silently truncates at 72 bytes, but we reject early
    // to avoid confusing "your 200-char password is the same as its first 72 chars"
    return { ok: false, reason: "Password must be at most 128 characters" };
  }

if (!/[a-zA-Z]/.test(plaintext)) {
    return { ok: false, reason: "Password must contain at least one letter" };
  }
  if (!/[0-9]/.test(plaintext)) {
    return { ok: false, reason: "Password must contain at least one number" };
  }

return {ok : true };
}