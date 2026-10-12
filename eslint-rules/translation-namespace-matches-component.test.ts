import { RuleTester } from 'eslint';
import { describe, it } from 'vitest';

import { translationNamespaceMatchesComponent } from './translation-namespace-matches-component';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

ruleTester.run(
  'translation-namespace-matches-component',
  translationNamespaceMatchesComponent,
  {
    valid: [
      {
        name: 'function component using its own namespace',
        code: `
          export function OrderStatusTooltip() {
            const t = useTranslations('OrderStatusTooltip');
            return <p>{t('orderCount')}</p>;
          }
        `,
      },
      {
        name: 'arrow function component using its own namespace',
        code: `
          export const ChatHeader = () => {
            const t = useTranslations('ChatHeader');
            return <h2>{t('title')}</h2>;
          };
        `,
      },
      {
        name: 'async server component using getTranslations',
        code: `
          export default async function AccountPage() {
            const t = await getTranslations('AccountPage');
            return <h1>{t('title')}</h1>;
          }
        `,
      },
      {
        name: 'getTranslations with a namespace option',
        code: `
          export default async function AccountPage({ locale }) {
            const t = await getTranslations({ locale, namespace: 'AccountPage' });
            return <h1>{t('title')}</h1>;
          }
        `,
      },
      {
        name: 'nested namespace under the component name',
        code: `
          export function UserTable() {
            const t = useTranslations('UserTable.roles');
            return <span>{t('admin')}</span>;
          }
        `,
      },
      {
        name: 'generateMetadata using the namespace of the page in the same file',
        code: `
          export async function generateMetadata() {
            const t = await getTranslations('DashboardPage');
            return { title: t('title') };
          }

          export default async function DashboardPage() {
            const t = await getTranslations('DashboardPage');
            return <h1>{t('title')}</h1>;
          }
        `,
      },
      {
        name: 'helper function inside a component uses the component name',
        code: `
          export function ProductCard() {
            const t = useTranslations('ProductCard');
            const getLabel = () => t('addToCart');
            return <button>{getLabel()}</button>;
          }
        `,
      },
    ],
    invalid: [
      {
        name: 'component borrowing a sibling namespace',
        code: `
          export function OrderStatusTooltip() {
            const t = useTranslations('OrderStatusChart');
            return <p>{t('orderCount')}</p>;
          }
        `,
        errors: [
          {
            messageId: 'mismatch',
            data: {
              namespace: 'OrderStatusChart',
              componentName: 'OrderStatusTooltip',
            },
          },
        ],
      },
      {
        name: 'arrow function component borrowing a parent namespace',
        code: `
          export const AccountForm = () => {
            const t = useTranslations('AccountPage');
            return <form>{t('save')}</form>;
          };
        `,
        errors: [
          {
            messageId: 'mismatch',
            data: { namespace: 'AccountPage', componentName: 'AccountForm' },
          },
        ],
      },
      {
        name: 'namespace that only shares a prefix with the component name',
        code: `
          export function UserTable() {
            const t = useTranslations('UserTableRow');
            return <span>{t('name')}</span>;
          }
        `,
        errors: [{ messageId: 'mismatch' }],
      },
      {
        name: 'generateMetadata using a namespace no component in the file has',
        code: `
          export async function generateMetadata() {
            const t = await getTranslations('DashboardLayout');
            return { title: t('title') };
          }

          export default async function DashboardPage() {
            return null;
          }
        `,
        errors: [
          {
            messageId: 'mismatch',
            data: {
              namespace: 'DashboardLayout',
              componentName: 'DashboardPage',
            },
          },
        ],
      },
      {
        name: 'translation call without a namespace',
        code: `
          export function Footer() {
            const t = useTranslations();
            return <footer>{t('Footer.copyright')}</footer>;
          }
        `,
        errors: [{ messageId: 'missing', data: { componentName: 'Footer' } }],
      },
      {
        name: 'namespace that is not a string literal',
        code: `
          const namespace = 'Footer';

          export function Footer() {
            const t = useTranslations(namespace);
            return <footer>{t('copyright')}</footer>;
          }
        `,
        errors: [{ messageId: 'dynamic' }],
      },
    ],
  },
);
