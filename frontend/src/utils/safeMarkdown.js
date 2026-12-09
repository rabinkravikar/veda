const INLINE_TOKEN = /\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)/g;
const BLOCK_START = /^(?:#{1,3}\s+|>\s?|[-*]\s+|\d+\.\s+)/;

const safeHttpsUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
};

export const parseInlineMarkdown = (value) => {
  const nodes = [];
  let cursor = 0;
  let match;
  INLINE_TOKEN.lastIndex = 0;
  while ((match = INLINE_TOKEN.exec(value)) !== null) {
    if (match.index > cursor) nodes.push({ type: 'text', value: value.slice(cursor, match.index) });
    const token = match[0];
    if (token.startsWith('**')) nodes.push({ type: 'strong', value: token.slice(2, -2) });
    else if (token.startsWith('*')) nodes.push({ type: 'emphasis', value: token.slice(1, -1) });
    else if (token.startsWith('`')) nodes.push({ type: 'code', value: token.slice(1, -1) });
    else {
      const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      const href = link ? safeHttpsUrl(link[2]) : null;
      nodes.push(href
        ? { type: 'link', label: link[1], href }
        : { type: 'text', value: link?.[1] || token });
    }
    cursor = INLINE_TOKEN.lastIndex;
  }
  if (cursor < value.length) nodes.push({ type: 'text', value: value.slice(cursor) });
  return nodes;
};

export const parseSafeMarkdown = (value) => {
  const lines = String(value || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length + 1, children: parseInlineMarkdown(heading[2]) });
      index += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quoteLines = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^>\s?/, ''));
        index += 1;
      }
      blocks.push({ type: 'quote', children: parseInlineMarkdown(quoteLines.join(' ')) });
      continue;
    }

    const unordered = line.match(/^\s*[-*]\s+(.+)$/);
    const ordered = line.match(/^\s*(\d+)\.\s+(.+)$/);
    if (unordered || ordered) {
      const isOrdered = Boolean(ordered);
      const items = [];
      while (index < lines.length) {
        const itemMatch = lines[index].match(isOrdered ? /^\s*\d+\.\s+(.+)$/ : /^\s*[-*]\s+(.+)$/);
        if (!itemMatch) break;
        items.push(parseInlineMarkdown(itemMatch[1]));
        index += 1;
      }
      blocks.push({ type: 'list', ordered: isOrdered, items });
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !BLOCK_START.test(lines[index])) {
      paragraph.push(lines[index]);
      index += 1;
    }
    blocks.push({ type: 'paragraph', children: parseInlineMarkdown(paragraph.join(' ')) });
  }
  return blocks;
};
