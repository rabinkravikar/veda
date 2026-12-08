import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerUser } from '../features/auth/authSlice.js';
import { getDashboardPathForRole } from '../components/common/Navbar.jsx';

const schema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['user', 'pandit', 'astrologer', 'numerologist', 'vedic_scholar']),
  preferredLanguage: z.enum(['en', 'ne', 'hi', 'sa']),
});

export default function RegisterPage() {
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
      fullName: '',
      email: '',
      password: '',
      role: 'user',
      preferredLanguage: 'en',
    },
  });

  const onSubmit = async (values) => {
    const result = await dispatch(registerUser(values));
    if (registerUser.fulfilled.match(result)) {
      navigate(getDashboardPathForRole(result.payload.user.role));
    }
  };

  return (
    <div className="sacred-manuscript-card sacred-double-border rounded-3xl p-8">
      <div className="text-center">
        <h1 className="font-sacred text-3xl font-bold text-maroon-900">
          Join the Veda Dharma Sangha
        </h1>
        <p className="mt-1 text-xs text-earth-600">
          Register as a spiritual seeker or apply as a Pandit, Scholar, or Jyotishi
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
            Password
          </label>
          <input
            type="password"
            placeholder="Minimum 6 characters"
            {...register('password')}
            className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2.5 text-sm"
          />
          {errors.password && (
            <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase text-earth-800">
              Role
            </label>
            <select
              {...register('role')}
              className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm"
            >
              <option value="user">Regular Seeker</option>
              <option value="pandit">Pandit / Priest</option>
              <option value="astrologer">Vedic Astrologer</option>
              <option value="numerologist">Numerologist</option>
              <option value="vedic_scholar">Vedic Scholar</option>
            </select>
          </div>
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
