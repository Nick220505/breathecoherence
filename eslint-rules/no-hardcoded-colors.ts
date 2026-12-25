import type { Rule } from 'eslint';
import type { Node } from 'estree';

const brandNames: Record<string, string> = {
  purple: 'brand',
  blue: 'brand-accent',
};

const themeNames: Record<string, string> = {
  gray: 'muted, foreground or border',
  red: 'destructive',
  green: 'success',
  amber: 'warning',
  yellow: 'warning',
  orange: 'warning',
};

const hardcodedColorPattern =
  /(?<=^|[\s:-])(purple|blue|gray|red|green|amber|yellow|orange)-(\d{2,3})\b/g;

export const noHardcodedColors: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require the colors of globals.css instead of the Tailwind colors they come from.',
    },
    messages: {
      hardcodedBrandColor:
        'Use `{{replacement}}` instead of `{{color}}`, so the brand changes in one place (src/app/globals.css). Gradients have `bg-brand-gradient`, `text-brand-gradient` and the `brand` variant of Button.',
      hardcodedThemeColor:
        'Use {{replacement}} instead of `{{color}}`. The colors of src/app/globals.css can be read in light and dark mode.',
    },
    schema: [
      {
        type: 'object',
        properties: { onlyBrand: { type: 'boolean' } },
        additionalProperties: false,
      },
    ],
  },
  create: (context) => {
    const { onlyBrand = false }: { onlyBrand?: boolean } =
      context.options[0] ?? {};

    const reportHardcodedColors = (node: Node, text: string) => {
      for (const [color, name, shade] of text.matchAll(hardcodedColorPattern)) {
        if (brandNames[name]) {
          context.report({
            node,
            messageId: 'hardcodedBrandColor',
            data: { color, replacement: `${brandNames[name]}-${shade}` },
          });
        } else if (!onlyBrand) {
          context.report({
            node,
            messageId: 'hardcodedThemeColor',
            data: { color, replacement: themeNames[name] },
          });
        }
      }
    };

    return {
      Literal: (node) => {
        if (typeof node.value === 'string') {
          reportHardcodedColors(node, node.value);
        }
      },
      TemplateElement: (node) => {
        reportHardcodedColors(node, node.value.raw);
      },
    };
  },
};
