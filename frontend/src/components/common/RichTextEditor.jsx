import React, { useRef } from 'react';
import SafeMarkdownBody from './SafeMarkdownBody.jsx';
import { applyMarkdownAction } from '../../utils/richTextActions.js';

const ACTIONS = [
  ['bold', 'Bold'],
  ['italic', 'Italic'],
  ['heading', 'Heading'],
  ['bulletList', 'Bullet list'],
  ['numberedList', 'Numbered list'],
  ['quote', 'Quote'],
  ['link', 'HTTPS link'],
];

export default function RichTextEditor({
  id,
  label,
  value = '',
  onChange,
  format = 'markdown',
  rows = 6,
  required = false,
  className = 'text-xs font-semibold text-earth-800',
  textareaClassName = 'mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm font-normal',
}) {
  const textareaRef = useRef(null);
  const isMarkdown = format === 'markdown';
  const apply = (action) => {
    const textarea = textareaRef.current;
    const result = applyMarkdownAction(value, textarea?.selectionStart, textarea?.selectionEnd, action);
    onChange(result.value);
    if (textarea) {
      const restoreSelection = () => {
        textarea.focus();
        textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
      };
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(restoreSelection);
      else setTimeout(restoreSelection, 0);
    }
  };

  return <div className={className}>
    <label htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
    {isMarkdown && <div role="toolbar" aria-label={`${label} formatting controls`} className="mt-2 flex flex-wrap gap-1.5">
      {ACTIONS.map(([action, actionLabel]) => <button key={action} type="button" title={actionLabel} aria-label={actionLabel} onMouseDown={(event) => event.preventDefault()} onClick={() => apply(action)} className="rounded-md border border-gold-500/40 bg-white px-2 py-1 text-[11px] font-semibold text-maroon-900 hover:bg-ivory-100">{actionLabel}</button>)}
    </div>}
    <textarea
      ref={textareaRef}
      id={id}
      required={required}
      rows={rows}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-describedby={`${id}-format-help`}
      className={textareaClassName}
    />
    <p id={`${id}-format-help`} className="mt-1 text-[11px] font-normal leading-relaxed text-earth-600">
      {isMarkdown
        ? 'Formatting uses a safe Markdown subset: ## headings, **bold**, *italic*, lists, quotes, and HTTPS links. Raw HTML is shown as text.'
        : 'Plain text is preserved as entered. Select Markdown format to use safe formatting controls.'}
    </p>
    {isMarkdown && <details className="mt-2 rounded-lg border border-gold-500/25 bg-white/70 p-3">
      <summary className="cursor-pointer text-[11px] font-semibold text-maroon-900">Preview formatted text</summary>
      <div className="mt-3 rounded-lg bg-ivory-50 p-3 text-sm font-normal">
        <SafeMarkdownBody value={value} />
      </div>
    </details>}
  </div>;
}
