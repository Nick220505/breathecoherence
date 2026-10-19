import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

const projectRoot = path.resolve(import.meta.dirname, '..');
const sourceDirectory = path.join(projectRoot, 'src');
const environmentVariablePattern = /process\.env\.([A-Z0-9_]+)/g;
const ignoredVariableNames = new Set(['NODE_ENV']);

const getSourceFiles = () =>
  readdirSync(sourceDirectory, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .map((file) => path.join(sourceDirectory, file));

const getEnvironmentVariableNames = () => {
  const names = new Set<string>();

  for (const file of getSourceFiles()) {
    const source = readFileSync(file, 'utf8');

    for (const [, name] of source.matchAll(environmentVariablePattern)) {
      if (!ignoredVariableNames.has(name)) names.add(name);
    }
  }

  return [...names].sort();
};

describe('README environment variables', () => {
  test('every environment variable referenced in src is documented in README.md', () => {
    const readme = readFileSync(path.join(projectRoot, 'README.md'), 'utf8');
    const undocumentedVariables = getEnvironmentVariableNames().filter(
      (name) => !readme.includes(name),
    );

    expect(undocumentedVariables).toEqual([]);
  });
});
