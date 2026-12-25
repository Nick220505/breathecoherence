import type { Rule } from 'eslint';
import type { Node } from 'estree';

const brandNames: Record<string, string> = {
  purple: 'brand',
  blue: 'brand-accent',
};

const hardcodedColorPattern = /(?<=^|[\s:-])(purple|blue)-(\d{2,3})\b/g;

export const noHardcodedBrandColors: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require the brand colors of globals.css instead of the Tailwind colors they come from.',
    },
    messages: {
      hardcodedColor:
        'Use `{{replacement}}` instead of `{{color}}`, so the brand changes in one place (src/app/globals.css). Gradients have `bg-brand-gradient`, `text-brand-gradient` and the `brand` variant of Button.',
    },
    schema: [],
  },
  create: (context) => {
    const reportHardcodedColors = (node: Node, text: string) => {
      for (const [color, name = '', shade] of text.matchAll(
        hardcodedColorPattern,
      )) {
        context.report({
          node,
          messageId: 'hardcodedColor',
          data: { color, replacement: `${brandNames[name]}-${shade}` },
        });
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
