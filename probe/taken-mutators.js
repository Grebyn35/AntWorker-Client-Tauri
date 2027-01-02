// Four mutators of this session's own: a thing that is taken away. Used in the place of Stryker's where TAKEN is set.
import * as babel from '@babel/core';
const { types: t } = babel;
const undef = () => t.identifier('undefined');
const plain = (n) => t.isLiteral(n) || t.isObjectExpression(n) || t.isTemplateLiteral(n);
export const takenMutators = [
  { name: 'TakenStatement', *mutate(p) { if (p.isExpressionStatement()) yield t.emptyStatement(); } },
  { name: 'TakenAttribute', *mutate(p) {
      const box = p.parentPath; if (!p.isExpression() || !box?.isJSXExpressionContainer() || !box.parentPath.isJSXAttribute()) return;
      if (['className', 'key'].includes(box.parentPath.node.name.name)) return; yield undef(); } },
  { name: 'TakenProperty', *mutate(p) {
      const o = p.parentPath; if (!p.isExpression() || !o?.isObjectProperty() || o.node.value !== p.node || !o.parentPath.isObjectExpression() || plain(p.node)) return;
      yield undef(); } },
  { name: 'TakenCall', *mutate(p) {
      if (!p.isCallExpression() || p.node.arguments.length !== 1 || p.parentPath.isExpressionStatement()) return;
      const a = p.node.arguments[0]; if (!t.isExpression(a) || t.isFunction(a) || (t.isIdentifier(p.node.callee) && /^use[A-Z]/.test(p.node.callee.name))) return;
      yield t.cloneNode(a, true); } },
];
