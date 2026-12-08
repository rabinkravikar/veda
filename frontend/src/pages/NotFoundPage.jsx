import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="font-devanagari text-4xl text-maroon-800">ॐ</p>
      <h1 className="mt-4 font-sacred text-4xl font-bold text-maroon-900">
        Path Not Found (404)
      </h1>
      <p className="mt-2 text-sm text-earth-600">
        The manuscript page or sanctuary path you requested does not exist.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-xl bg-maroon-800 px-6 py-3 text-sm font-semibold text-ivory-50 hover:bg-saffron-600"
      >
        Return to Veda Dharma Home
      </Link>
    </div>
  );
}
