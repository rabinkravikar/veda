import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginUser } from '../features/auth/authSlice.js';
import { getDashboardPathForRole } from '../components/common/Navbar.jsx';

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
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
  const { loading, error } = useSelector((state) => state.auth);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      email: 'seeker@vedadharma.org',
      password: 'Veda@108',
    },
  });

  const onSubmit = async (values) => {
    const result = await dispatch(loginUser(values));
    if (loginUser.fulfilled.match(result)) {
      navigate(getDashboardPathForRole(result.payload.user.role));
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

      {/* Quick Demo Role Switcher */}
      <div className="mt-5 rounded-xl bg-ivory-200/55 p-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
          Quick Demo Accounts (Password: Veda@108)
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => {
                setValue('email', acc.email);
                setValue('password', 'Veda@108');
              }}
              className="rounded-lg border border-gold-500/40 bg-ivory-50 px-2.5 py-1 text-xs font-semibold text-maroon-900 hover:bg-maroon-800 hover:text-ivory-50 cursor-pointer"
            >
              {acc.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-earth-800">
            Email Address
          </label>
          <input
            type="email"
            {...register('email')}
            className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm"
          />
          {errors.email && (
            <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-earth-800">
            Password
          </label>
          <input
            type="password"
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
