import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerUser } from '../features/auth/authSlice.js';
import { getDashboardPathForRole } from '../utils/dashboardAccess.js';
import { getStoredGuestSession } from '../services/authService.js';

const schema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  username: z.string().trim().toLowerCase().max(20)
    .refine((value) => !value || /^[a-z0-9][a-z0-9._-]{2,19}$/.test(value), 'Use 3–20 letters, numbers, dots, underscores, or hyphens'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(20, 'Password must not exceed 20 characters'),
  preferredLanguage: z.enum(['en', 'ne', 'hi', 'sa']),
});

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((state) => state.auth);
  const hasGuestSession = Boolean(getStoredGuestSession()?.credential);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      email: '',
      username: '',
      password: '',
      preferredLanguage: 'en',
    },
  });

  const onSubmit = async (values) => {
    const result = await dispatch(registerUser(values));
    if (registerUser.fulfilled.match(result)) {
      navigate(getDashboardPathForRole(result.payload.user.role, result.payload.user.adminAccess));
    }
  };

  return (
    <div className="sacred-manuscript-card sacred-double-border rounded-3xl p-8">
      <div className="text-center">
        <h1 className="font-sacred text-3xl font-bold text-maroon-900">
          Create a Free Seeker Account
        </h1>
        <p className="mt-1 text-xs text-earth-600">
          Practitioner profiles are created separately by the Master Admin after review.
        </p>
      </div>

      {error && (
        <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      {hasGuestSession && <p role="status" className="mt-4 rounded-xl border border-gold-500/40 bg-ivory-100 p-3 text-xs leading-relaxed text-earth-800">Saved guest Kundalis in this browser will be securely transferred to your new account when registration succeeds.</p>}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-earth-800">
            Full Name
          </label>
          <input
            type="text"
            placeholder="e.g. Sita Devi Sharma"
            {...register('fullName')}
            className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm"
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-red-700">{errors.fullName.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-earth-800">
            Email Address
          </label>
          <input
            type="email"
            placeholder="you@example.com"
            {...register('email')}
            className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm"
          />
          {errors.email && (
            <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-earth-800">
            Username (optional)
          </label>
          <input
            type="text"
            autoComplete="username"
            placeholder="3–20 characters"
            maxLength={20}
            {...register('username')}
            className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm"
          />
          {errors.username && (
            <p className="mt-1 text-xs text-red-700">{errors.username.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-earth-800">
            Password
          </label>
          <input
            type="password"
            placeholder="6–20 characters"
            minLength={6}
            maxLength={20}
            {...register('password')}
            className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm"
          />
          {errors.password && (
            <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>
          )}
        </div>

        <div>
          <div>
            <label className="block text-xs font-semibold uppercase text-earth-800">
              Language
            </label>
            <select
              {...register('preferredLanguage')}
              className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm"
            >
              <option value="en">English</option>
              <option value="ne">नेपाली (Nepali)</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="sa">संस्कृतम् (Sanskrit)</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-maroon-800 py-3 text-sm font-semibold text-ivory-50 hover:bg-saffron-600 cursor-pointer"
        >
          {loading ? 'Creating Account...' : 'Complete Registration'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-earth-600">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-maroon-800 hover:underline">
          Sign In
        </Link>
      </p>
    </div>
  );
}
