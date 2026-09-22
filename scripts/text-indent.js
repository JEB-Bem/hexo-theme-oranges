'use strict';

// Front matter `indent: true` adds `.markdown-body-indent`, which indents the
// first line of top-level body paragraphs (see source/css/github-markdown.css).
// A paragraph whose whole content is a single inline code span, e.g. a lone
// command line, is not prose and must stay unindented.
//
// This cannot be detected with CSS alone: `p > code:only-child` matches any
// paragraph with exactly one inline code element, no matter how much text
// surrounds it, because structural pseudo-classes only count element children
// and ignore text nodes. So mark the paragraph while rendering instead.

const patchedRenderers = new WeakSet();

function isLoneCodeParagraph(token) {
  const children = token.children || [];
  return children.length === 1 && children[0].type === 'code_inline';
}

hexo.extend.filter.register('markdown-it:renderer', function (md) {
  // The filter runs on every render call, so patch each parser instance once.
  if (patchedRenderers.has(md)) return;

  patchedRenderers.add(md);

  const defaultParagraphOpen = md.renderer.rules.paragraph_open;

  md.renderer.rules.paragraph_open = function (tokens, idx, options, env, self) {
    const inline = tokens[idx + 1];

    if (inline && inline.type === 'inline' && isLoneCodeParagraph(inline)) {
      tokens[idx].attrJoin('class', 'code-only');
    }

    if (defaultParagraphOpen) {
      return defaultParagraphOpen.call(this, tokens, idx, options, env, self);
    }

    return self.renderToken(tokens, idx, options);
  };
});
