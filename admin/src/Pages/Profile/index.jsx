import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getUserDetails, updateUserDetails, uploadAvatar, uploadBanner } from '../../utils/api';
import { useNavigate } from 'react-router-dom';

const sampleRecent = new Array(10).fill(0).map((_, i) => ({
  id: i + 1,
  title: `You changed ${['role', 'password', 'shipping address'][i % 3]}`,
  time: '11/02/2023 10:40:55 AM',
  detail: `Activity detail #${i + 1}`,
}));

const sampleYourActivities = [
  { id: 1, text: "You added a role 'Sales Lead'", date: '19/02/2023 10:40:55 AM' },
  { id: 2, text: "You assigned task 'API Integration' to a role 'Technical Lead - BE'", date: '19/02/2023 09:40:55 AM' },
  { id: 3, text: "You updated product price for SKU-123", date: '18/02/2023 08:20:17 AM' },
];

const Profile = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '' });
  const [avatarPreview, setAvatarPreview] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [bannerPreview, setBannerPreview] = useState('');
  const bannerInputRef = useRef(null);
  const [bannerFile, setBannerFile] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const res = await getUserDetails();
        if (res && res.success) {
          const u = res.user || res.data || res;
          if (!mounted) return;
          setForm({ name: u.name || '', email: u.email || '', phone: u.phone || '', address: u.address || u.region || '' });
          setAvatarPreview(u.avatar || '');
          setBannerPreview(u.banner || u.cover || '');
          if (u) login(u, { remember: true });
        } else if (user) {
          setForm({ name: user.name || '', email: user.email || '', phone: user.phone || '', address: user.address || user.region || '' });
          setAvatarPreview(user.avatar || '');
          setBannerPreview(user.banner || user.cover || '');
        }
      } catch (err) {
      if (user) {
        setForm({ name: user.name || '', email: user.email || '', phone: user.phone || '', address: user.address || user.region || '' });
        setAvatarPreview(user.avatar || '');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onChange = (key) => (e) => setForm((s) => ({ ...s, [key]: e.target.value }));

  const onFile = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    setAvatarFile(f);
    setAvatarPreview(URL.createObjectURL(f));
  };

  const onBannerFile = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    // set file and show preview immediately; actual upload will occur when user saves
    const preview = URL.createObjectURL(f);
    setBannerPreview(preview);
    setBannerFile(f);
  };

  // upload avatar/banner if user selected files; return object with URLs
  const uploadAssetsIfNeeded = async () => {
    let avatarUrl = avatarPreview;
    let bannerUrl = bannerPreview;
    if (avatarFile) {
      try {
        const res = await uploadAvatar(avatarFile);
        avatarUrl = res?.avatar || res?.data?.avatar || res?.data || res;
      } catch (err) {
        setError('Avatar upload failed');
      }
    }
    if (bannerFile) {
      try {
        const res = await uploadBanner(bannerFile);
        bannerUrl = res?.banner || res?.data?.banner || res?.data || res;
      } catch (err) {
        setError('Banner upload failed');
      }
    }
    return { avatarUrl, bannerUrl };
  };

  const handleSave = async (e) => {
    e && e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
  const { avatarUrl, bannerUrl } = await uploadAssetsIfNeeded();
  const id = user?._id || user?.id;
  // split full name into firstName / lastName for server compatibility
  const parts = (form.name || '').trim().split(/\s+/).filter(Boolean);
  const firstName = parts.length ? parts[0] : '';
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
  const payload = { firstName, lastName, phone: form.phone, address: form.address, avatar: avatarUrl, banner: bannerUrl };
      const res = await updateUserDetails(id, payload);
      if (res && res.success) {
        const updated = res.user || { ...user, ...payload };
        login(updated, { remember: true });
        setSuccess('Profile updated successfully');
      } else {
        setError((res && (res.message || res.data?.message)) || 'Update failed');
      }
    } catch (err) {
      setError(err?.message || 'Update failed');
    } finally {
      setSaving(false);
      setTimeout(() => setSuccess(''), 3000);
    }
  };

  if (loading) return <div className="p-6">Loading profile…</div>;

  return (
    <div className="p-6">
      <div className="bg-white rounded shadow overflow-hidden">
        {/* Banner */}
        <div className="relative">
          <div className="h-36 bg-gradient-to-r from-sky-200 to-sky-400">
            {bannerPreview ? (
              <img src={bannerPreview} alt="banner" className="w-full h-36 object-cover" />
            ) : null}
          </div>

          {/* Avatar + Edit button */}
          <div className="absolute left-8 -bottom-12 flex items-center gap-6">
            <div className="w-28 h-28 rounded-full ring-4 ring-white overflow-hidden bg-white shadow">
              {avatarPreview ? (
                // eslint-disable-next-line jsx-a11y/img-redundant-alt
                <img src={avatarPreview} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-100 text-2xl font-semibold">{(user?.name || user?.email || '').slice(0,2).toUpperCase()}</div>
              )}
            </div>

            <div>
              <label className="inline-flex items-center px-3 py-2 bg-white border rounded cursor-pointer text-sm shadow">
                <input type="file" accept="image/*" onChange={onFile} className="hidden" />
                Change
              </label>
            </div>
          </div>

          <div className="absolute right-6 top-4 flex items-center gap-3">
            <input ref={bannerInputRef} type="file" accept="image/*" onChange={onBannerFile} className="hidden" />
            <button
              onClick={() => {
                // trigger banner file chooser
                try {
                  if (bannerInputRef.current) bannerInputRef.current.click();
                } catch (e) {
                  console.error(e);
                }
              }}
              className="px-4 py-2 bg-white text-slate-800 border rounded"
            >
              Change banner
            </button>
            {/* Edit Profile button removed per request */}
          </div>
        </div>

        {/* Main content area */}
        <div className="px-8 pt-16 pb-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left column: profile + activities */}
            <div className="lg:col-span-2">
              <div className="bg-white border rounded p-6 mb-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-xl font-semibold">{form.name || 'Unknown'}</h3>
                    <p className="text-sm text-gray-500">{form.email}</p>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="text-xs text-gray-500">Role</div>
                    <div className="font-medium">{(user?.role || 'Administrator')}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500">Address</div>
                    <div className="font-medium">{form.address || 'Central US'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500">Email</div>
                    <div className="font-medium">{form.email}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500">Contact</div>
                    <div className="font-medium">{form.phone || '(+61) (45687) (45687)'}</div>
                  </div>
                </div>

                {/* Editable form (collapsed under details) */}
                <form onSubmit={handleSave} className="mt-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-gray-600">Full name</label>
                      <input value={form.name} onChange={onChange('name')} className="mt-1 block w-full border rounded px-3 py-2" />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-600">Phone</label>
                      <input value={form.phone} onChange={onChange('phone')} className="mt-1 block w-full border rounded px-3 py-2" />
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className="block text-sm text-gray-600">Address</label>
                    <input value={form.address} onChange={onChange('address')} className="mt-1 block w-full border rounded px-3 py-2" placeholder="Enter address or region" />
                  </div>

                  <div className="mt-4 flex items-center gap-3">
                    <button type="submit" disabled={saving} className="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50">{saving ? 'Saving...' : 'Save changes'}</button>
                    <button type="button" onClick={() => navigate('/change-password')} className="px-4 py-2 border rounded">Change password</button>
                  </div>
                  {error && <div className="text-sm text-red-600 mt-3">{error}</div>}
                  {success && <div className="text-sm text-green-600 mt-3">{success}</div>}
                </form>
              </div>

              {/* Your Activities */}
              <div className="bg-white border rounded p-6">
                <h4 className="text-lg font-semibold mb-3">Your Activities</h4>
                <div className="space-y-4">
                  {sampleYourActivities.map((a) => (
                    <div key={a.id} className="text-sm text-gray-700">
                      <div className="mb-1">{a.text}</div>
                      <div className="text-xs text-gray-400">{a.date}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right column: Recent Activities */}
            <div>
              <div className="bg-white border rounded p-4 h-[560px] overflow-auto">
                <h4 className="text-lg font-semibold mb-3">Recent Activities</h4>
                <div className="space-y-4">
                  {sampleRecent.map((r) => (
                    <div key={r.id} className="text-sm">
                      <div className="text-gray-800">{r.title}</div>
                      <div className="text-xs text-gray-400">{r.time}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
