import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

import { getMissingEnvironmentVariables } from '../src/lib/environment';

const projectRoot = path.resolve(import.meta.dirname, '..');
const sourceDirectory = path.join(projectRoot, 'src');
const environmentVariablePattern = /process\.env\.([A-Z0-9_]+)/g;
const ignoredVariableNames = new Set(['NODE_ENV']);
const optionalVariableNames = [
  'NEXT_PUBLIC_BOT_CHECK',
  'PAYPAL_ENV',
  'TEST_DATABASE_URL',
  'VERCEL_ENV',
];

interface PackageJson {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
}

const readmeBadgeDependencies: Record<string, string> = {
  'Next.js': 'next',
  React: 'react',
  TypeScript: '@typescript/native',
  Drizzle: 'drizzle-orm',
  'next--intl': 'next-intl',
};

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

  test('every required environment variable is checked when the server starts', () => {
    const checkedVariables = getMissingEnvironmentVariables({}).join(' ');
    const uncheckedVariables = getEnvironmentVariableNames().filter(
      (name) =>
        !optionalVariableNames.includes(name) &&
        !checkedVariables.includes(name),
    );

    expect(uncheckedVariables).toEqual([]);
  });
});

describe('README badges', () => {
  test('every README badge reports the version declared in package.json', () => {
    const readme = readFileSync(path.join(projectRoot, 'README.md'), 'utf8');
    const packageJson: PackageJson = JSON.parse(
      readFileSync(path.join(projectRoot, 'package.json'), 'utf8'),
    );
    const declaredVersions = {
      ...packageJson.dependencies,
      ...packageJson.devDependencies,
    };

    for (const [badgeLabel, dependency] of Object.entries(
      readmeBadgeDependencies,
    )) {
      const declaredVersion = declaredVersions[dependency].replace(
        /^(npm:typescript@)?[\^~]/,
        '',
      );
      const badgeVersion =
        readme.match(new RegExp(`badge/${badgeLabel}-([\\d.]+)`))?.[1] ?? '';

      expect(badgeVersion, `Missing ${dependency} badge`).not.toBe('');
      expect(
        declaredVersion === badgeVersion ||
          declaredVersion.startsWith(`${badgeVersion}.`),
      ).toBe(true);
    }
  });
});
