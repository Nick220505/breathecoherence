import type { Instrumentation } from 'next';

import { getMissingEnvironmentVariables } from '@/lib/environment';
import { sendErrorAlert } from '@/lib/error-alerts';

export async function register() {
  const missingVariables = getMissingEnvironmentVariables(process.env);
  if (missingVariables.length === 0) return;

  const title = 'Some environment variables are missing';
  const error = new Error(missingVariables.join(', '));
  console.error(title, error.message);
  await sendErrorAlert(title, error);
}

export async function onRequestError(
  ...[error, , { routePath }]: Parameters<Instrumentation.onRequestError>
) {
  await sendErrorAlert(`Unhandled error in ${routePath}`, error);
}
