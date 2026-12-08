import React from 'react';

export default function MandalaDivider({ symbol = 'ॐ' }) {
  return (
    <div className="my-8 flex items-center justify-center gap-4" aria-hidden="true">
      <div className="h-px w-24 bg-gradient-to-r from-transparent via-gold-500/60 to-gold-500" />
      <span className="flex h-9 w-9 items-center justify-center rounded-full border border-gold-500/50 bg-ivory-100 font-devanagari text-base text-maroon-800 shadow-2xs">
        {symbol}
      </span>
      <div className="h-px w-24 bg-gradient-to-l from-transparent via-gold-500/60 to-gold-500" />
    </div>
  );
}
