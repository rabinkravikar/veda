import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { CheckCircle2 } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import PanditCard from '../components/domain/PanditCard.jsx';
import PractitionerDirectoryFilters from '../components/domain/PractitionerDirectoryFilters.jsx';
import { bookingService } from '../services/bookingService.js';
import { showToast } from '../features/ui/uiSlice.js';

const localDateString = (timezone) => {
  const date = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  } catch {
    const pad = (part) => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }
};

const EMPTY_FILTERS = { q: '', type: '', country: '', stateProvince: '', city: '', area: '', sampradaya: '', language: '', specialization: '', mode: '', category: '', available: '' };

export default function PanditBookingPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((state) => state.auth);

  const [pandits, setPandits] = useState([]);
  const [locationProfiles, setLocationProfiles] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState('');
  const [selectedPandit, setSelectedPandit] = useState(null);
  const [requestReceipt, setRequestReceipt] = useState(null);
  const { register, handleSubmit, reset, watch, setValue } = useForm();
  const selectedMode = watch('mode');
  const selectedServiceName = watch('serviceName');
  const selectedOffer = (selectedPandit?.servicesOffered || []).find((service) => service.active !== false && (service.name?.en || service.name) === selectedServiceName);

  useEffect(() => {
    bookingService.getPandits()
      .then((res) => {
        const priests = (res.data || []).filter((p) => ['pandit', 'acharya'].includes(p.practitionerType));
        setPandits(priests);
        setLocationProfiles(priests);
        setDirectoryError('');
        const preselect = searchParams.get('select');
        const found = preselect ? priests.find((p) => String(p._id) === preselect) : null;
        if (found) {
          setSelectedPandit(found);
          const availableMode = found.location?.supportsOnline ? 'online' : found.location?.supportsInPerson ? 'in_person' : '';
          setValue('mode', availableMode);
        }
      })
      .catch((error) => {
        setDirectoryError(error.message || 'Practitioner directory unavailable.');
        dispatch(showToast({ type: 'error', message: error.message || 'Practitioner directory unavailable.' }));
      })
      .finally(() => setDirectoryLoading(false));
  }, [dispatch, searchParams, setValue]);

  const loadDirectory = async (nextFilters) => {
    setDirectoryLoading(true);
    setDirectoryError('');
    const params = Object.fromEntries(Object.entries(nextFilters).filter(([, value]) => String(value).trim()));
    try {
      const response = await bookingService.getPandits(params);
      const nextProfiles = (response.data || []).filter((profile) => ['pandit', 'acharya'].includes(profile.practitionerType));
      setPandits(nextProfiles);
      if (selectedPandit && !(response.data || []).some((profile) => String(profile._id) === String(selectedPandit._id))) {
        setSelectedPandit(null);
      }
    } catch (error) {
      setDirectoryError(error.message || 'Practitioner directory unavailable.');
      setPandits([]);
    } finally {
      setDirectoryLoading(false);
    }
  };

  const applyFilters = (event) => {
    event.preventDefault();
    loadDirectory(filters);
  };

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    loadDirectory(EMPTY_FILTERS);
  };

  const selectPandit = (practitioner) => {
    setSelectedPandit(practitioner);
    const availableMode = practitioner.location?.supportsOnline ? 'online' : practitioner.location?.supportsInPerson ? 'in_person' : '';
    setValue('mode', availableMode, { shouldValidate: true });
    const firstOffer = (practitioner.servicesOffered || []).find((service) => service.active !== false);
    setValue('serviceName', firstOffer?.name?.en || firstOffer?.name || '', { shouldValidate: true });
    setValue('ritualName', firstOffer?.name?.en || firstOffer?.name || '', { shouldValidate: true });
  };

  const onBookSubmit = async (values) => {
    if (!isAuthenticated) {
      dispatch(showToast({ type: 'info', message: 'Sign in to submit an unpaid puja request.' }));
      navigate('/login');
      return;
    }
    if (!selectedPandit) return;

    try {
      const res = await bookingService.bookPuja({
        panditId: selectedPandit._id,
        serviceName: values.serviceName,
        ...(selectedOffer?.category ? { serviceCategory: selectedOffer.category } : {}),
        ritualName: values.ritualName.trim(),
        scheduledDate: values.scheduledDate,
        timeSlot: values.timeSlot.trim(),
        mode: values.mode,
        venueAddress: values.mode === 'in_person' ? values.venueAddress?.trim() : '',
        sankalpaDetails: {
          gotra: values.gotra || '',
          nakshatra: values.nakshatra || '',
        },
        notes: values.notes || '',
      });
      setRequestReceipt(res.data.booking);
      dispatch(showToast({ type: 'success', message: 'Request received; it is unpaid and unconfirmed.' }));
      reset();
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'Request could not be submitted.' }));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Global Vaidika Sangha"
        title="Practitioner Directory & Puja Requests"
        subtitle="Only profiles explicitly approved by an administrator are listed. Approval here does not independently verify credentials. Submitting a request does not confirm an appointment or collect payment."
      />

      <div role="note" className="mb-8 rounded-2xl border border-amber-500/40 bg-amber-50 p-5 text-sm text-earth-800">
        Requests remain pending until the practitioner confirms availability. Payment and appointment confirmation are not configured here; no amount is charged.
      </div>

      {requestReceipt && (
        <div role="status" className="mb-8 flex items-start gap-3 rounded-2xl border border-amber-700/40 bg-amber-50 p-6 text-amber-950">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" />
          <div>
            <h4 className="font-sacred text-2xl font-bold">Request received — not confirmed</h4>
            <p className="mt-1 text-sm">
              Request code: <strong>{requestReceipt.bookingCode}</strong> · Status: <strong>{requestReceipt.status}</strong> · Payment: <strong>not configured</strong>. No appointment or payment is confirmed.
            </p>
          </div>
        </div>
      )}

      <PractitionerDirectoryFilters
        filters={filters}
        setFilters={setFilters}
        onSubmit={applyFilters}
        onReset={clearFilters}
        types={[{ value: 'pandit', label: 'Pandit' }, { value: 'acharya', label: 'Acharya' }]}
        locationProfiles={locationProfiles}
        showAvailabilityFilter
        showServiceCategories
      />
      {directoryError && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-900">{directoryError}</p>}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:col-span-7">
          {pandits.map((practitioner) => (
            <PanditCard
              key={practitioner._id}
              pandit={practitioner}
              onSelect={selectPandit}
            />
          ))}
          {directoryLoading && <p role="status" className="sacred-manuscript-card rounded-2xl p-6 text-sm text-earth-700 md:col-span-2">Loading verified practitioner profiles…</p>}
          {!directoryLoading && !directoryError && pandits.length === 0 && (
            <div className="sacred-manuscript-card rounded-2xl p-6 text-sm text-earth-700 md:col-span-2">
              No profiles match these filters. Only administrator-approved profiles are shown; the directory does not display synthetic profiles.
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="sacred-manuscript-card sticky top-24 rounded-2xl p-6">
            <h3 className="font-sacred text-2xl font-bold text-maroon-900">
              {selectedPandit ? `Puja request: ${selectedPandit.displayName}` : 'Select an approved practitioner'}
            </h3>
            <p className="mt-1 text-xs text-earth-600">Choose a preferred date and time in the practitioner's local time zone. Listed weekly windows are enforced; any request still needs practitioner confirmation.</p>

            <form onSubmit={handleSubmit(onBookSubmit)} className="mt-5 space-y-4">
              {selectedPandit && selectedPandit.acceptingBookings !== true && <p role="note" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950">This profile is not currently accepting booking requests. The Master Admin must enable availability before requests can be submitted.</p>}

              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">Select listed service</label>
                <select {...register('serviceName', { required: true })} onChange={(event) => { const offer = (selectedPandit?.servicesOffered || []).find((service) => (service.name?.en || service.name) === event.target.value); setValue('ritualName', event.target.value); setValue('serviceName', event.target.value, { shouldValidate: true }); if (offer?.category) setValue('serviceCategory', offer.category); }} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2 text-sm">
                  <option value="">Choose an offered ritual/service</option>
                  {(selectedPandit?.servicesOffered || []).filter((service) => service.active !== false).map((service) => <option key={`${service.category || 'other'}-${service.name?.en || service.name}`} value={service.name?.en || service.name}>{service.name?.en || service.name} · {service.currency} {Number(service.baseDakshina).toLocaleString()}</option>)}
                </select>
                {selectedOffer && <p className="mt-1 text-xs text-earth-600">Listed fee: {selectedOffer.currency} {Number(selectedOffer.baseDakshina).toLocaleString()} · {selectedOffer.durationMinutes} minutes. This is informational only; checkout is disabled.</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">Puja / Samskara ritual</label>
                <input type="text" {...register('ritualName', { required: true, minLength: 2 })} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2 text-sm" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-earth-800">Preferred local date</label>
                  <input type="date" min={localDateString(selectedPandit?.location?.timezone)} {...register('scheduledDate', { required: true })} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-earth-800">Service mode</label>
                  <select {...register('mode', { required: true })} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm">
                    <option value="">Choose offered mode</option>
                    {selectedPandit?.location?.supportsOnline && <option value="online">Online request</option>}
                    {selectedPandit?.location?.supportsInPerson && <option value="in_person">In-person request</option>}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">Preferred time ({selectedPandit?.location?.timezone || 'UTC'})</label>
                  <input type="time" {...register('timeSlot', { required: true })} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm" />
              </div>

              {selectedMode === 'in_person' && (
                <div>
                  <label className="block text-xs font-semibold uppercase text-earth-800">Venue address</label>
                  <input type="text" {...register('venueAddress', { required: true, minLength: 3 })} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm" />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-earth-800">Gotra (optional)</label>
                  <input type="text" placeholder="Optional" {...register('gotra')} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-earth-800">Janma Nakshatra (optional)</label>
                  <input type="text" placeholder="Optional" {...register('nakshatra')} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-earth-800">Additional notes (optional)</label>
                <textarea rows={2} {...register('notes')} placeholder="Details for the practitioner" className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2 text-sm" />
              </div>

              <button type="submit" disabled={!selectedPandit || !selectedMode || selectedPandit.acceptingBookings !== true || !selectedOffer} className="w-full cursor-pointer rounded-xl bg-maroon-800 py-3 text-sm font-semibold text-ivory-50 transition hover:bg-saffron-600 disabled:cursor-not-allowed disabled:opacity-50">
                {selectedPandit?.acceptingBookings === true ? 'Submit unpaid request (not confirmed)' : 'Select a practitioner accepting requests'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
