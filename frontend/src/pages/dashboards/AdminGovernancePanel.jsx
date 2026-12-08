import React, { useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice.js';
import { bookingService } from '../../services/bookingService.js';

const ROLE_OPTIONS = ['user', 'pandit', 'astrologer', 'numerologist', 'content_editor', 'vedic_scholar', 'admin'];
const LINK_ROLES = {
  pandit: ['pandit'],
  acharya: ['pandit'],
  astrologer: ['astrologer'],
  numerologist: ['numerologist'],
};
const splitList = (value) => value.split(',').map((item) => item.trim()).filter(Boolean);

export default function AdminGovernancePanel({ users = [], onRefresh, isMasterAdmin = false, currentUserId = '' }) {
  const dispatch = useDispatch();
  const [roleDrafts, setRoleDrafts] = useState({});
  const [savingRole, setSavingRole] = useState('');
  const [savingStatus, setSavingStatus] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profile, setProfile] = useState({
    practitionerType: '',
    userId: '',
    displayName: '',
    title: '',
    bio: '',
    qualification: '',
    educationalBackground: '',
    traditionalLearning: '',
    avatarUrl: '',
    sampradaya: '',
    experienceYears: '',
    languagesSpoken: '',
    specializations: '',
    city: '',
    stateProvince: '',
    localArea: '',
    address: '',
    country: '',
    timezone: '',
    supportsOnline: false,
    supportsInPerson: false,
    acceptingBookings: false,
    availabilityDay: '',
    availabilityStart: '',
    availabilityEnd: '',
    serviceName: '',
    serviceCategory: 'other',
    baseDakshina: '',
    currency: '',
    durationMinutes: '',
  });

  const linkedUsers = useMemo(
    () => users.filter((item) => LINK_ROLES[profile.practitionerType]?.includes(item.role)),
    [users, profile.practitionerType]
  );

  const setField = (key, value) => setProfile((current) => ({
    ...current,
    [key]: value,
    ...(key === 'practitionerType' ? { userId: '' } : {}),
  }));

  const saveRole = async (user) => {
    const role = roleDrafts[user._id] || user.role;
    setSavingRole(String(user._id));
    try {
      await bookingService.updateUserRole(user._id, role);
      dispatch(showToast({ type: 'success', message: `Role updated for ${user.fullName}.` }));
      onRefresh?.();
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'Role update failed.' }));
    } finally {
      setSavingRole('');
    }
  };

  const toggleAccountStatus = async (user) => {
    const isActive = user.isActive === false;
    setSavingStatus(String(user._id));
    try {
      await bookingService.updateUserStatus(user._id, isActive);
      dispatch(showToast({ type: 'success', message: `Account ${isActive ? 'reactivated' : 'suspended'} for ${user.fullName}.` }));
      onRefresh?.();
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'Account status could not be updated.' }));
    } finally {
      setSavingStatus('');
    }
  };

  const createProfile = async (event) => {
    event.preventDefault();
    if (!profile.userId) {
      dispatch(showToast({ type: 'error', message: 'Link the profile to a real practitioner account first.' }));
      return;
    }
    const availabilityProvided = Boolean(profile.availabilityDay || profile.availabilityStart || profile.availabilityEnd);
    if (availabilityProvided && !(profile.availabilityDay && profile.availabilityStart && profile.availabilityEnd)) {
      dispatch(showToast({ type: 'error', message: 'Complete the weekday and both times, or leave weekly availability unset.' }));
      return;
    }
    setSavingProfile(true);
    try {
      await bookingService.createPractitioner({
        userId: profile.userId,
        displayName: profile.displayName.trim(),
        practitionerType: profile.practitionerType,
        title: { en: profile.title.trim() },
        bio: { en: profile.bio.trim() },
        qualification: profile.qualification.trim(),
        educationalBackground: profile.educationalBackground.trim(),
        traditionalLearning: profile.traditionalLearning.trim(),
        avatarUrl: profile.avatarUrl.trim(),
        sampradaya: profile.sampradaya.trim(),
        experienceYears: Number(profile.experienceYears),
        languagesSpoken: splitList(profile.languagesSpoken),
        specializations: splitList(profile.specializations),
        location: {
          city: profile.city.trim(),
          stateProvince: profile.stateProvince.trim(),
          localArea: profile.localArea.trim(),
          address: profile.address.trim(),
          country: profile.country.trim(),
          timezone: profile.timezone.trim(),
          supportsOnline: profile.supportsOnline,
          supportsInPerson: profile.supportsInPerson,
        },
        availabilitySlots: availabilityProvided ? [{
          dayOfWeek: profile.availabilityDay,
          startTime: profile.availabilityStart,
          endTime: profile.availabilityEnd,
        }] : [],
        acceptingBookings: profile.acceptingBookings,
        servicesOffered: [{
          name: { en: profile.serviceName.trim() },
          category: profile.serviceCategory,
          baseDakshina: Number(profile.baseDakshina),
          currency: profile.currency,
          durationMinutes: Number(profile.durationMinutes),
          active: true,
        }],
      });
      dispatch(showToast({ type: 'success', message: 'Profile created for admin review; it is not public until approved.' }));
      setProfile((current) => ({ ...current, displayName: '', title: '', bio: '', serviceName: '', baseDakshina: '', userId: '' }));
      onRefresh?.();
    } catch (error) {
      dispatch(showToast({ type: 'error', message: error.message || 'Profile creation failed.' }));
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <section className="sacred-manuscript-card space-y-8 rounded-2xl p-6">
      <div>
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">People, Roles & Practitioner Profiles</h2>
        <p className="mt-1 text-sm text-earth-700">Registration creates an ordinary user only. Assign practitioner roles deliberately, then create and review each profile. New profiles are pending and have no fabricated ratings. Credential-document collection and independent verification are not available.</p>
      </div>

      {isMasterAdmin && <div className="overflow-x-auto">
        <h3 className="mb-3 font-sacred text-xl font-bold text-maroon-900">Master Admin · Assign platform roles</h3>
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead><tr className="border-b border-gold-500/30 text-maroon-900"><th className="py-2">Account</th><th>Email</th><th>Current role</th><th>Status</th><th>New role</th><th>Account action</th><th /></tr></thead>
          <tbody className="divide-y divide-gold-500/15">{users.map((user) => <tr key={user._id}>
            <td className="py-2">{user.fullName}</td><td>{user.email}</td><td>{user.role}</td>
            <td><span className={user.isActive === false ? 'font-semibold text-red-800' : 'font-semibold text-emerald-800'}>{user.isActive === false ? 'Suspended' : 'Active'}</span></td>
            <td><select value={roleDrafts[user._id] || user.role} onChange={(event) => setRoleDrafts((current) => ({ ...current, [user._id]: event.target.value }))} className="rounded border border-gold-500/40 bg-white px-2 py-1">
              {ROLE_OPTIONS.map((role) => <option key={role}>{role}</option>)}
            </select></td>
            <td><button type="button" disabled={savingStatus === String(user._id) || String(user._id) === String(currentUserId)} onClick={() => toggleAccountStatus(user)} className={`rounded px-3 py-1.5 font-semibold disabled:opacity-50 ${user.isActive === false ? 'border border-emerald-300 text-emerald-800' : 'border border-red-300 text-red-800'}`}>{savingStatus === String(user._id) ? 'Saving…' : user.isActive === false ? 'Reactivate' : 'Suspend'}</button></td>
            <td><button type="button" disabled={savingRole === String(user._id) || (roleDrafts[user._id] || user.role) === user.role} onClick={() => saveRole(user)} className="rounded bg-maroon-800 px-3 py-1.5 font-semibold text-white disabled:opacity-50">{savingRole === String(user._id) ? 'Saving…' : 'Save role'}</button></td>
          </tr>)}</tbody>
        </table>
        {users.length === 0 && <p className="mt-3 text-sm text-earth-600">No registered accounts yet. Register the real owner account, then assign roles here.</p>}
      </div>}

      {isMasterAdmin && <form onSubmit={createProfile} className="grid gap-4 md:grid-cols-2">
        <h3 className="font-sacred text-xl font-bold text-maroon-900 md:col-span-2">Create a real practitioner profile</h3>
        <label className="text-xs font-semibold text-earth-800">Practitioner type
          <select required value={profile.practitionerType} onChange={(event) => setField('practitionerType', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">
            <option value="">Choose practitioner type</option>
            {Object.keys(LINK_ROLES).map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-earth-800">Linked account
          <select required value={profile.userId} onChange={(event) => setField('userId', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">
            <option value="">Select a matching real account</option>
            {linkedUsers.map((item) => <option key={item._id} value={item._id}>{item.fullName} · {item.email}</option>)}
          </select>
          {linkedUsers.length === 0 && <span className="mt-1 block font-normal text-amber-800">No account with the required role. A Master Admin must assign the role first.</span>}
        </label>
        <label className="text-xs font-semibold text-earth-800">Public display name
          <input required minLength="2" maxLength="120" value={profile.displayName} onChange={(event) => setField('displayName', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Title (English)
          <input required value={profile.title} onChange={(event) => setField('title', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800 md:col-span-2">Biography (English)
          <textarea required rows="3" value={profile.bio} onChange={(event) => setField('bio', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Qualification
          <input value={profile.qualification} onChange={(event) => setField('qualification', event.target.value)} placeholder="Degree, title, or qualification (as supplied)" className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Educational background
          <textarea rows="2" value={profile.educationalBackground} onChange={(event) => setField('educationalBackground', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800 md:col-span-2">Traditional learning / guru-shishya training
          <textarea rows="2" value={profile.traditionalLearning} onChange={(event) => setField('traditionalLearning', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800 md:col-span-2">Photograph URL (upload storage is not configured)
          <input type="url" value={profile.avatarUrl} onChange={(event) => setField('avatarUrl', event.target.value)} placeholder="https://…" className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Sampradaya / lineage
          <input value={profile.sampradaya} onChange={(event) => setField('sampradaya', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Experience (years)
            <input required type="number" min="0" max="80" step="1" value={profile.experienceYears} onChange={(event) => setField('experienceYears', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Languages (comma-separated)
          <input value={profile.languagesSpoken} onChange={(event) => setField('languagesSpoken', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Specializations (comma-separated)
          <input value={profile.specializations} onChange={(event) => setField('specializations', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">City
          <input required value={profile.city} onChange={(event) => setField('city', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">State / province
          <input value={profile.stateProvince} onChange={(event) => setField('stateProvince', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Local area / neighborhood
          <input value={profile.localArea} onChange={(event) => setField('localArea', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Country
          <input required value={profile.country} onChange={(event) => setField('country', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Practice address
          <input value={profile.address} onChange={(event) => setField('address', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">IANA time zone
          <input required={profile.acceptingBookings || Boolean(profile.availabilityDay || profile.availabilityStart || profile.availabilityEnd)} value={profile.timezone} onChange={(event) => setField('timezone', event.target.value)} placeholder="e.g. Asia/Dubai" className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <div className="flex items-center gap-5 text-xs font-semibold text-earth-800 md:col-span-2">
          <label className="flex items-center gap-2"><input type="checkbox" checked={profile.supportsOnline} onChange={(event) => setField('supportsOnline', event.target.checked)} /> Offers online service</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={profile.supportsInPerson} onChange={(event) => setField('supportsInPerson', event.target.checked)} /> Offers in-person service</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={profile.acceptingBookings} onChange={(event) => setField('acceptingBookings', event.target.checked)} /> Accepts booking requests</label>
        </div>
        <fieldset className="grid gap-3 rounded-lg border border-gold-500/30 p-3 md:col-span-2 md:grid-cols-3">
          <legend className="px-1 text-xs font-semibold text-earth-800">Weekly booking window (optional; requests need confirmation if omitted)</legend>
          <label className="text-xs font-semibold text-earth-800">Weekday
            <select value={profile.availabilityDay} onChange={(event) => setField('availabilityDay', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">
              <option value="">Not set</option>{['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => <option key={day}>{day}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-earth-800">Starts (practitioner local time)
            <input type="time" value={profile.availabilityStart} onChange={(event) => setField('availabilityStart', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
          </label>
          <label className="text-xs font-semibold text-earth-800">Ends (practitioner local time)
            <input type="time" value={profile.availabilityEnd} onChange={(event) => setField('availabilityEnd', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
          </label>
          <p className="text-xs font-normal text-earth-600 md:col-span-3">Use the IANA time zone above so customers choose a time that can be checked against the practitioner’s local schedule.</p>
        </fieldset>
        <label className="text-xs font-semibold text-earth-800">Service name (English)
          <input required value={profile.serviceName} onChange={(event) => setField('serviceName', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Service category
          <select value={profile.serviceCategory} onChange={(event) => setField('serviceCategory', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">
            <option value="marriage">Marriage ceremonies</option><option value="griha_pravesh">Griha Pravesh</option><option value="rudrabhishek">Rudrabhishek</option><option value="shraddha">Shraddha</option><option value="sanskara">Sanskara</option><option value="other">Other rituals</option>
          </select>
        </label>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-xs font-semibold text-earth-800">Price
            <input required type="number" min="0" step="0.01" value={profile.baseDakshina} onChange={(event) => setField('baseDakshina', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-2 py-2 text-sm" />
          </label>
          <label className="text-xs font-semibold text-earth-800">ISO currency code
            <input required minLength="3" maxLength="3" pattern="[A-Za-z]{3}" value={profile.currency} onChange={(event) => setField('currency', event.target.value.toUpperCase())} placeholder="AED, EUR, NPR…" className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-2 py-2 text-sm" />
          </label>
          <label className="text-xs font-semibold text-earth-800">Minutes
            <input required type="number" min="1" max="1440" value={profile.durationMinutes} onChange={(event) => setField('durationMinutes', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-2 py-2 text-sm" />
          </label>
        </div>
        <button type="submit" disabled={savingProfile || linkedUsers.length === 0} className="rounded-xl bg-maroon-800 px-4 py-3 text-sm font-semibold text-white hover:bg-saffron-600 disabled:cursor-not-allowed disabled:opacity-50 md:col-span-2">{savingProfile ? 'Saving…' : 'Create profile (pending admin review)'}</button>
      </form>}
    </section>
  );
}
