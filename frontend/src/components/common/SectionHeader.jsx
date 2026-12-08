import React from 'react';

export default function SectionHeader({ eyebrow, title, subtitle, centered = true }) {
  return (
    <div className={`mb-10 ${centered ? 'mx-auto max-w-3xl text-center' : ''}`}>
      {eyebrow && (
        <span className="inline-block rounded-full border border-gold-500/40 bg-gold-200/35 px-3.5 py-1 text-xs font-semibold tracking-wider uppercase text-maroon-800">
          {eyebrow}
        </span>
      )}
      <h2 className="mt-3 font-sacred text-3xl font-bold tracking-tight text-maroon-900 sm:text-4xl">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-3 text-base leading-relaxed text-earth-600">{subtitle}</p>
      )}
    </div>
  );
}
