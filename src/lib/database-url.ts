const LOCAL_HOSTS = ['127.0.0.1', 'localhost', '[::1]'];

/**
 * `sslmode=require` encrypts but accepts any certificate, so a remote database
 * always has to prove who it is, whatever the address says.
 */
export function getVerifiedDatabaseUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  if (LOCAL_HOSTS.includes(url.hostname)) return databaseUrl;

  url.searchParams.set('sslmode', 'verify-full');
  return url.toString();
}
