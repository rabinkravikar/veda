import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Hash, Sparkles } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { contentService } from '../services/contentService.js';

const schema = z.object({
  fullName: z.string().min(2, 'Please enter at least 2 characters'),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid birth date'),
});

export default function NumerologyPage() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: 'Aarav Koirala',
      dateOfBirth: '1996-04-14',
    },
  });

  const onSubmit = async (values) => {
    setLoading(true);
    try {
      const res = await contentService.calculateNumerology(values);
      setReport(res.data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Vedic Ank Jyotish • Navagraha Sankhya"
        title="Vedic Numerology Calculator"
        subtitle="Compute your Mulank (Janmank), Bhagyank (Destiny Path), and Namank (Name Vibration) mapped to their presiding Vedic Grahas and Mantras."
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="sacred-manuscript-card space-y-5 rounded-2xl p-7 lg:col-span-5 self-start"
        >
          <h3 className="font-sacred text-2xl font-bold text-maroon-900">
            Enter Birth & Name Details
          </h3>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-earth-800">
              Full Name
            </label>
            <input
              type="text"
              {...register('fullName')}
              className="mt-1.5 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-4 py-2.5 text-sm focus:border-maroon-800 focus:outline-none"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-red-700">{errors.fullName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-earth-800">
              Date of Birth
            </label>
            <input
              type="date"
              {...register('dateOfBirth')}
              className="mt-1.5 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-4 py-2.5 text-sm focus:border-maroon-800 focus:outline-none"
            />
            {errors.dateOfBirth && (
              <p className="mt-1 text-xs text-red-700">{errors.dateOfBirth.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-maroon-800 py-3 text-sm font-semibold text-ivory-50 hover:bg-saffron-600 cursor-pointer"
          >
            <Hash className="h-4 w-4" />
            {loading ? 'Calculating Ank Chakra...' : 'Reveal Vedic Numerology Blueprint'}
          </button>
        </form>

        <div className="lg:col-span-7">
          {report ? (
            <div className="space-y-5">
              <div className="sacred-manuscript-card sacred-double-border rounded-2xl p-6">
                <span className="text-xs font-bold uppercase tracking-wider text-saffron-600">
                  Ank-Graha Synthesis for {report.fullName}
                </span>
                <p className="mt-2 text-sm leading-relaxed text-earth-800">
                  {report.harmonySummary}
                </p>
              </div>

              {[report.mulank, report.bhagyank, report.namank].map((item) => (
                <div key={item.label} className="sacred-manuscript-card rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold uppercase text-saffron-600">
                        {item.label}
                      </span>
                      <h4 className="font-sacred text-2xl font-bold text-maroon-900">
                        Number {item.number} — {item.graha}
                      </h4>
                      <p lang="sa" className="font-devanagari text-xs text-earth-600">
                        {item.sanskritTitle} • Element: {item.element}
                      </p>
                    </div>
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-maroon-800 font-sacred text-3xl font-bold text-gold-400">
                      {item.number}
                    </div>
                  </div>

                  <p className="mt-3 text-sm text-earth-800">{item.qualities}</p>

                  <div className="mt-4 rounded-xl bg-ivory-200/55 p-3.5 text-xs">
                    <p className="font-devanagari text-sm font-semibold text-maroon-900">
                      Presiding Mantra: {item.mantra}
                    </p>
                    <p className="mt-1 text-earth-600">
                      <Sparkles className="mr-1 inline h-3.5 w-3.5 text-saffron-600" />
                      {item.sadhanaAdvice}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="sacred-manuscript-card flex h-full flex-col items-center justify-center rounded-2xl p-10 text-center">
              <Hash className="h-10 w-10 text-maroon-800/60" />
              <h3 className="mt-4 font-sacred text-2xl font-bold text-maroon-900">
                Discover Your Surya-Navagraha Numbers
              </h3>
              <p className="mt-2 max-w-md text-sm text-earth-600">
                Submit your name and birth date on the left to calculate your Mulank, Bhagyank,
                and Namank with Vedic sadhana guidance.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
