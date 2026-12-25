import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

import {
  DASHBOARD_NAMESPACES,
  getDashboardMessages,
  getSharedMessages,
  SERVER_ONLY_NAMESPACES,
} from '@/i18n/client-messages';

import en from './en.json';

const sourceDirectory = path.resolve(import.meta.dirname, '..');
const dashboardDirectory = `${path.sep}(admin)${path.sep}`;

const clientUsage = new Map<string, string[]>();
for (const file of readdirSync(sourceDirectory, {
  recursive: true,
  encoding: 'utf8',
})) {
  if (!/(?<!\.test)\.tsx?$/.test(file)) continue;
  const source = readFileSync(path.join(sourceDirectory, file), 'utf8');

  for (const [, namespace = ''] of source.matchAll(
    /useTranslations\('(\w+)'\)/g,
  )) {
    clientUsage.set(namespace, [...(clientUsage.get(namespace) ?? []), file]);
  }
}

const namespaces = Object.keys(en).sort();
const isDashboardFile = (file: string) => file.includes(dashboardDirectory);

describe('Messages sent to the browser', () => {
  test('only namespaces without useTranslations stay on the server', () => {
    const serverOnly = namespaces.filter(
      (namespace) => !clientUsage.has(namespace),
    );

    expect([...SERVER_ONLY_NAMESPACES].sort()).toEqual(serverOnly);
  });

  test('only namespaces used in the dashboard alone wait for the dashboard', () => {
    const dashboardOnly = namespaces.filter((namespace) =>
      clientUsage.get(namespace)?.every(isDashboardFile),
    );

    expect([...DASHBOARD_NAMESPACES].sort()).toEqual(dashboardOnly);
  });

  test('every other namespace reaches every page', () => {
    const shared = Object.keys(getSharedMessages(en));
    const dashboard = Object.keys(getDashboardMessages(en));

    expect([...shared, ...dashboard, ...SERVER_ONLY_NAMESPACES].sort()).toEqual(
      namespaces,
    );
    expect(shared).toContain('CartButton');
    expect(dashboard).toContain('ProductTable');
  });
});
