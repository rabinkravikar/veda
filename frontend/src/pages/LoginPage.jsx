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
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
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
