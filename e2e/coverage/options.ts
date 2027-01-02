import { relative } from 'node:path';

import type { CoverageReportOptions } from 'monocart-coverage-reports';
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from 'typescript';
import { z } from 'zod';

export const SERVER_COVERAGE_FOLDER = './coverage/browser-tests-server';
export const MINIMUM_PERCENTAGE = 80;

const isMeasured = (filePath: string): boolean =>
  /^src\/.+\.tsx?$/.test(filePath) &&
  !/^src\/(test|messages|drizzle)\/|\.test\.tsx?$|\/(schema|types)\.ts$|\.d\.ts$/.test(
    filePath,
  );

const toProjectPath = (filePath: string): string =>
  relative(process.cwd(), filePath).replaceAll('\\', '/');

const sourceMapSchema = z.looseObject({
  sections: z.array(
    z.looseObject({ map: z.looseObject({ sources: z.array(z.string()) }) }),
  ),
});

/**
 * Turbopack fills the space between two files with sections that have no
 * source. The report rejects a whole map because of them, so they are removed.
 */
const removeEmptySections = (sourceMap: unknown): unknown => {
  const { success, data } = sourceMapSchema.safeParse(sourceMap);
  if (!success) return sourceMap;

  return {
    ...data,
    sections: data.sections.filter(({ map }) => map.sources.length > 0),
  };
};

interface UntestedFile {
  source: string;
  sourceMap: unknown;
}

/** Files that no test loads count as not covered instead of being left out. */
const compileUntestedFile = async (file: UntestedFile): Promise<void> => {
  const { outputText, sourceMapText } = transpileModule(file.source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ESNext,
      target: ScriptTarget.ESNext,
      sourceMap: true,
      inlineSources: true,
    },
    fileName: 'file.tsx',
  });
  file.source = outputText;
  file.sourceMap = JSON.parse(sourceMapText ?? '{}');
};

export const coverageOptions: CoverageReportOptions = {
  name: 'Browser tests',
  outputDir: './coverage/browser-tests',
  reports: ['v8', 'console-summary', 'json-summary', 'raw'],
  sourceMapResolver: async (url, loadSourceMap) =>
    removeEmptySections(await loadSourceMap(url)),
  entryFilter: ({ url }) =>
    url.includes('/_next/static/chunks/') || url.includes('/.next/server/'),
  // Turbopack names the browser files `[project]/src/...`.
  sourcePath: (filePath) => filePath.replace(/^\[project\]\//, ''),
  sourceFilter: isMeasured,
  outputFilter: ({ sourcePath }) => isMeasured(sourcePath ?? ''),
  all: {
    dir: './src',
    filter: (filePath) => isMeasured(toProjectPath(filePath)),
    transformer: compileUntestedFile,
  },
};
