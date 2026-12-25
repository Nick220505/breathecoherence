import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { describe, expect, test } from 'vitest';

import { ORDER_STATUSES } from '@/features/orders/constants';
import { paymentMethodEnum } from '@/features/orders/schema';

import en from './en.json';
import es from './es.json';

interface TranslationUsage {
  literalKeys: Set<string>;
  keyPatterns: RegExp[];
  errorCodeNamespaces: Set<string>;
  unsupportedKeys: string[];
}

const sourceDirectory = path.resolve(import.meta.dirname, '..');
const translationFunctions = new Set(['useTranslations', 'getTranslations']);
const translatorMethods = new Set(['rich', 'markup', 'raw', 'has']);
const errorCodeKeyPattern = /^[A-Z]\w*Error$/;

const flattenMessages = (
  messages: object,
  prefix = '',
): Map<string, unknown> => {
  const flattened = new Map<string, unknown>();

  for (const [key, value] of Object.entries(messages)) {
    const keyPath = `${prefix}${key}`;
    if (typeof value === 'object' && value !== null) {
      for (const [nestedKey, nestedValue] of flattenMessages(
        value,
        `${keyPath}.`,
      )) {
        flattened.set(nestedKey, nestedValue);
      }
    } else {
      flattened.set(keyPath, value);
    }
  }

  return flattened;
};

const getPlaceholders = (message: unknown) => {
  if (typeof message !== 'string') return [];
  const placeholders = [...message.matchAll(/\{\s*(\w+)\s*[,}]/g)].map(
    ([, placeholder]) => placeholder,
  );
  return [...new Set(placeholders)].sort();
};

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getSourceFiles = () =>
  readdirSync(sourceDirectory, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .map((file) => path.join(sourceDirectory, file));

const getErrorClassNames = () => {
  const errorClassNames = new Set<string>();

  for (const file of getSourceFiles()) {
    if (!file.endsWith(`${path.sep}errors.ts`)) continue;
    const source = readFileSync(file, 'utf8');
    for (const [, className = ''] of source.matchAll(
      /class (\w+) extends Error/g,
    )) {
      errorClassNames.add(className);
    }
  }

  return errorClassNames;
};

const getNamespace = (argument: ts.Expression | undefined) => {
  if (!argument) return undefined;
  if (ts.isStringLiteralLike(argument)) return argument.text;
  if (!ts.isObjectLiteralExpression(argument)) return undefined;

  const namespaceProperty = argument.properties.find(
    (property) =>
      ts.isPropertyAssignment(property) &&
      ts.isIdentifier(property.name) &&
      property.name.text === 'namespace',
  );

  if (
    namespaceProperty &&
    ts.isPropertyAssignment(namespaceProperty) &&
    ts.isStringLiteralLike(namespaceProperty.initializer)
  ) {
    return namespaceProperty.initializer.text;
  }

  return undefined;
};

const getTranslatorCall = (
  node: ts.CallExpression,
  translators: Map<string, string>,
) => {
  const { expression } = node;

  if (ts.isIdentifier(expression) && translators.has(expression.text)) {
    return { namespace: translators.get(expression.text), method: 'call' };
  }

  if (
    ts.isPropertyAccessExpression(expression) &&
    ts.isIdentifier(expression.expression) &&
    translators.has(expression.expression.text) &&
    translatorMethods.has(expression.name.text)
  ) {
    return {
      namespace: translators.get(expression.expression.text),
      method: expression.name.text,
    };
  }

  return undefined;
};

const collectTranslationUsage = (): TranslationUsage => {
  const usage: TranslationUsage = {
    literalKeys: new Set(),
    keyPatterns: [],
    errorCodeNamespaces: new Set(),
    unsupportedKeys: [],
  };

  for (const file of getSourceFiles()) {
    const sourceFile = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const translators = new Map<string, string>();
    const checkedErrorCodes = new Set<string>();

    const visit = (node: ts.Node) => {
      if (
        ts.isVariableDeclaration(node) &&
        ts.isIdentifier(node.name) &&
        node.initializer
      ) {
        const initializer = ts.isAwaitExpression(node.initializer)
          ? node.initializer.expression
          : node.initializer;
        if (
          ts.isCallExpression(initializer) &&
          ts.isIdentifier(initializer.expression) &&
          translationFunctions.has(initializer.expression.text)
        ) {
          const namespace = getNamespace(initializer.arguments[0]);
          if (namespace) translators.set(node.name.text, namespace);
        }
      }

      if (ts.isCallExpression(node)) {
        const translatorCall = getTranslatorCall(node, translators);
        const [keyArgument] = node.arguments;

        if (translatorCall?.namespace && keyArgument) {
          const { namespace, method } = translatorCall;
          const keyText = keyArgument.getText(sourceFile);

          if (ts.isStringLiteralLike(keyArgument)) {
            usage.literalKeys.add(`${namespace}.${keyArgument.text}`);
          } else if (ts.isTemplateExpression(keyArgument)) {
            const pattern = keyArgument.templateSpans.reduce(
              (source, span) =>
                `${source}[^.]+${escapeRegExp(span.literal.text)}`,
              `^${escapeRegExp(`${namespace}.${keyArgument.head.text}`)}`,
            );
            usage.keyPatterns.push(new RegExp(`${pattern}$`));
          } else if (method === 'has') {
            checkedErrorCodes.add(keyText);
            usage.errorCodeNamespaces.add(namespace);
          } else if (!checkedErrorCodes.has(keyText)) {
            const { line } = sourceFile.getLineAndCharacterOfPosition(
              keyArgument.getStart(sourceFile),
            );
            const relativeFile = path
              .relative(path.dirname(sourceDirectory), file)
              .replaceAll(path.sep, '/');
            usage.unsupportedKeys.push(
              `${relativeFile}:${line + 1} ${keyText}`,
            );
          }
        }
      }

      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
  }

  return usage;
};

const enMessages = flattenMessages(en);
const esMessages = flattenMessages(es);
const enKeys = [...enMessages.keys()];
const esKeys = [...esMessages.keys()];
const translationUsage = collectTranslationUsage();
const errorClassNames = getErrorClassNames();

describe('Translation messages', () => {
  test('es.json has every key from en.json', () => {
    const missingInEs = enKeys.filter((key) => !esMessages.has(key));

    expect(missingInEs).toEqual([]);
  });

  test('en.json has every key from es.json', () => {
    const missingInEn = esKeys.filter((key) => !enMessages.has(key));

    expect(missingInEn).toEqual([]);
  });

  test('every translation is a non-empty string', () => {
    const emptyTranslations = [
      ...[...enMessages].map(([key, message]) => [`en: ${key}`, message]),
      ...[...esMessages].map(([key, message]) => [`es: ${key}`, message]),
    ]
      .filter(([, message]) => typeof message !== 'string' || !message.trim())
      .map(([key]) => key);

    expect(emptyTranslations).toEqual([]);
  });

  test('en and es use the same placeholders for each key', () => {
    const placeholderMismatches = enKeys
      .filter((key) => esMessages.has(key))
      .map((key) => ({
        key,
        en: getPlaceholders(enMessages.get(key)),
        es: getPlaceholders(esMessages.get(key)),
      }))
      .filter(({ en: enPlaceholders, es: esPlaceholders }) => {
        return enPlaceholders.join(',') !== esPlaceholders.join(',');
      });

    expect(placeholderMismatches).toEqual([]);
  });

  test('translation keys used in code are string literals, templates or checked error codes', () => {
    expect(translationUsage.unsupportedKeys).toEqual([]);
  });

  test('every order status and payment method has a label', () => {
    const labelKeys = [
      ...['OrderStatusBadge', 'OrderStatusPieChart'].flatMap((namespace) =>
        ORDER_STATUSES.map(
          (status) => `${namespace}.status.${status.toLowerCase()}`,
        ),
      ),
      ...ORDER_STATUSES.map(
        (status) => `OrderNotice.orderStatus.${status.toLowerCase()}`,
      ),
      ...paymentMethodEnum.enumValues.map(
        (method) => `PaymentMethodLabel.method.${method.toLowerCase()}`,
      ),
    ];

    expect(labelKeys.filter((key) => !enMessages.has(key))).toEqual([]);
    expect(labelKeys.filter((key) => !esMessages.has(key))).toEqual([]);
  });

  test('every literal translation key used in code exists in en.json', () => {
    const missingKeys = [...translationUsage.literalKeys].filter(
      (usedKey) =>
        !enMessages.has(usedKey) &&
        !enKeys.some((key) => key.startsWith(`${usedKey}.`)),
    );

    expect(missingKeys).toEqual([]);
  });

  test('every error code translation matches an existing error class', () => {
    const unknownErrorCodes = enKeys.filter((key) => {
      const leafKey = key.split('.').pop() ?? '';
      return errorCodeKeyPattern.test(leafKey) && !errorClassNames.has(leafKey);
    });

    expect(unknownErrorCodes).toEqual([]);
  });

  test('every key in en.json is used in code', () => {
    const isUsed = (key: string) => {
      const [namespace = '', ...rest] = key.split('.');
      const leafKey = rest.join('.');

      return (
        translationUsage.literalKeys.has(key) ||
        [...translationUsage.literalKeys].some((usedKey) =>
          key.startsWith(`${usedKey}.`),
        ) ||
        translationUsage.keyPatterns.some((pattern) => pattern.test(key)) ||
        (translationUsage.errorCodeNamespaces.has(namespace) &&
          errorClassNames.has(leafKey))
      );
    };

    const orphanKeys = enKeys.filter((key) => !isUsed(key));

    expect(orphanKeys).toEqual([]);
  });
});
