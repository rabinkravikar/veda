import React from 'react';
import { parseSafeMarkdown } from '../../utils/safeMarkdown.js';

const renderInline = (nodes, prefix) => nodes.map((node, index) => {
  const key = `${prefix}-${index}`;
  if (node.type === 'text') return node.value;
  if (node.type === 'strong') return <strong key={key}>{node.value}</strong>;
  if (node.type === 'emphasis') return <em key={key}>{node.value}</em>;
  if (node.type === 'code') return <code key={key} className="rounded bg-ivory-200 px-1 py-0.5 font-mono text-[0.92em]">{node.value}</code>;
  if (node.type === 'link') return <a key={key} href={node.href} target="_blank" rel="noopener noreferrer" className="text-maroon-800 underline">{node.label}</a>;
  return null;
});

const renderBlocks = (blocks) => blocks.map((block, index) => {
  const key = `block-${index}`;
  if (block.type === 'heading') {
    const Tag = `h${block.level}`;
    return <Tag key={key} className="font-sacred text-lg font-bold text-maroon-900">{renderInline(block.children, key)}</Tag>;
  }
  if (block.type === 'paragraph') return <p key={key} className="whitespace-pre-wrap leading-relaxed">{renderInline(block.children, key)}</p>;
  if (block.type === 'quote') return <blockquote key={key} className="border-l-2 border-gold-500 pl-4 italic text-earth-700"><p>{renderInline(block.children, key)}</p></blockquote>;
  if (block.type === 'list') {
    const Tag = block.ordered ? 'ol' : 'ul';
    return <Tag key={key} className={block.ordered ? 'list-inside list-decimal space-y-1' : 'list-inside list-disc space-y-1'}>
      {block.items.map((item, itemIndex) => <li key={`${key}-${itemIndex}`} className="pl-1">{renderInline(item, `${key}-${itemIndex}`)}</li>)}
    </Tag>;
  }
  return null;
});

export default function SafeMarkdownBody({ value, className = 'space-y-3 text-base leading-8 text-earth-900' }) {
  if (typeof value !== 'string' || !value) return null;
  return <div className={className}>{renderBlocks(parseSafeMarkdown(value))}</div>;
}
