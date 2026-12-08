import React from 'react';
import { Award, Globe2, MapPin, Star, CheckCircle2 } from 'lucide-react';
import { useTranslation } from '../../i18n/index.js';

export default function PanditCard({ pandit, onSelect }) {
  const { l, t } = useTranslation();
  const baseService = pandit.servicesOffered?.find((service) => service.active !== false) || pandit.servicesOffered?.[0];

  return (
    <div className="sacred-manuscript-card flex flex-col justify-between rounded-2xl p-6 transition hover:-translate-y-0.5 hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {pandit.avatarUrl ? <img src={pandit.avatarUrl} alt={`${pandit.displayName} portrait`} className="h-12 w-12 shrink-0 rounded-full object-cover" loading="lazy" /> : <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-maroon-800 font-sacred text-xl font-bold text-gold-400">{pandit.displayName?.charAt(0)}</div>}
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="font-sacred text-xl font-bold text-maroon-900">
                  {pandit.displayName}
                </h3>
                {pandit.verificationStatus === 'verified' && (
                  <CheckCircle2
                    className="h-4 w-4 text-emerald-700 shrink-0"
                    title="Administrator-approved profile"
                  />
                )}
              </div>
              <p className="text-xs font-medium text-saffron-600">{l(pandit.title)}</p>
              {pandit.qualification && <p className="text-[11px] text-earth-600">{pandit.qualification}</p>}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-gold-200/60 px-2.5 py-0.5 text-xs font-semibold text-maroon-900">
            {pandit.reviewsCount > 0 ? <><Star className="h-3.5 w-3.5 fill-gold-500 text-gold-600" />{pandit.ratingAverage} ({pandit.reviewsCount})</> : 'No reviews'}
          </span>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-earth-600 line-clamp-3">
          {l(pandit.bio)}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {pandit.specializations?.slice(0, 4).map((spec) => (
            <span
              key={spec}
              className="rounded-full border border-gold-500/35 bg-ivory-50 px-2.5 py-0.5 text-xs text-earth-800"
            >
              {spec}
            </span>
          ))}
        </div>

        <div className="mt-4 space-y-1.5 border-t border-gold-500/25 pt-3 text-xs text-earth-600">
          <div className="flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5 text-maroon-800" />
            <span>
              {Number.isFinite(pandit.experienceYears) ? `${pandit.experienceYears} yrs` : 'Experience not listed'}{pandit.sampradaya ? ` • ${pandit.sampradaya}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-maroon-800" />
            <span>
              {[pandit.location?.localArea, pandit.location?.city, pandit.location?.stateProvince, pandit.location?.country].filter(Boolean).join(', ') || 'Location not listed'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Globe2 className="h-3.5 w-3.5 text-maroon-800" />
            <span>{pandit.languagesSpoken?.length ? pandit.languagesSpoken.join(', ') : 'Languages not listed'}</span>
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-gold-500/25 pt-4">
        <div>
          <span className="text-[11px] uppercase tracking-wider text-earth-600">Service price</span>
          <p className="text-base font-bold text-maroon-900">
            {baseService && Number.isFinite(Number(baseService.baseDakshina))
              ? `${baseService.currency || ''} ${Number(baseService.baseDakshina).toLocaleString()}`.trim()
              : 'Price not listed'}
            {baseService?.durationMinutes ? <span className="text-xs font-normal text-earth-600"> / {baseService.durationMinutes}m</span> : null}
          </p>
        </div>
        {pandit.acceptingBookings !== undefined && <span className={`text-[10px] font-semibold ${pandit.acceptingBookings ? 'text-emerald-800' : 'text-earth-500'}`}>{pandit.acceptingBookings ? 'Accepting requests' : 'Not accepting'}</span>}

        {onSelect && (
          <button
            type="button"
            onClick={() => onSelect(pandit)}
            className="rounded-xl bg-maroon-800 px-4 py-2 text-xs font-semibold text-ivory-50 transition hover:bg-saffron-600 cursor-pointer"
          >
            {pandit.practitionerType === 'pandit' || pandit.practitionerType === 'acharya'
              ? t('common.bookNow')
              : t('common.consultNow')}
          </button>
        )}
      </div>
    </div>
  );
}
