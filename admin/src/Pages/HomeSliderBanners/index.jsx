import React, { useState, useEffect } from "react";
import { FiSearch, FiEdit, FiTrash2, FiPlus, FiChevronUp, FiChevronDown, FiEye, FiEyeOff } from "react-icons/fi";
import ImagePreview from "../../Components/ImagePreview";
import Toasts from "../../Components/Toasts";
import { getBanners, createBanner, updateBanner, deleteBanner as apiDeleteBanner } from '../../utils/api';


export default function ManageHomeSliderBanners() {
  const [banners, setBanners] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState(null);
  const [formData, setFormData] = useState({
    image: "",
    title: "",
    subtitle: "",
    ctaText: "",
    ctaTo: "",
    status: "active",
    order: 1,
  });
  const [formErrors, setFormErrors] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const [selectedBanners, setSelectedBanners] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // load banners from server on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await getBanners();
        if (!mounted) return;
        if (res && res.banners) {
          setBanners(res.banners.map(b => ({ ...b, id: b._id })));
        } else {
          setBanners([]);
        }
        setIsLoading(false);
      } catch (e) {
        console.error('Failed to load banners', e);
        setIsLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const pushToast = (message, type = 'info', timeout = 6000) => {
    const id = Date.now() + Math.floor(Math.random() * 10000);
    setToasts(prev => [{ id, message, type }, ...prev]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, timeout);
  };

  const openModal = (banner = null) => {
    setEditingBanner(banner);
    setFormData(banner ? { ...banner } : {
      image: "",
      title: "",
      subtitle: "",
      ctaText: "",
      ctaTo: "",
      status: "active",
      order: Math.max(...banners.map(b => b.order), 0) + 1,
    });
    setFormErrors({});
    setImageFile(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingBanner(null);
    setFormErrors({});
    setImageFile(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateForm(formData);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      setIsSaving(true);
      if (editingBanner) {
        // update
        let payload;
        if (imageFile) {
          const form = new FormData();
          form.append('image', imageFile);
          form.append('title', formData.title);
          form.append('subtitle', formData.subtitle || '');
          form.append('ctaText', formData.ctaText || '');
          form.append('ctaTo', formData.ctaTo || '');
          form.append('order', String(formData.order || 0));
          form.append('status', formData.status || 'active');
          payload = form;
        } else {
          payload = { ...formData };
        }
        const res = await updateBanner(editingBanner.id, payload);
        if (res && res.banner) {
          setBanners(prev => prev.map(b => b.id === editingBanner.id ? { ...res.banner, id: res.banner._id } : b));
          pushToast(`Banner "${res.banner.title}" updated successfully.`, 'success');
        }
      } else {
        let payload;
        if (imageFile) {
          const form = new FormData();
          form.append('image', imageFile);
          form.append('title', formData.title);
          form.append('subtitle', formData.subtitle || '');
          form.append('ctaText', formData.ctaText || '');
          form.append('ctaTo', formData.ctaTo || '');
          form.append('order', String(formData.order || 0));
          form.append('status', formData.status || 'active');
          payload = form;
        } else {
          payload = { ...formData };
        }
        const res = await createBanner(payload);
        if (res && res.banner) {
          setBanners(prev => [...prev, { ...res.banner, id: res.banner._id }]);
          pushToast(`Banner "${res.banner.title}" added successfully.`, 'success');
        }
      }
      closeModal();
      setImageFile(null);
    } catch (err) {
      console.error('Failed to save banner', err);
      pushToast(err?.message || 'Save failed', 'error');
    }
    finally {
      setIsSaving(false);
    }
  };

  const validateForm = (data) => {
    const errors = {};
    if (!data.title || data.title.trim().length < 2) errors.title = "Title must be at least 2 characters.";
    // require either an uploaded image (data URL) or a remote image URL
    if (!data.image || data.image.toString().trim().length === 0) errors.image = "Please provide an image URL or upload an image.";
    if (!data.ctaText) errors.ctaText = "CTA text is required.";
    if (!data.ctaTo) errors.ctaTo = "CTA link is required.";
    return errors;
  };

  // handle image file uploads: keep preview and file for upload to server
  const handleImageFileChange = (file) => {
    if (!file) return;
    const maxSize = 4 * 1024 * 1024; // 4MB
    if (!file.type.startsWith('image/')) {
      pushToast('Only image files are allowed.', 'error');
      return;
    }
    if (file.size > maxSize) {
      pushToast('Image is too large (max 4MB).', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFormData(prev => ({ ...prev, image: reader.result }));
    };
    reader.readAsDataURL(file);
    setImageFile(file);
  };

  const handleImageFileInput = (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) handleImageFileChange(f);
  };

  const handleRemoveImage = () => {
    setFormData(prev => ({ ...prev, image: '' }));
    setImageFile(null);
  };

  const duplicateBanner = (id) => {
    const b = banners.find(x => x.id === id);
    if (!b) return;
    // create new banner on server as copy
    (async () => {
      try {
        const payload = { ...b, title: b.title + ' (Copy)', order: Math.max(...banners.map(x => x.order), 0) + 1 };
        delete payload.id; delete payload._id;
        const res = await createBanner(payload);
        if (res && res.banner) {
          setBanners(prev => [...prev, { ...res.banner, id: res.banner._id }]);
          pushToast('Banner duplicated.', 'success');
        }
      } catch (e) { console.error('duplicateBanner failed', e); pushToast('Duplicate failed', 'error'); }
    })();
  };

  const deleteBanner = async (id) => {
    if (!window.confirm("Are you sure you want to delete this banner?")) return;
    try {
      await apiDeleteBanner(id);
      setBanners(prev => prev.filter(b => b.id !== id));
      pushToast("Banner deleted successfully.", 'success');
    } catch (e) {
      console.error('deleteBanner failed', e);
      pushToast('Delete failed', 'error');
    }
  };

  const toggleStatus = (id) => {
    (async () => {
      try {
        const b = banners.find(x => x.id === id);
        if (!b) return;
        const updated = { ...b, status: b.status === 'active' ? 'inactive' : 'active' };
        const res = await updateBanner(id, updated);
        if (res && res.banner) {
          setBanners(prev => prev.map(x => x.id === id ? { ...res.banner, id: res.banner._id } : x));
          pushToast('Status updated', 'success');
        }
      } catch (e) { console.error(e); pushToast('Status update failed', 'error'); }
    })();
  };


  const moveOrder = (id, direction) => {
    setBanners(prev => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const index = sorted.findIndex(b => b.id === id);
      if (direction === 'up' && index > 0) {
        [sorted[index - 1].order, sorted[index].order] = [sorted[index].order, sorted[index - 1].order];
      } else if (direction === 'down' && index < sorted.length - 1) {
        [sorted[index].order, sorted[index + 1].order] = [sorted[index + 1].order, sorted[index].order];
      }
      return sorted;
    });
  };

  const bulkDelete = () => {
    if (selectedBanners.length === 0) return;
    if (window.confirm(`Delete ${selectedBanners.length} selected banners?`)) {
      setBanners(prev => prev.filter(b => !selectedBanners.includes(b.id)));
      setSelectedBanners([]);
      pushToast(`${selectedBanners.length} banners deleted.`, 'success');
    }
  };

  const bulkToggleStatus = (newStatus) => {
    setBanners(prev => prev.map(b => selectedBanners.includes(b.id) ? { ...b, status: newStatus } : b));
    setSelectedBanners([]);
    pushToast(`${selectedBanners.length} banners set to ${newStatus}.`, 'success');
  };

  const getFilteredBanners = () => {
    let filtered = banners.sort((a, b) => a.order - b.order);
    if (searchTerm) {
      filtered = filtered.filter(b => b.title.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    if (statusFilter) {
      filtered = filtered.filter(b => b.status === statusFilter);
    }
    return filtered;
  };

  const filteredBanners = getFilteredBanners();

  const toggleSelectBanner = (id) => {
    setSelectedBanners(prev => prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]);
  };

  const selectAll = () => {
    setSelectedBanners(filteredBanners.map(b => b.id));
  };

  const deselectAll = () => {
    setSelectedBanners([]);
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 min-h-screen">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-10 gap-6">
        <div className="animate-fade-in">
          <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent mb-2">Home Slider Banners</h1>
          <p className="text-slate-600 dark:text-slate-400 text-lg">Manage banners for the home page slider</p>
        </div>

        <div className="flex items-center gap-4">
          <button type="button" onClick={() => openModal()} className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
            <FiPlus /> Add Banner
          </button>

          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search banners..."
            className="px-3 py-2 rounded border"
          />

          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded border">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-4">
        {filteredBanners.length === 0 ? (
          <p className="text-slate-500">No banners found.</p>
        ) : (
          filteredBanners.map((b) => (
            <div key={b.id} className="p-4 bg-white dark:bg-slate-800 rounded shadow flex items-center justify-between">
              <div className="flex items-center gap-4">
                <img src={b.image} alt={b.title} className="w-28 h-16 object-cover rounded" />
                <div>
                  <div className="font-semibold">{b.title}</div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">{b.subtitle}</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button title="Edit" onClick={() => openModal(b)} className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700"><FiEdit /></button>
                <button title="Duplicate" onClick={() => duplicateBanner(b.id)} className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700">+</button>
                <button title="Delete" onClick={() => deleteBanner(b.id)} className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700"><FiTrash2 /></button>
                <button title="Toggle status" onClick={() => toggleStatus(b.id)} className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700">{b.status === 'active' ? <FiEye /> : <FiEyeOff />}</button>
                <button title="Move up" onClick={() => moveOrder(b.id, 'up')} className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700"><FiChevronUp /></button>
                <button title="Move down" onClick={() => moveOrder(b.id, 'down')} className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700"><FiChevronDown /></button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Simple modal for add/edit */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded shadow p-6 w-full max-w-lg">
            <h2 className="text-xl font-bold mb-4">{editingBanner ? 'Edit' : 'Add'} Banner</h2>

            <div className="grid grid-cols-1 gap-3">
              <label className="text-sm">Title
                <input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded" />
                {formErrors.title && <div className="text-red-600 text-sm">{formErrors.title}</div>}
              </label>

              <label className="text-sm">Image URL or Upload
                <input
                  value={formData.image}
                  onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                  placeholder="https://... or leave blank and upload"
                  className="w-full mt-1 px-3 py-2 border rounded"
                />
                {formErrors.image && <div className="text-red-600 text-sm">{formErrors.image}</div>}
                <div className="mt-2 flex items-center gap-2">
                  <input type="file" accept="image/*" onChange={handleImageFileInput} className="text-sm" />
                  {formData.image && <button type="button" onClick={handleRemoveImage} className="text-sm text-red-600">Remove</button>}
                </div>
                {formData.image && (
                  <div className="mt-2">
                    <div className="text-xs text-slate-500 mb-1">Preview</div>
                    <div className="w-full h-36 bg-slate-100 dark:bg-slate-800 rounded overflow-hidden flex items-center justify-center">
                      <img src={formData.image} alt="preview" className="max-h-36 object-contain" />
                    </div>
                  </div>
                )}
              </label>

              <label className="text-sm">Subtitle
                <input value={formData.subtitle} onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded" />
              </label>

              <label className="text-sm">CTA Text
                <input value={formData.ctaText} onChange={(e) => setFormData({ ...formData, ctaText: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded" />
                {formErrors.ctaText && <div className="text-red-600 text-sm">{formErrors.ctaText}</div>}
              </label>

              <label className="text-sm">CTA Link
                <input value={formData.ctaTo} onChange={(e) => setFormData({ ...formData, ctaTo: e.target.value })} className="w-full mt-1 px-3 py-2 border rounded" />
                {formErrors.ctaTo && <div className="text-red-600 text-sm">{formErrors.ctaTo}</div>}
              </label>

              <label className="text-sm">Order
                <input type="number" value={formData.order} onChange={(e) => setFormData({ ...formData, order: Number(e.target.value) })} className="w-24 mt-1 px-3 py-2 border rounded" />
              </label>

              <div className="flex items-center justify-end gap-2 mt-2">
                <button type="button" onClick={closeModal} className="px-4 py-2 rounded border" disabled={isSaving}>Cancel</button>
                <button
                  type="submit"
                  disabled={isSaving}
                  aria-busy={isSaving}
                  className={`px-4 py-2 rounded bg-blue-600 text-white ${isSaving ? 'opacity-60 cursor-not-allowed' : 'hover:bg-blue-700'}`}
                >
                  {isSaving ? (
                    <span className="inline-flex items-center">
                      <svg className="animate-spin h-4 w-4 mr-2 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                      </svg>
                      Saving...
                    </span>
                  ) : (
                    'Save'
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <Toasts toasts={toasts} onClose={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
    </div>
  );
}
