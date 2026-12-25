import { config } from '@/config';

export function checkEmail(email: string): string | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? null : 'Enter a valid email address.';
}

export function checkNewPassword(password: string): string | null {
  return password.length >= config.passwordMinLength
    ? null
    : `Use a password with at least ${config.passwordMinLength} characters.`;
}

export function checkPasswordPresent(password: string): string | null {
  return password ? null : 'Enter your password.';
}

export function checkCodePresent(code: string): string | null {
  return code.trim() ? null : 'Enter the code from the email.';
}
