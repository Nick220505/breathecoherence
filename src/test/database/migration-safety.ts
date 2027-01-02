/** Migrations before this one ran before the rule existed. */
const FIRST_CHECKED_MIGRATION = 34;
const STATEMENT_BREAKPOINT = '--> statement-breakpoint';
const REASON_PATTERN = /^\s*-- safe: \S/m;
const COMMENT_PATTERN = /--.*$/gm;
const CREATED_TABLE_PATTERN =
  /\bcreate table (?:if not exists )?(?:"public"\.)?"(\w+)"/gi;
const CHANGED_TABLE_PATTERN =
  /\b(?:alter table|on|from|truncate(?: table)?) (?:only )?(?:"public"\.)?"(\w+)"/i;

const BREAKING_CHANGES: { change: string; pattern: RegExp }[] = [
  {
    change: 'removes something',
    pattern: /\bdrop (?:table|column|type|view|schema|default)\b/i,
  },
  { change: 'renames something', pattern: /\brename\b/i },
  { change: 'requires a value', pattern: /\bset not null\b/i },
  {
    change: 'adds a required column without a default',
    pattern: /\badd column\b(?![^]*\b(?:default|generated)\b)[^]*\bnot null\b/i,
  },
  {
    change: 'changes the type of a column',
    pattern: /\balter column "\w+" (?:set data )?type\b/i,
  },
  {
    change: 'rejects values that were valid',
    pattern:
      /\badd constraint "\w+" (?:check|unique|exclude)\b|\bcreate unique index\b/i,
  },
  { change: 'deletes data', pattern: /\b(?:delete from|truncate)\b/i },
];

export function isCheckedMigration(fileName: string): boolean {
  return Number.parseInt(fileName, 10) >= FIRST_CHECKED_MIGRATION;
}

/**
 * The statements that could break the version of the site that is still running,
 * unless they say why they do not.
 */
export function findBreakingChanges(migration: string): string[] {
  const newTables = new Set(
    [...migration.matchAll(CREATED_TABLE_PATTERN)].map(([, table]) => table),
  );

  return migration.split(STATEMENT_BREAKPOINT).flatMap((statement) => {
    const query = statement.replaceAll(COMMENT_PATTERN, '').trim();
    const [, table] = CHANGED_TABLE_PATTERN.exec(query) ?? [];
    if (REASON_PATTERN.test(statement) || newTables.has(table)) return [];

    return BREAKING_CHANGES.filter(({ pattern }) => pattern.test(query)).map(
      ({ change }) => `${change}: ${query}`,
    );
  });
}
