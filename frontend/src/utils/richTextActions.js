const blockPrefix = (action, index) => {
  if (action === 'heading') return '## ';
  if (action === 'bulletList') return '- ';
  if (action === 'numberedList') return `${index + 1}. `;
  return '> ';
};

export const applyMarkdownAction = (value, selectionStart, selectionEnd, action) => {
  const text = typeof value === 'string' ? value : '';
  const start = Math.max(0, Math.min(text.length, Number.isInteger(selectionStart) ? selectionStart : text.length));
  const end = Math.max(start, Math.min(text.length, Number.isInteger(selectionEnd) ? selectionEnd : start));
  const selected = text.slice(start, end);
  const inline = {
    bold: ['**', '**', 'bold text'],
    italic: ['*', '*', 'italic text'],
    link: ['[', '](https://example.com)', 'link text'],
  }[action];

  if (inline) {
    const [before, after, placeholder] = inline;
    const content = selected || placeholder;
    return {
      value: `${text.slice(0, start)}${before}${content}${after}${text.slice(end)}`,
      selectionStart: start + before.length,
      selectionEnd: start + before.length + content.length,
    };
  }

  if (!['heading', 'bulletList', 'numberedList', 'quote'].includes(action)) return { value: text, selectionStart: start, selectionEnd: end };
  const blockStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const foundLineEnd = text.indexOf('\n', end);
  const blockEnd = foundLineEnd === -1 ? text.length : foundLineEnd;
  const block = text.slice(blockStart, blockEnd) || 'text';
  const formatted = block.split('\n').map((line, index) => `${blockPrefix(action, index)}${line}`).join('\n');
  return {
    value: `${text.slice(0, blockStart)}${formatted}${text.slice(blockEnd)}`,
    selectionStart: blockStart,
    selectionEnd: blockStart + formatted.length,
  };
};
