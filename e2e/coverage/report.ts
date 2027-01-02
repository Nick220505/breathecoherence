import { CoverageReport } from 'monocart-coverage-reports';

import { SERVICES_URL } from '../services/settings';
import {
  coverageOptions,
  MINIMUM_PERCENTAGE,
  SERVER_COVERAGE_FOLDER,
} from './options';

/** Runs after the last test, while the store is still open. */
export default async function reportCoverage(): Promise<void> {
  await fetch(`${SERVICES_URL}/save-coverage`, { method: 'POST' });

  const report = new CoverageReport(coverageOptions);
  await report.addFromDir(SERVER_COVERAGE_FOLDER);
  const results = await report.generate();
  if (!results) throw new Error('The coverage could not be calculated');

  const { statements, branches, functions, lines } = results.summary;
  const missing = Object.entries({ statements, branches, functions, lines })
    .filter(([, { pct }]) => Number(pct) < MINIMUM_PERCENTAGE)
    .map(([name, { pct }]) => `${name} ${pct}%`);
  if (missing.length > 0)
    throw new Error(
      `The browser tests must cover ${MINIMUM_PERCENTAGE}%: ${missing.join(', ')}`,
    );
}
