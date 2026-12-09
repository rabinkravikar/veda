import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginUser } from '../features/auth/authSlice.js';
import { getDashboardPathForRole } from '../utils/dashboardAccess.js';
import { useTranslation } from '../i18n/index.js';

const schema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email address or username').max(254),
  password: z.string().min(6, 'Password must be at least 6 characters').max(72),
});

const DEMO_ACCOUNTS = [
  { label: 'Seeker', email: 'seeker@vedadharma.org' },
  { label: 'Pandit', email: 'pandit@vedadharma.org' },
  { label: 'Astrologer', email: 'astrologer@vedadharma.org' },
  { label: 'Admin', email: 'admin@vedadharma.org' },
];

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { loading, error } = useSelector((state) => state.auth);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      identifier: '',
      password: '',
    },
  });

  const onSubmit = async (values) => {
    const result = await dispatch(loginUser(values));
    if (loginUser.fulfilled.match(result)) {
      navigate(getDashboardPathForRole(result.payload.user.role, result.payload.user.adminAccess));
    }
  };

  return (
    <div className="sacred-manuscript-card sacred-double-border rounded-3xl p-8">
      <div className="text-center">
        <h1 className="font-sacred text-3xl font-bold text-maroon-900">
          Sign In to Veda Dharma
        </h1>
        <p className="mt-1 text-xs text-earth-600">
          Access your bookings, saved shlokas, consultations, or practitioner desk
        </p>
      </div>

      {error && (
        <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-earth-800">
            {t('auth.identifierLabel')}
          </label>
          <input
            type="text"
            autoComplete="username"
            {...register('identifier')}
            className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm"
          />
          {errors.identifier && (
            <p className="mt-1 text-xs text-red-700">{errors.identifier.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-earth-800">
            Password
          </label>
          <input
            type="password"
            autoComplete="current-password"
            minLength={6}
            maxLength={72}
            {...register('password')}
            className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm"
          />
          {errors.password && (
            <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-maroon-800 py-3 text-sm font-semibold text-ivory-50 hover:bg-saffron-600 cursor-pointer"
        >
          {loading ? 'Signing In...' : 'Sign In'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-earth-600">
        New to Veda Dharma?{' '}
        <Link to="/register" className="font-semibold text-maroon-800 hover:underline">
          Create Seeker or Practitioner Account
        </Link>
      </p>
    </div>
  );
}
