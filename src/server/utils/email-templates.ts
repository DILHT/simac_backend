/**
 * Email templates as functions returning { html, text }.
 *
 * Keep templates SIMPLE. Pretty marketing emails are designer work;
 * transactional auth emails just need to be clear and arrive in inboxes.
 * Heavy CSS triggers spam filters.
 */

import { env } from "@/config/env";
import { OTP_EXPIRY_MINUTES } from "@/server/utils/otp";

const baseStyles = `
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  color: #1a1a1a;
  line-height: 1.6;
  max-width: 560px;
  margin: 0 auto;
  padding: 24px;
`;

const buttonStyles = `
  display: inline-block;
  background: #5C1B23;
  color: #ffffff !important;
  padding: 12px 24px;
  text-decoration: none;
  border-radius: 6px;
  font-weight: 600;
  margin: 16px 0;
`;

const codeBoxStyles = `
  background: #f4f4f4;
  border: 2px dashed #5C1B23;
  border-radius: 8px;
  padding: 20px;
  text-align: center;
  font-size: 32px;
  font-weight: 700;
  letter-spacing: 8px;
  color: #5C1B23;
  margin: 24px 0;
`;

// ─── Login 2FA OTP ────────────────────────────────────────────────
export const loginOtpTemplate = (otp: string, firstName?: string) => ({
  subject: "Your SIMAC login code",
  html: `
    <div style="${baseStyles}">
      <h2 style="color: #5C1B23;">Login verification</h2>
      <p>Hi ${firstName ?? ""},</p>
      <p>Your login code:</p>
      <div style="${codeBoxStyles}">${otp}</div>
      <p>Expires in <strong>${OTP_EXPIRY_MINUTES} minutes</strong>.</p>
      <p style="color: #666; font-size: 14px;">
        If this wasn't you, change your password immediately.
      </p>
    </div>
  `,
  text: `Hi ${firstName ?? ""},\n\nYour login code: ${otp}\n\nExpires in ${OTP_EXPIRY_MINUTES} minutes.\n\nIf this wasn't you, change your password.`,
});

// ─── OTP verification ─────────────────────────────────────────────
export const otpVerificationTemplate = (otp: string, firstName: string) => ({
  subject: `Your SIMAC verification code: ${otp}`,
  html: `
    <div style="${baseStyles}">
      <h2 style="color: #5C1B23;">Welcome to SIMAC, ${firstName}!</h2>
      <p>Use the code below to verify your email address:</p>
      <div style="${codeBoxStyles}">${otp}</div>
      <p>This code expires in <strong>10 minutes</strong>.</p>
      <p style="color: #666; font-size: 14px;">
        If you didn't create an account, you can safely ignore this email.
      </p>
    </div>
  `,
  text: `Welcome to SIMAC, ${firstName}!\n\nYour verification code: ${otp}\n\nThis code expires in 10 minutes.\n\nIf you didn't create an account, ignore this email.`,
});

// ─── Password reset ───────────────────────────────────────────────
export const passwordResetTemplate = (resetUrl: string, firstName: string) => ({
  subject: "Reset your SIMAC password",
  html: `
    <div style="${baseStyles}">
      <h2 style="color: #5C1B23;">Password reset request</h2>
      <p>Hi ${firstName},</p>
      <p>We received a request to reset your password. Click the button below:</p>
      <p><a href="${resetUrl}" style="${buttonStyles}">Reset Password</a></p>
      <p>Or paste this link in your browser:</p>
      <p style="word-break: break-all; color: #666; font-size: 13px;">${resetUrl}</p>
      <p>This link expires in <strong>30 minutes</strong>.</p>
      <p style="color: #666; font-size: 14px;">
        If you didn't request this, you can safely ignore this email. Your password won't change.
      </p>
    </div>
  `,
  text: `Hi ${firstName},\n\nReset your password: ${resetUrl}\n\nThis link expires in 30 minutes.\n\nIf you didn't request this, ignore this email.`,
});

// ─── Admin invite ─────────────────────────────────────────────────
export const inviteUserTemplate = (
  inviteUrl: string,
  firstName: string,
  role: string,
  inviterName: string,
) => ({
  subject: `You've been invited to SIMAC`,
  html: `
    <div style="${baseStyles}">
      <h2 style="color: #5C1B23;">Welcome to SIMAC, ${firstName}!</h2>
      <p>${inviterName} has invited you to join SIMAC as a <strong>${role}</strong>.</p>
      <p>Click the button below to set your password and activate your account:</p>
      <p><a href="${inviteUrl}" style="${buttonStyles}">Set Password & Activate</a></p>
      <p>Or paste this link in your browser:</p>
      <p style="word-break: break-all; color: #666; font-size: 13px;">${inviteUrl}</p>
      <p>This invite expires in <strong>7 days</strong>.</p>
    </div>
  `,
  text: `Hi ${firstName},\n\n${inviterName} has invited you to join SIMAC as ${role}.\n\nSet your password: ${inviteUrl}\n\nThis invite expires in 7 days.`,
});

// ─── Application approved ────────────────────────────────────────
export const applicationApprovedTemplate = (
  setPasswordUrl: string,
  firstName: string,
) => ({
  subject: "Your SIMAC application has been approved!",
  html: `
    <div style="${baseStyles}">
      <h2 style="color: #5C1B23;">Congratulations, ${firstName}!</h2>
      <p>Your application to SIMAC has been approved. We're excited to have you.</p>
      <p>Click below to set your password and access your student account:</p>
      <p><a href="${setPasswordUrl}" style="${buttonStyles}">Set Password</a></p>
      <p>Or paste this link in your browser:</p>
      <p style="word-break: break-all; color: #666; font-size: 13px;">${setPasswordUrl}</p>
      <p>This link expires in <strong>7 days</strong>.</p>
    </div>
  `,
  text: `Congrats ${firstName}!\n\nYour application is approved.\n\nSet your password: ${setPasswordUrl}\n\nExpires in 7 days.`,
});

// ─── Helper: build URLs from frontend base ───────────────────────
export const frontendUrl = (path: string): string => {
  const base = env.FRONTEND_URL.replace(/\/$/, "");
  return `${base}${path}`;
};