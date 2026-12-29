export const VERIFICATION_CODE_LENGTH = 6;
export const VERIFICATION_CODE_EXPIRY_SECONDS = 30 * 60;
export const VERIFICATION_CODE_ALLOWED_ATTEMPTS = 3;
export const PENDING_REGISTRATION_COOKIE = 'pending_registration';
export const PENDING_REGISTRATION_EXPIRY_SECONDS = 7 * 24 * 60 * 60;
export const KNOWN_BROWSER_COOKIE = 'known_browser';
export const KNOWN_BROWSER_EXPIRY_SECONDS = 365 * 24 * 60 * 60;
export const CODE_EMAIL_PATHS = [
  '/sign-up/email',
  '/email-otp/request-password-reset',
  '/email-otp/send-verification-otp',
];
/** A working day. Customers keep the session of the library. */
export const STAFF_SESSION_HOURS = 12;
export const PASSWORD_CONFIRMATION_MINUTES = 15;
export const PASSKEY_CHANGE_PATHS = [
  '/passkey/delete-passkey',
  '/passkey/generate-register-options',
  '/passkey/verify-registration',
];
/** A passkey belongs to its domain forever, so a new domain needs new ones. */
export const PASSKEY_DOMAINS = {
  production: 'breathecoherence.com',
  preview: 'breathecoherence-stg.vercel.app',
  development: 'localhost',
};
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_NAME_LENGTH = 100;
export const MAX_PASSWORD_LENGTH = 128;
export const UNUSED_AUTH_PATHS = [
  '/account-info',
  '/admin/get-user',
  '/admin/has-permission',
  '/admin/impersonate-user',
  '/admin/list-user-sessions',
  '/admin/list-users',
  '/admin/revoke-user-session',
  '/admin/revoke-user-sessions',
  '/admin/set-role',
  '/admin/set-user-password',
  '/admin/stop-impersonating',
  '/change-email',
  '/delete-user',
  '/delete-user/callback',
  '/email-otp/check-verification-otp',
  '/forget-password/email-otp',
  '/get-access-token',
  '/link-social',
  '/list-accounts',
  '/list-sessions',
  '/passkey/list-user-passkeys',
  '/passkey/update-passkey',
  '/refresh-token',
  '/request-password-reset',
  '/reset-password',
  '/revoke-other-sessions',
  '/revoke-session',
  '/revoke-sessions',
  '/send-verification-email',
  '/sign-in/email-otp',
  '/sign-in/social',
  '/two-factor/get-totp-uri',
  '/two-factor/send-otp',
  '/two-factor/verify-otp',
  '/unlink-account',
  '/update-session',
  '/verify-email',
  '/verify-password',
];
/** Each environment trusts only its own pages, so none can act on another one. */
export const AUTH_ALLOWED_HOSTS = {
  production: ['www.breathecoherence.com'],
  preview: ['breathecoherence-stg.vercel.app'],
  development: ['localhost:*'],
};
