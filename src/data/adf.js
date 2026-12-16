// Minimal helpers for Atlassian Document Format (Jira v3 descriptions and comments).

/** Flatten an ADF document to plain text (paragraphs separated by newlines). */
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'mention') return node.attrs?.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  const inner = (node.content ?? []).map(adfToText).join(node.type === 'doc' || node.type?.endsWith('List') ? '\n' : '');
  return ['paragraph', 'heading', 'listItem', 'codeBlock'].includes(node.type) ? `${inner}\n` : inner;
}

const linkify = (text) => {
  // Bare https links become ADF links so a response note's pointer to the published answer is clickable.
  const out = [];
  const re = /https:\/\/[^\s)]+/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ type: 'text', text: text.slice(last, m.index) });
    out.push({ type: 'text', text: m[0], marks: [{ type: 'link', attrs: { href: m[0] } }] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ type: 'text', text: text.slice(last) });
  return out;
};

/** Build an ADF doc from plain text; blank-line separated paragraphs, "- " lines become a bullet list. */
export function textToAdf(text = '') {
  const content = [];
  for (const block of String(text).split(/\n{2,}/)) {
    const lines = block.split('\n').filter((l) => l.trim());
    if (lines.length && lines.every((l) => l.startsWith('- '))) {
      content.push({
        type: 'bulletList',
        content: lines.map((l) => ({ type: 'listItem', content: [{ type: 'paragraph', content: linkify(l.slice(2)) }] })),
      });
    } else if (lines.length) {
      const inline = [];
      lines.forEach((l, i) => {
        if (i) inline.push({ type: 'hardBreak' });
        inline.push(...linkify(l));
      });
      content.push({ type: 'paragraph', content: inline });
    }
  }
  return { type: 'doc', version: 1, content };
}
