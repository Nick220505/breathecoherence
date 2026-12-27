import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

const animatedFiles = readdirSync(import.meta.dirname)
  .filter((file) => /(?<!\.test)\.tsx$/.test(file))
  .map((file) => ({
    file,
    source: readFileSync(path.join(import.meta.dirname, file), 'utf8'),
  }))
  .filter(({ source }) => source.includes('data-closed:animate-out'));

describe('Closing animations', () => {
  test.each(animatedFiles)(
    '$file stays hidden after its closing animation',
    ({ source }) => {
      const count = (className: string) => source.split(className).length - 1;

      expect(count('data-closed:fill-mode-forwards')).toBe(
        count('data-closed:animate-out'),
      );
    },
  );

  test('covers the dialogs and the side panels', () => {
    const files = animatedFiles.map(({ file }) => file);

    expect(files).toEqual(
      expect.arrayContaining(['alert-dialog.tsx', 'dialog.tsx', 'sheet.tsx']),
    );
  });
});
