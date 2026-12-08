import React from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';

const CONTROL_CLASS = 'mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2.5 text-sm text-earth-900 focus:border-maroon-700 focus:outline-none focus:ring-2 focus:ring-maroon-700/15';
const EMPTY_FILTERS = { q: '', type: '', country: '', stateProvince: '', city: '', area: '', language: '', specialization: '', mode: '', category: '', available: '' };

const serviceCategoryOptions = [
  ['marriage', 'Marriage ceremonies'], ['griha_pravesh', 'Griha Pravesh'], ['rudrabhishek', 'Rudrabhishek'],
  ['shraddha', 'Shraddha'], ['sanskara', 'Sanskara'], ['other', 'Other rituals'],
];

export default function PractitionerDirectoryFilters({ filters, setFilters, onSubmit, onReset, types = [], locationProfiles = [], showAvailabilityFilter = false, showServiceCategories = false }) {
  const change = (key) => (event) => setFilters((current) => ({ ...current, [key]: event.target.value }));
  const distinct = (values) => [...new Set(values.map((value) => String(value || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const locations = locationProfiles.map((profile) => profile.location || {});
  const traditions = distinct(locationProfiles.map((profile) => profile.sampradaya));
  const countries = distinct(locations.map((location) => location.country));
  const states = distinct(locations.filter((location) => !filters.country || location.country === filters.country).map((location) => location.stateProvince));
  const cities = distinct(locations.filter((location) => (!filters.country || location.country === filters.country) && (!filters.stateProvince || location.stateProvince === filters.stateProvince)).map((location) => location.city));
  const areas = distinct(locations.filter((location) => (!filters.country || location.country === filters.country) && (!filters.stateProvince || location.stateProvince === filters.stateProvince) && (!filters.city || location.city === filters.city)).map((location) => location.localArea));
  const changeLocation = (key) => (event) => setFilters((current) => ({
    ...current, [key]: event.target.value,
    ...(key === 'country' ? { stateProvince: '', city: '', area: '' } : {}),
    ...(key === 'stateProvince' ? { city: '', area: '' } : {}),
    ...(key === 'city' ? { area: '' } : {}),
  }));

  return (
    <form onSubmit={onSubmit} className="sacred-manuscript-card mb-6 rounded-2xl p-4 sm:p-5" role="search" aria-label="Filter practitioner directory">
      <div className="mb-3 flex items-center gap-2 font-sacred text-lg font-bold text-maroon-900">
        <Filter className="h-4 w-4" /> Find a practitioner
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-earth-800 sm:col-span-2">
          Search name, bio, sampradaya, service or location
          <input type="search" value={filters.q} onChange={change('q')} maxLength={120} placeholder="e.g. Sanskrit, Vedic ritual, Dubai" className={CONTROL_CLASS} />
        </label>
        <label className="text-xs font-semibold text-earth-800">
          Practitioner type
          <select value={filters.type} onChange={change('type')} className={CONTROL_CLASS}>
            <option value="">All listed types</option>
            {types.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-earth-800">
          Service mode
          <select value={filters.mode} onChange={change('mode')} className={CONTROL_CLASS}>
            <option value="">Any mode</option>
            <option value="online">Online</option>
            <option value="in_person">In person</option>
          </select>
        </label>
        <label className="text-xs font-semibold text-earth-800">
          Country
          <select value={filters.country} onChange={changeLocation('country')} className={CONTROL_CLASS}><option value="">Any country</option>{countries.map((value) => <option key={value}>{value}</option>)}</select>
        </label>
        <label className="text-xs font-semibold text-earth-800">
          State / province
          <select value={filters.stateProvince} onChange={changeLocation('stateProvince')} disabled={!filters.country} className={CONTROL_CLASS}><option value="">Any state / province</option>{states.map((value) => <option key={value}>{value}</option>)}</select>
        </label>
        <label className="text-xs font-semibold text-earth-800">
          City
          <select value={filters.city} onChange={changeLocation('city')} disabled={!filters.country} className={CONTROL_CLASS}><option value="">Any city</option>{cities.map((value) => <option key={value}>{value}</option>)}</select>
        </label>
        <label className="text-xs font-semibold text-earth-800">
          Local area
          <select value={filters.area} onChange={changeLocation('area')} disabled={!filters.city} className={CONTROL_CLASS}><option value="">Any area</option>{areas.map((value) => <option key={value}>{value}</option>)}</select>
        </label>
        <label className="text-xs font-semibold text-earth-800">
          Language
          <input value={filters.language} onChange={change('language')} maxLength={60} placeholder="e.g. Nepali, Sanskrit" className={CONTROL_CLASS} />
        </label>
        <label className="text-xs font-semibold text-earth-800">
          Specialization
          <input value={filters.specialization} onChange={change('specialization')} maxLength={100} placeholder="e.g. Griha Pravesh" className={CONTROL_CLASS} />
        </label>
        <label className="text-xs font-semibold text-earth-800">
          Sampradaya / tradition
          <select value={filters.sampradaya} onChange={change('sampradaya')} className={CONTROL_CLASS}>
            <option value="">Any tradition</option>
            {traditions.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        {showServiceCategories && <label className="text-xs font-semibold text-earth-800">Ritual category
          <select value={filters.category} onChange={change('category')} className={CONTROL_CLASS}><option value="">All ritual categories</option>{serviceCategoryOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </label>}
        {showAvailabilityFilter && <label className="flex items-end gap-2 pb-3 text-xs font-semibold text-earth-800"><input type="checkbox" checked={filters.available === 'true'} onChange={(event) => setFilters((current) => ({ ...current, available: event.target.checked ? 'true' : '' }))} />Available and accepting booking requests</label>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-maroon-900">
          <Search className="h-4 w-4" /> Apply filters
        </button>
        <button type="button" onClick={onReset} className="inline-flex items-center gap-2 rounded-xl border border-gold-600/50 px-4 py-2.5 text-sm font-semibold text-maroon-900 hover:bg-ivory-100">
          <RotateCcw className="h-4 w-4" /> Clear
        </button>
      </div>
    </form>
  );
}
