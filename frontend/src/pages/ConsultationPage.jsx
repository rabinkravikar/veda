import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SectionHeader from '../components/common/SectionHeader.jsx';
import PanditCard from '../components/domain/PanditCard.jsx';
import PractitionerDirectoryFilters from '../components/domain/PractitionerDirectoryFilters.jsx';
import ConsultationInquiryPanel from '../components/domain/ConsultationInquiryPanel.jsx';
import { bookingService } from '../services/bookingService.js';

const EMPTY_FILTERS = { q: '', type: '', country: '', stateProvince: '', city: '', area: '', sampradaya: '', language: '', specialization: '', mode: '', category: '', available: '' };

export default function ConsultationPage() {
  const [specialists, setSpecialists] = useState([]);
  const [locationProfiles, setLocationProfiles] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  useEffect(() => {
    let active = true;
    bookingService.getPandits()
      .then((response) => {
        if (!active) return;
        const profiles = (response.data || []).filter((profile) => ['astrologer', 'numerologist'].includes(profile.practitionerType));
        setSpecialists(profiles);
        setLocationProfiles(profiles);
        setLoadError('');
      })
      .catch((error) => active && setLoadError(error.message || 'The specialist directory is unavailable.'))
      .finally(() => active && setDirectoryLoading(false));
    return () => { active = false; };
  }, []);

  const loadDirectory = async (nextFilters) => {
    setDirectoryLoading(true);
    setLoadError('');
    const params = { type: nextFilters.type, ...nextFilters };
    Object.keys(params).forEach((key) => { if (!String(params[key] || '').trim()) delete params[key]; });
    try {
      const response = await bookingService.getPandits(params);
      setSpecialists((response.data || []).filter((profile) => ['astrologer', 'numerologist'].includes(profile.practitionerType)));
    } catch (error) {
      setLoadError(error.message || 'The specialist directory is unavailable.');
      setSpecialists([]);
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Jyotisha & Numerology Consultations"
        title="One-on-One Consultation"
        subtitle="Scheduling is paused until calculation, practitioner availability, privacy, and payment requirements are configured. Administrator approval is not independent credential verification."
      />
      <div role="status" className="sacred-manuscript-card mb-8 rounded-2xl border border-amber-500/40 p-6">
        <h2 className="font-sacred text-xl font-bold text-maroon-900">Paid consultation booking is not configured</h2>
        <p className="mt-2 text-sm leading-relaxed text-earth-700">The separate free inquiry below is stored only as Pending and awaiting payment. No appointment is reserved, no chart or prediction is generated, no payment is taken, and no specialist can be assigned until a trusted payment provider and verified-payment callback are configured.</p>
        <Link to="/astrology" className="mt-4 inline-block text-sm font-semibold text-maroon-800 underline">Read the informational Jyotisha overview</Link>
      </div>
      <ConsultationInquiryPanel />
      <PractitionerDirectoryFilters
        filters={filters}
        setFilters={setFilters}
        onSubmit={applyFilters}
        onReset={clearFilters}
        types={[{ value: 'astrologer', label: 'Astrologer' }, { value: 'numerologist', label: 'Numerologist' }]}
        locationProfiles={locationProfiles}
      />
      {loadError && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-900">{loadError}</p>}
      <h2 className="mb-4 font-sacred text-2xl font-bold text-maroon-900">Administrator-approved astrologers and numerologists</h2>
      {directoryLoading ? <p role="status" className="rounded-xl border border-gold-500/30 bg-ivory-100 p-5 text-sm text-earth-700">Loading verified specialist profiles…</p> : specialists.length ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{specialists.map((profile) => <PanditCard key={profile._id} pandit={profile} />)}</div>
      ) : !loadError && (
        <p className="rounded-xl border border-gold-500/30 bg-ivory-100 p-5 text-sm text-earth-700">No verified specialist profiles match these filters. No synthetic profiles are shown.</p>
      )}
    </div>
  );
}
