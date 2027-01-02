export const PASSWORD = 'only-for-browser-tests';

export const staff = {
  admin: { id: 'admin', name: 'Ada Admin', email: 'admin@example.com' },
  employee: {
    id: 'employee',
    name: 'Emma Employee',
    email: 'employee@example.com',
  },
};

export type StaffRole = keyof typeof staff;

export function getSessionFile(role: StaffRole): string {
  return `e2e/.auth/${role}.json`;
}
