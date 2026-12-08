import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import LanguageSwitcher from '../components/common/LanguageSwitcher.jsx';

export default function AuthLayout() {
  return (
    <div className="mandala-bg-subtle flex min-h-screen flex-col justify-between bg-ivory-50 px-4 py-8">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-gold-500 bg-maroon-800 font-devanagari text-base font-bold text-gold-400">
            ॐ
          </span>
          <span className="font-sacred text-xl font-bold text-maroon-900 sm:text-2xl">
            VEDA DHARMA
          </span>
        </Link>
        <LanguageSwitcher compact />
      </div>

      <div className="mx-auto my-10 w-full max-w-md">
        <Outlet />
      </div>

      <p className="text-center font-devanagari text-xs text-earth-600">
        तमसो मा ज्योतिर्गमय ॥ Lead us from darkness unto Light
      </p>
    </div>
  );
}
