import type { Page } from '@playwright/test';
import { CoverageReport } from 'monocart-coverage-reports';

import { coverageOptions } from '../coverage/options';

export async function startCoverage(page: Page): Promise<void> {
  if (process.env.E2E_COVERAGE)
    await page.coverage.startJSCoverage({ resetOnNavigation: false });
}

export async function saveCoverage(page: Page): Promise<void> {
  if (!process.env.E2E_COVERAGE) return;

  const coverage = await page.coverage.stopJSCoverage();
  if (coverage.length > 0)
    await new CoverageReport(coverageOptions).add(coverage);
}

/** Leaving a page loses what the browser counted, so it is saved before. */
export async function keepCoverage(page: Page): Promise<void> {
  await saveCoverage(page);
  await startCoverage(page);
}
