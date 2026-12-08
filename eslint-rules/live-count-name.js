/**
 * REGULATION rule 5, from run 20261208-1716-unread-counter (ADR-007):
 * a control whose text shows a live count must not take its accessible name from that text.
 *
 * A button's text is its accessible name. When the text holds a number that changes with live
 * data ("3 new messages"), the name changes too, and a screen reader may announce every
 * change while the control has focus, which floods the user and bypasses any throttled live
 * region. The control needs a fixed `aria-label`; announce the count through a polite
 * live region instead.
 */
const INTERACTIVE = new Set(['button', 'a', 'uibutton', 'ui-button', 'routerlink', 'router-link']);
const COUNT_FORMATTERS = new Set(['plural', 'n']);

function attribute(element, name) {
  return element.startTag.attributes.find((attr) =>
    attr.directive
      ? attr.key.name?.name === 'bind' && attr.key.argument?.name === name
      : attr.key.name === name,
  );
}

function isInteractive(element) {
  if (INTERACTIVE.has(element.rawName.toLowerCase())) return true;
  const role = attribute(element, 'role');
  return role && !role.directive && role.value?.value === 'button';
}

/** Calls to `plural(...)` or `n(...)` in the element's own text (not in its attributes). */
function countCalls(element) {
  const found = [];
  const visit = (node) => {
    if (!node || typeof node !== 'object') return;
    if (
      node.type === 'CallExpression' &&
      node.callee.type === 'Identifier' &&
      COUNT_FORMATTERS.has(node.callee.name)
    ) {
      found.push(node);
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'parent' || key === 'tokens' || key === 'comments') continue;
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value.type === 'string') visit(value);
    }
  };
  const walkChildren = (el) => {
    for (const child of el.children) {
      if (child.type === 'VExpressionContainer') visit(child.expression);
      else if (child.type === 'VElement') walkChildren(child);
    }
  };
  walkChildren(element);
  return found;
}

export default {
  meta: {
    type: 'problem',
    docs: { description: 'Controls that show a live count need a fixed aria-label (ADR-007).' },
    schema: [],
    messages: {
      liveName:
        'This {{tag}} shows a live count in its text, so its accessible name changes with the data and screen readers may announce every change. Give it a fixed :aria-label and announce the count through a polite live region (ADR-007, docs/agents/CHECKS.md).',
    },
  },
  create(context) {
    const services = context.sourceCode.parserServices;
    if (!services?.defineTemplateBodyVisitor) return {};
    return services.defineTemplateBodyVisitor({
      VElement(element) {
        if (!isInteractive(element) || attribute(element, 'aria-label')) return;
        if (countCalls(element).length > 0) {
          context.report({
            node: element.startTag,
            messageId: 'liveName',
            data: { tag: element.rawName },
          });
        }
      },
    });
  },
};
