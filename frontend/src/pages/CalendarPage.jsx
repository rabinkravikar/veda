import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Calendar as CalendarIcon, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import PanchangaWidget from '../components/domain/PanchangaWidget.jsx';
import { contentService } from '../services/contentService.js';

const CITY_PRESETS = {
  Kathmandu: { city: 'Kathmandu', country: 'Nepal', latitude: 27.7172, longitude: 85.324, elevationMeters: 1400, timeZone: 'Asia/Kathmandu' },
  Pokhara: { city: 'Pokhara', country: 'Nepal', latitude: 28.2096, longitude: 83.9856, elevationMeters: 822, timeZone: 'Asia/Kathmandu' },
  Delhi: { city: 'Delhi', country: 'India', latitude: 28.6139, longitude: 77.209, elevationMeters: 216, timeZone: 'Asia/Kolkata' },
  Mumbai: { city: 'Mumbai', country: 'India', latitude: 19.076, longitude: 72.8777, elevationMeters: 14, timeZone: 'Asia/Kolkata' },
  Dubai: { city: 'Dubai', country: 'United Arab Emirates', latitude: 25.2048, longitude: 55.2708, elevationMeters: 5, timeZone: 'Asia/Dubai' },
  London: { city: 'London', country: 'United Kingdom', latitude: 51.5072, longitude: -0.1276, elevationMeters: 11, timeZone: 'Europe/London' },
  Singapore: { city: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198, elevationMeters: 15, timeZone: 'Asia/Singapore' },
  'New York': { city: 'New York', country: 'United States', latitude: 40.7128, longitude: -74.006, elevationMeters: 10, timeZone: 'America/New_York' },
};
const TIME_ZONES = typeof Intl !== 'undefined' && Intl.supportedValuesOf
  ? Intl.supportedValuesOf('timeZone')
  : ['Asia/Kathmandu', 'Asia/Kolkata', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'UTC'];
const OBSERVANCE_FILTERS = ['All', 'Ekadashi', 'Purnima', 'Amavasya', 'Sankranti', 'Chaturthi', 'Pradosh', 'Shivaratri', 'Vrata'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LOCAL_REMINDER_KEY = 'veda_dharma_calendar_reminders_v1';
const dateAtLocalZone = (date, timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const currentLocalDateTime = () => {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  now.setHours(Math.max(9, now.getHours() + 1));
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};
const initialLocation = { ...CITY_PRESETS.Kathmandu };
const locationQuery = (location) => ({
  city: location.city,
  country: location.country,
  latitude: Number(location.latitude),
  longitude: Number(location.longitude),
  elevationMeters: Number(location.elevationMeters || 0),
  timeZone: location.timeZone,
});
const periodRange = (date, view) => {
  const [year, month] = date.split('-').map(Number);
  if (view === 'yearly') return { startDate: `${year}-01-01`, endDate: `${year}-12-31` };
  if (view === 'monthly') {
    const endDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return { startDate: `${year}-${String(month).padStart(2, '0')}-01`, endDate: `${year}-${String(month).padStart(2, '0')}-${String(endDay).padStart(2, '0')}` };
  }
  return { startDate: date, endDate: date };
};
const markerMatches = (day, filter) => filter === 'All' || day?.observances?.some((item) => item.id?.toLowerCase() === filter.toLowerCase() || item.name?.toLowerCase().includes(filter.toLowerCase()));
const reminderRead = () => {
  try { return JSON.parse(localStorage.getItem(LOCAL_REMINDER_KEY) || '[]'); }
  catch { return []; }
};

export default function CalendarPage() {
  const [selectedDate, setSelectedDate] = useState(() => dateAtLocalZone(new Date(), initialLocation.timeZone));
  const [view, setView] = useState('daily');
  const [draftLocation, setDraftLocation] = useState(initialLocation);
  const [location, setLocation] = useState(initialLocation);
  const [days, setDays] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [calendarError, setCalendarError] = useState('');
  const [eventsError, setEventsError] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [reminders, setReminders] = useState(reminderRead);
  const [reminderTime, setReminderTime] = useState(currentLocalDateTime);
  const [reminderMessage, setReminderMessage] = useState('');
  const [reminderStatus, setReminderStatus] = useState('');

  const range = useMemo(() => periodRange(selectedDate, view), [selectedDate, view]);
  const selectedPanchanga = days.find((item) => item.gregorianDate === selectedDate) || null;
  const filteredDays = days.filter((item) => markerMatches(item, selectedFilter));
  const filteredEvents = events.filter((event) => selectedFilter === 'All' || event.specialObservances?.includes(selectedFilter));
  const eventsByDate = useMemo(() => events.reduce((map, event) => {
    map.set(event.gregorianDate, [...(map.get(event.gregorianDate) || []), event]);
    return map;
  }, new Map()), [events]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCalendarError('');
    setEventsError('');
    const params = { ...range, ...locationQuery(location) };
    Promise.allSettled([
      contentService.getPanchangaRange(params),
      contentService.getCalendarEvents({ ...range, ...(selectedFilter === 'All' ? {} : { observance: selectedFilter }) }),
    ]).then(([calendarResult, eventResult]) => {
      if (!active) return;
      if (calendarResult.status === 'fulfilled') setDays(calendarResult.value.data?.days || []);
      else { setDays([]); setCalendarError(calendarResult.reason?.message || 'Panchanga calculations could not be loaded.'); }
      if (eventResult.status === 'fulfilled') setEvents(eventResult.value.data || []);
      else { setEvents([]); setEventsError(eventResult.reason?.message || 'Editorial festival announcements could not be loaded.'); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [range.startDate, range.endDate, location, selectedFilter]);

  useEffect(() => {
    localStorage.setItem(LOCAL_REMINDER_KEY, JSON.stringify(reminders));
  }, [reminders]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      const due = reminders.filter((item) => new Date(item.at).getTime() <= now);
      if (!due.length) return;
      if ('Notification' in window && Notification.permission === 'granted') {
        due.forEach((item) => new Notification(item.title, { body: item.body, tag: item.id }));
      }
      setReminders((current) => current.filter((item) => !due.some((ready) => ready.id === item.id)));
    }, 15000);
    return () => window.clearInterval(timer);
  }, [reminders]);

  const updateLocation = (key, value) => {
    if (key === 'preset') {
      setDraftLocation(value === 'Custom location' ? { ...draftLocation, city: '', country: '', latitude: '', longitude: '', elevationMeters: 0 } : { ...CITY_PRESETS[value] });
      return;
    }
    setDraftLocation((current) => ({ ...current, [key]: value }));
  };

  const applyLocation = (event) => {
    event.preventDefault();
    const latitude = Number(draftLocation.latitude);
    const longitude = Number(draftLocation.longitude);
    if (!draftLocation.city.trim() || !draftLocation.country.trim() || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180 || !draftLocation.timeZone) {
      setCalendarError('Enter a city, country, valid coordinates, and IANA timezone before applying the location.');
      return;
    }
    setCalendarError('');
    setLocation({ ...draftLocation, latitude, longitude, elevationMeters: Number(draftLocation.elevationMeters || 0) });
  };

  const movePeriod = (direction) => {
    const [year, month, day] = selectedDate.split('-').map(Number);
    const next = view === 'yearly'
      ? new Date(Date.UTC(year + direction, month - 1, day))
      : view === 'monthly'
        ? new Date(Date.UTC(year, month - 1 + direction, 1))
        : new Date(Date.UTC(year, month - 1, day + direction));
    setSelectedDate(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`);
  };

  const addReminder = async (event) => {
    event.preventDefault();
    setReminderStatus('');
    if (!('Notification' in window)) { setReminderStatus('This browser does not support notifications.'); return; }
    if (!reminderTime || new Date(reminderTime).getTime() <= Date.now()) { setReminderStatus('Choose a future reminder time in your device’s local time.'); return; }
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') { setReminderStatus('Notification permission was not granted; no reminder was saved.'); return; }
    const eventTitle = eventsByDate.get(selectedDate)?.[0]?.festivals?.[0]?.name;
    const title = eventTitle ? `Calendar reminder: ${eventTitle.en || eventTitle}` : `Panchanga reminder · ${selectedDate}`;
    setReminders((current) => [...current, {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      at: new Date(reminderTime).toISOString(),
      title,
      body: reminderMessage.trim() || `${location.city} · ${selectedDate}. Open the calendar to review the calculated observance and local details.`,
    }].slice(-100));
    setReminderStatus('Saved on this device. The page must remain open for the notification to fire.');
  };

  const monthDays = view === 'monthly' ? days : [];
  const yearMonths = view === 'yearly' ? Array.from({ length: 12 }, (_, monthIndex) => ({
    year: Number(selectedDate.slice(0, 4)),
    month: monthIndex + 1,
    days: filteredDays.filter((day) => Number(day.gregorianDate.slice(5, 7)) === monthIndex + 1),
  })) : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Free local calculations · Gregorian & Bikram Sambat"
        title="Nepali Patro & Hindu Panchanga"
        subtitle="Sunrise-based Panchanga calculations for Nepal, India, UAE, and custom international locations. Computed tithi markers are separate from source-verified editorial festival announcements."
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="space-y-5 lg:col-span-4">
          <form onSubmit={applyLocation} className="sacred-manuscript-card space-y-3 rounded-2xl p-5">
            <h2 className="flex items-center gap-2 font-semibold text-maroon-900"><MapPin className="h-4 w-4" /> Location & timezone</h2>
            <label className="block text-xs font-semibold text-earth-800">Choose a city or custom location
              <select value={Object.keys(CITY_PRESETS).find((key) => CITY_PRESETS[key].city === draftLocation.city) || 'Custom location'} onChange={(event) => updateLocation('preset', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">
                {Object.keys(CITY_PRESETS).map((city) => <option key={city}>{city}</option>)}<option>Custom location</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-semibold text-earth-800">City<input required maxLength="100" value={draftLocation.city} onChange={(event) => updateLocation('city', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-semibold text-earth-800">Country<input required maxLength="80" value={draftLocation.country} onChange={(event) => updateLocation('country', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-semibold text-earth-800">Latitude<input required type="number" step="any" min="-90" max="90" value={draftLocation.latitude} onChange={(event) => updateLocation('latitude', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-semibold text-earth-800">Longitude<input required type="number" step="any" min="-180" max="180" value={draftLocation.longitude} onChange={(event) => updateLocation('longitude', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>
              <label className="col-span-2 text-xs font-semibold text-earth-800">IANA timezone<input required list="panchanga-timezones" value={draftLocation.timeZone} onChange={(event) => updateLocation('timeZone', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" placeholder="Asia/Kathmandu" /><datalist id="panchanga-timezones">{TIME_ZONES.map((zone) => <option key={zone} value={zone} />)}</datalist></label>
            </div>
            <button type="submit" className="w-full rounded-lg bg-maroon-800 px-4 py-2 text-sm font-semibold text-white hover:bg-maroon-900">Apply location</button>
          </form>

          <div className="sacred-manuscript-card space-y-3 rounded-2xl p-5">
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-800">Inspect date</label>
            <div className="flex items-center gap-3"><CalendarIcon className="h-5 w-5 text-saffron-600" /><input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} className="w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2 text-sm text-earth-900" /></div>
            <div className="grid grid-cols-3 gap-2">{[['daily', 'Daily'], ['monthly', 'Monthly'], ['yearly', 'Yearly']].map(([value, label]) => <button key={value} type="button" onClick={() => setView(value)} aria-pressed={view === value} className={`rounded-lg px-3 py-2 text-xs font-semibold ${view === value ? 'bg-maroon-800 text-white' : 'border border-gold-500/40 bg-ivory-50 text-earth-800'}`}>{label}</button>)}</div>
            <div className="flex items-center justify-between gap-2"><button type="button" onClick={() => movePeriod(-1)} aria-label="Previous period" className="rounded-lg border border-gold-500/40 p-2 text-maroon-900"><ChevronLeft className="h-4 w-4" /></button><span className="text-center text-sm font-semibold text-maroon-900">{view === 'yearly' ? selectedDate.slice(0, 4) : selectedDate.slice(0, 7)}</span><button type="button" onClick={() => movePeriod(1)} aria-label="Next period" className="rounded-lg border border-gold-500/40 p-2 text-maroon-900"><ChevronRight className="h-4 w-4" /></button></div>
          </div>

          <form onSubmit={addReminder} className="sacred-manuscript-card space-y-3 rounded-2xl p-5">
            <h2 className="flex items-center gap-2 font-semibold text-maroon-900"><Bell className="h-4 w-4" /> Device reminder</h2>
            <p className="text-xs leading-relaxed text-earth-700">Stored only in this browser. Notifications require permission and the page to stay open; this is not server push or a background alarm. Time is your device’s local time.</p>
            <label className="block text-xs font-semibold text-earth-800">Remind me at<input type="datetime-local" value={reminderTime} onChange={(event) => setReminderTime(event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>
            <label className="block text-xs font-semibold text-earth-800">Reminder note (optional)<input maxLength="120" value={reminderMessage} onChange={(event) => setReminderMessage(event.target.value)} placeholder="Review today's tithi" className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>
            <button type="submit" className="w-full rounded-lg border border-maroon-800 px-4 py-2 text-sm font-semibold text-maroon-900">Save reminder for selected date</button>
            {reminderStatus && <p role="status" className="text-xs text-earth-700">{reminderStatus}</p>}
            {reminders.length > 0 && <p className="text-xs text-earth-600">{reminders.length} reminder(s) saved on this device. Notifications are checked while this page remains open.</p>}
          </form>
        </aside>

        <main className="space-y-6 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2">{OBSERVANCE_FILTERS.map((filter) => <button key={filter} type="button" onClick={() => setSelectedFilter(filter)} aria-pressed={selectedFilter === filter} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${selectedFilter === filter ? 'bg-maroon-800 text-white' : 'border border-gold-500/40 bg-ivory-100 text-earth-800'}`}>{filter}</button>)}</div>
          {calendarError && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">{calendarError}</p>}
          {loading && <p role="status" className="text-sm text-earth-600">Calculating Panchanga for {location.city}…</p>}

          {view === 'daily' && selectedPanchanga && <PanchangaWidget panchanga={selectedPanchanga} location={location} />}
          {view === 'daily' && !loading && !selectedPanchanga && !calendarError && <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">No Panchanga result is available for this date and location.</p>}

          {view === 'monthly' && <section className="sacred-manuscript-card rounded-2xl p-4 sm:p-6"><h2 className="mb-4 font-sacred text-2xl font-bold text-maroon-900">Monthly calculated observances · {range.startDate.slice(0, 7)}</h2><div className="grid grid-cols-7 gap-1 text-center text-[11px] text-earth-600">{DAYS.map((day) => <div key={day} className="py-2 font-bold">{day}</div>)}{Array.from({ length: new Date(`${range.startDate}T00:00:00`).getDay() }, (_, index) => <div key={`blank-${index}`} />)}{monthDays.map((day) => <button key={day.gregorianDate} type="button" onClick={() => setSelectedDate(day.gregorianDate)} className={`min-h-20 rounded-lg border p-1 text-left ${day.gregorianDate === selectedDate ? 'border-maroon-800 bg-gold-200/50' : 'border-gold-500/20 bg-ivory-50'}`}><span className="block text-sm font-bold text-maroon-900">{Number(day.gregorianDate.slice(-2))}</span><span className="block text-[9px] text-earth-600">{day.bikramSambat ? `${day.bikramSambat.monthName.slice(0, 3)} ${day.bikramSambat.day}` : 'BS n/a'}</span>{day.observances?.slice(0, 1).map((marker) => <span key={marker.id} className="mt-1 block truncate rounded bg-maroon-800/10 px-1 text-[9px] text-maroon-900">{marker.name}</span>)}{eventsByDate.get(day.gregorianDate)?.length > 0 && <span className="mt-1 block truncate text-[9px] font-bold text-saffron-700">Editorial event</span>}</button>)}</div><p className="mt-3 text-xs text-earth-600">Only calculated tithi/solar markers appear on days; festival names appear separately only when source-verified editorial records exist.</p></section>}

          {view === 'yearly' && <section className="sacred-manuscript-card rounded-2xl p-4 sm:p-6"><h2 className="mb-4 font-sacred text-2xl font-bold text-maroon-900">Year at a glance · {selectedDate.slice(0, 4)}</h2><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{yearMonths.map((month) => <div key={month.month} className="rounded-xl border border-gold-500/30 bg-ivory-50 p-3"><h3 className="mb-2 text-sm font-bold text-maroon-900">{new Date(Date.UTC(month.year, month.month - 1, 1)).toLocaleString('en', { month: 'long', timeZone: 'UTC' })}</h3><div className="grid grid-cols-7 gap-1">{DAYS.map((day) => <span key={day} className="text-center text-[9px] text-earth-600">{day[0]}</span>)}{Array.from({ length: new Date(Date.UTC(month.year, month.month - 1, 1)).getUTCDay() }, (_, index) => <span key={`blank-${index}`} />)}{Array.from({ length: new Date(Date.UTC(month.year, month.month, 0)).getUTCDate() }, (_, index) => { const date = `${month.year}-${String(month.month).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`; const item = month.days.find((day) => day.gregorianDate === date); return <button key={date} type="button" onClick={() => setSelectedDate(date)} title={item?.observances?.map((marker) => marker.name).join(', ') || date} className={`aspect-square rounded text-[10px] ${date === selectedDate ? 'bg-maroon-800 text-white' : item?.observances?.length ? 'bg-gold-200 text-maroon-900' : 'text-earth-700 hover:bg-gold-100'}`}>{index + 1}</button>; })}</div></div>)}</div><p className="mt-3 text-xs text-earth-600">Highlighted dates have computed observance markers, not necessarily a named festival or regionally confirmed vrata date.</p></section>}

          {view !== 'daily' && selectedPanchanga && <div><h2 className="mb-3 font-semibold text-maroon-900">Selected date: {selectedDate}</h2><PanchangaWidget panchanga={selectedPanchanga} location={location} /></div>}

          <section className="space-y-3"><div><h2 className="font-sacred text-2xl font-bold text-maroon-900">Editorial festival announcements</h2><p className="text-xs text-earth-600">These records are kept distinct from calculated astronomical observance markers.</p></div>{eventsError && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">{eventsError}</p>}{filteredEvents.map((event) => <article key={event._id || event.gregorianDate} className="sacred-manuscript-card rounded-2xl p-5"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-sacred text-xl font-bold text-maroon-900">{event.festivals?.map((festival) => festival.name?.en || festival.name).join(', ') || 'Editorial calendar announcement'}</h3><button type="button" onClick={() => { setSelectedDate(event.gregorianDate); setView('daily'); }} className="text-xs font-semibold text-maroon-800 underline">{event.gregorianDate}</button></div><p className="mt-1 text-sm text-earth-700">{event.festivals?.map((festival) => festival.description?.en || festival.description).filter(Boolean).join(' ')}</p>{event.sourceCitation && <p className="mt-2 text-xs text-earth-600">Source: {event.sourceCitation}</p>}<p className="mt-2 text-[11px] font-semibold text-emerald-800">Editorial record · source verified</p></article>)}{!eventsError && filteredEvents.length === 0 && <div className="sacred-manuscript-card rounded-2xl p-5 text-sm text-earth-700">No source-verified editorial festival announcements are available for this period. This does not mean no observance exists; calculated tithi markers are listed separately.</div>}</section>
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">Calculation note: local Astronomy Engine positions and rise/set times are used with a labelled linear Lahiri approximation. Local Panchanga conventions may differ, particularly for vrata and festival dates. Confirm important observances with a trusted regional Panchanga or temple calendar.</p>
        </main>
      </div>
    </div>
  );
}
