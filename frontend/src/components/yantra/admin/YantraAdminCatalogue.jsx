import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import api from '../../../api/client';
import LoadingSpinner from '../../common/LoadingSpinner';
import ErrorMessage from '../../common/ErrorMessage';
import { getPricingUnitMeta } from '../yantraUtils';
import { YantraIcon, YantraMachineMedia } from '../YantraMedia';

const ALL_PRICING_UNITS = ['HOUR', 'DAY', 'ACRE'];

export default function YantraAdminCatalogue({ isHindi }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [subTab, setSubTab] = useState('categories'); // 'categories' | 'items'
  const [catFilter, setCatFilter] = useState('ALL');

  // Category Edit Modal
  const [editingCategory, setEditingCategory] = useState(null);
  const [catForm, setCatForm] = useState({
    nameEn: '',
    nameHi: '',
    descriptionEn: '',
    descriptionHi: '',
    displayOrder: 1,
    isActive: true,
  });
  const [catSaving, setCatSaving] = useState(false);
  const [catError, setCatError] = useState('');

  // Catalogue Item Create / Edit Modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState({
    code: '',
    category: 'TRACTOR_VEHICLE',
    nameEn: '',
    nameHi: '',
    descriptionEn: '',
    descriptionHi: '',
    supportedUnits: ['HOUR', 'DAY'],
    defaultHoursPerAcre: 2,
    isActive: true,
  });
  const [itemSaving, setItemSaving] = useState(false);
  const [itemError, setItemError] = useState('');

  const loadCatalogue = useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await api.getAdminYantraCatalogue();
    if (!res.ok) {
      setError(res.error || (isHindi ? 'कैटलॉग लोड नहीं हो सका।' : 'Unable to load master catalogue.'));
      setLoading(false);
      return;
    }
    setData(res.data);
    setLoading(false);
  }, [isHindi]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadCatalogue();
    }, 0);
    return () => clearTimeout(t);
  }, [loadCatalogue]);

  const categories = Array.isArray(data?.categories) ? data.categories : [];
  const items = Array.isArray(data?.items) ? data.items : [];
  const filteredItems = catFilter === 'ALL' ? items : items.filter((i) => i.category === catFilter);

  function openCategoryModal(cat) {
    setEditingCategory(cat);
    setCatForm({
      nameEn: cat.nameEn || '',
      nameHi: cat.nameHi || '',
      descriptionEn: cat.descriptionEn || '',
      descriptionHi: cat.descriptionHi || '',
      displayOrder: Number(cat.displayOrder || 1),
      isActive: Boolean(cat.isActive),
    });
    setCatError('');
  }

  async function saveCategory(e) {
    e.preventDefault();
    if (!editingCategory) return;
    setCatSaving(true);
    setCatError('');

    // Notice `code` is NEVER sent — backend keeps category code immutable
    const res = await api.updateAdminYantraCategory(editingCategory._id, {
      nameEn: catForm.nameEn.trim(),
      nameHi: catForm.nameHi.trim(),
      descriptionEn: catForm.descriptionEn.trim(),
      descriptionHi: catForm.descriptionHi.trim(),
      displayOrder: Number(catForm.displayOrder || 1),
      isActive: Boolean(catForm.isActive),
    });
    setCatSaving(false);

    if (!res.ok) {
      setCatError(res.error || (isHindi ? 'श्रेणी सहेजी नहीं जा सकी।' : 'Unable to update category.'));
      return;
    }
    setEditingCategory(null);
    await loadCatalogue();
  }

  async function quickToggleCategory(cat) {
    const res = await api.updateAdminYantraCategory(cat._id, { isActive: !cat.isActive });
    if (res.ok) {
      await loadCatalogue();
    } else {
      setError(res.error || (isHindi ? 'स्थिति बदलाव विफल।' : 'Toggle failed.'));
    }
  }

  function openCreateItem() {
    setEditingItem(null);
    setItemForm({
      code: '',
      category: categories[0]?.code || 'TRACTOR_VEHICLE',
      nameEn: '',
      nameHi: '',
      descriptionEn: '',
      descriptionHi: '',
      supportedUnits: ['HOUR', 'DAY'],
      defaultHoursPerAcre: 2,
      isActive: true,
    });
    setItemError('');
    setItemModalOpen(true);
  }

  function openEditItem(item) {
    setEditingItem(item);
    setItemForm({
      code: item.code || '',
      category: item.category || 'TRACTOR_VEHICLE',
      nameEn: item.nameEn || '',
      nameHi: item.nameHi || '',
      descriptionEn: item.descriptionEn || '',
      descriptionHi: item.descriptionHi || '',
      supportedUnits: Array.isArray(item.supportedUnits) && item.supportedUnits.length > 0 ? item.supportedUnits : ['HOUR'],
      defaultHoursPerAcre: Number(item.defaultHoursPerAcre || 2),
      isActive: Boolean(item.isActive),
    });
    setItemError('');
    setItemModalOpen(true);
  }

  function toggleSupportedUnit(unit) {
    setItemForm((prev) => {
      const exists = prev.supportedUnits.includes(unit);
      if (exists && prev.supportedUnits.length === 1) return prev;
      return {
        ...prev,
        supportedUnits: exists
          ? prev.supportedUnits.filter((u) => u !== unit)
          : [...prev.supportedUnits, unit],
      };
    });
  }

  async function saveCatalogueItem(e) {
    e.preventDefault();
    setItemSaving(true);
    setItemError('');

    const payload = {
      ...(editingItem ? {} : { code: itemForm.code.trim().toUpperCase() }),
      category: itemForm.category,
      nameEn: itemForm.nameEn.trim(),
      nameHi: itemForm.nameHi.trim(),
      descriptionEn: itemForm.descriptionEn.trim(),
      descriptionHi: itemForm.descriptionHi.trim(),
      supportedUnits: itemForm.supportedUnits,
      defaultHoursPerAcre: Number(itemForm.defaultHoursPerAcre || 2),
      isActive: Boolean(itemForm.isActive),
    };

    const res = editingItem
      ? await api.updateAdminYantraCatalogueItem(editingItem._id, payload)
      : await api.createAdminYantraCatalogueItem(payload);

    setItemSaving(false);
    if (!res.ok) {
      setItemError(res.error || (isHindi ? 'कैटलॉग यंत्र सहेजा नहीं जा सका।' : 'Failed to save catalogue item.'));
      return;
    }

    setItemModalOpen(false);
    await loadCatalogue();
  }

  async function quickToggleItem(item) {
    const res = await api.updateAdminYantraCatalogueItem(item._id, { isActive: !item.isActive });
    if (res.ok) {
      await loadCatalogue();
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-[#f8fbf6] dark:bg-[#17251D] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-extrabold text-[#075B35] dark:text-[#8BCF63]">
            <i className="ri-book-open-line mr-1"></i>
            {isHindi
              ? `संदर्भ मास्टर कैटलॉग: ${categories.length} श्रेणियां • ${items.length} यंत्र टेम्पलेट`
              : `Reference Master Catalogue: ${categories.length} Categories • ${items.length} Templates`}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-[#B6C5B8]">
            {isHindi
              ? 'यह केवल संदर्भ टेम्पलेट है — यह वास्तविक किराया इन्वेंट्री नहीं बनाता। श्रेणी कोड अपरिवर्तनीय हैं और हटाना अक्षम है।'
              : 'Reference templates only — NOT live rental inventory. Category codes are immutable and deletion is disabled.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('categories')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
              subTab === 'categories'
                ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16]'
                : 'bg-white dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] text-slate-700 dark:text-[#B6C5B8]'
            }`}
          >
            {isHindi ? `श्रेणियां (${categories.length})` : `Categories (${categories.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('items')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
              subTab === 'items'
                ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16]'
                : 'bg-white dark:bg-[#101B16] border border-[#cde7bd] dark:border-[#34483A] text-slate-700 dark:text-[#B6C5B8]'
            }`}
          >
            {isHindi ? `यंत्र टेम्पलेट (${items.length})` : `Catalogue Templates (${items.length})`}
          </button>
          {subTab === 'items' && (
            <button
              type="button"
              onClick={openCreateItem}
              className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-extrabold hover:bg-amber-700"
            >
              <i className="ri-add-line mr-1"></i>
              {isHindi ? 'नया यंत्र टेम्पलेट' : 'New Template'}
            </button>
          )}
        </div>
      </div>

      {error && <ErrorMessage error={error} />}

      {loading ? (
        <LoadingSpinner message={isHindi ? 'कैटलॉग लोड हो रहा है...' : 'Loading catalogue...'} />
      ) : subTab === 'categories' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {categories.map((cat) => (
            <div
              key={cat._id}
              className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 flex flex-col justify-between gap-3 shadow-2xs"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-[#B6C5B8]">
                    #{cat.displayOrder} • {cat.code}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      cat.isActive
                        ? 'bg-[#edf8e4] text-[#075B35] border-[#cde7bd] dark:bg-[#1E3025] dark:text-[#8BCF63] dark:border-[#34483A]'
                        : 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {cat.isActive ? (isHindi ? 'सक्रिय' : 'Active') : isHindi ? 'निष्क्रिय' : 'Inactive'}
                  </span>
                </div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-[#F3F7F1] flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#edf8e4] dark:bg-[#1E3025] text-[#075B35] dark:text-[#8BCF63] inline-flex items-center justify-center shrink-0">
                    <YantraIcon category={cat.code} iconKey={cat.iconKey} className="w-4 h-4" />
                  </span>
                  <span>
                    {isHindi ? cat.nameHi : cat.nameEn}{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-[#B6C5B8]">
                      ({isHindi ? cat.nameEn : cat.nameHi})
                    </span>
                  </span>
                </h4>
                <p className="text-xs text-slate-600 dark:text-[#B6C5B8]">
                  {isHindi ? cat.descriptionHi : cat.descriptionEn}
                </p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[#34483A]">
                <button
                  type="button"
                  onClick={() => openCategoryModal(cat)}
                  className="px-3 py-1.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold text-[#075B35] dark:text-[#8BCF63]"
                >
                  <i className="ri-edit-line mr-1"></i>
                  {isHindi ? 'संपादित करें' : 'Edit Metadata'}
                </button>
                <button
                  type="button"
                  onClick={() => quickToggleCategory(cat)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#101B16] text-xs font-bold text-slate-800 dark:text-[#F3F7F1]"
                >
                  {cat.isActive ? (isHindi ? 'निष्क्रिय करें' : 'Deactivate') : isHindi ? 'सक्रिय करें' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCatFilter('ALL')}
              className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                catFilter === 'ALL'
                  ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35]'
                  : 'bg-white dark:bg-[#17251D] text-slate-700 dark:text-[#B6C5B8] border-[#cde7bd] dark:border-[#34483A]'
              }`}
            >
              {isHindi ? 'सभी श्रेणियां' : 'All Categories'}
            </button>
            {categories.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => setCatFilter(c.code)}
                className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                  catFilter === c.code
                    ? 'bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] border-[#075B35]'
                    : 'bg-white dark:bg-[#17251D] text-slate-700 dark:text-[#B6C5B8] border-[#cde7bd] dark:border-[#34483A]'
                }`}
              >
                {isHindi ? c.nameHi : c.nameEn}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredItems.map((item) => (
              <div
                key={item._id}
                className="rounded-2xl border border-[#d9ead3] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-4 flex flex-col justify-between gap-2.5 shadow-2xs"
              >
                <div className="flex items-start gap-3">
                  {/* Admin catalogue mein bhi har machine ka thumbnail aur category icon dikhayein */}
                  <YantraMachineMedia
                    code={item.code}
                    category={item.category}
                    nameEn={item.nameEn}
                    nameHi={item.nameHi}
                    representativeImageUrl={item.representativeImageUrl}
                    iconKey={item.iconKey}
                    isHindi={isHindi}
                    aspectClass="w-24 h-20 shrink-0 rounded-xl border border-[#d9ead3] dark:border-[#34483A]"
                    showCategoryBadge={false}
                  />
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-[#B6C5B8] inline-flex items-center gap-1 truncate">
                        <YantraIcon category={item.category} iconKey={item.iconKey} className="w-3.5 h-3.5 text-[#075B35] dark:text-[#8BCF63] shrink-0" />
                        {item.code} • {item.category}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                          item.isActive
                            ? 'bg-[#edf8e4] text-[#075B35] border-[#cde7bd] dark:bg-[#1E3025] dark:text-[#8BCF63] dark:border-[#34483A]'
                            : 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {item.isActive ? (isHindi ? 'सक्रिय' : 'Active') : isHindi ? 'निष्क्रिय' : 'Inactive'}
                      </span>
                    </div>
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-[#F3F7F1]">
                      {isHindi ? item.nameHi : item.nameEn}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-[#B6C5B8] line-clamp-2">
                      {isHindi ? item.descriptionHi : item.descriptionEn}
                    </p>
                    <p className="text-[11px] font-semibold text-[#075B35] dark:text-[#8BCF63]">
                      {isHindi ? 'मान्य इकाइयाँ:' : 'Units:'}{' '}
                      {(item.supportedUnits || []).map((u) => getPricingUnitMeta(u, isHindi).unitLabel).join(', ')} •{' '}
                      {isHindi ? 'औसत घंटे/एकड़:' : 'Default hrs/acre:'} {item.defaultHoursPerAcre}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[#34483A]">
                  <button
                    type="button"
                    onClick={() => openEditItem(item)}
                    className="px-3 py-1.5 rounded-xl border border-[#cde7bd] dark:border-[#34483A] text-xs font-bold text-[#075B35] dark:text-[#8BCF63]"
                  >
                    <i className="ri-edit-line mr-1"></i>
                    {isHindi ? 'संपादित करें' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => quickToggleItem(item)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#101B16] text-xs font-bold text-slate-800 dark:text-[#F3F7F1]"
                  >
                    {item.isActive ? (isHindi ? 'निष्क्रिय करें' : 'Deactivate') : isHindi ? 'सक्रिय करें' : 'Activate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Category Modal (Code Immutable) */}
      {editingCategory &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4">
            <form
              onSubmit={saveCategory}
              className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 sm:p-6 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#34483A] pb-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                    {isHindi ? 'श्रेणी मेटाडेटा संपादित करें' : 'Edit Category Metadata'}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-[#B6C5B8]">
                    {isHindi ? 'अपरिवर्तनीय कोड:' : 'Immutable Code:'} {editingCategory.code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="w-8 h-8 rounded-xl border border-slate-200 dark:border-[#34483A] flex items-center justify-center"
                >
                  <i className="ri-close-line"></i>
                </button>
              </div>
              {catError && <ErrorMessage error={catError} />}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">Name (English)</label>
                  <input
                    required
                    value={catForm.nameEn}
                    onChange={(e) => setCatForm((p) => ({ ...p, nameEn: e.target.value }))}
                    className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">नाम (हिंदी)</label>
                  <input
                    required
                    value={catForm.nameHi}
                    onChange={(e) => setCatForm((p) => ({ ...p, nameHi: e.target.value }))}
                    className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
              </div>
              <div className="text-xs">
                <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">Description (English)</label>
                <textarea
                  required
                  rows={2}
                  value={catForm.descriptionEn}
                  onChange={(e) => setCatForm((p) => ({ ...p, descriptionEn: e.target.value }))}
                  className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>
              <div className="text-xs">
                <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">विवरण (हिंदी)</label>
                <textarea
                  required
                  rows={2}
                  value={catForm.descriptionHi}
                  onChange={(e) => setCatForm((p) => ({ ...p, descriptionHi: e.target.value }))}
                  className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs items-center">
                <div>
                  <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">
                    {isHindi ? 'प्रदर्शन क्रम' : 'Display Order'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={catForm.displayOrder}
                    onChange={(e) => setCatForm((p) => ({ ...p, displayOrder: e.target.value }))}
                    className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-[#F3F7F1] mt-4">
                  <input
                    type="checkbox"
                    checked={catForm.isActive}
                    onChange={(e) => setCatForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  {isHindi ? 'सक्रिय रखें' : 'Category Active'}
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-[#34483A] text-xs font-bold"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={catSaving}
                  className="px-4 py-2 rounded-xl bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] text-xs font-extrabold disabled:opacity-60"
                >
                  {catSaving ? (isHindi ? 'सहेजें...' : 'Saving...') : isHindi ? 'सहेजें' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Catalogue Item Modal */}
      {itemModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4">
            <form
              onSubmit={saveCatalogueItem}
              className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#17251D] p-5 sm:p-6 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#34483A] pb-3">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-[#F3F7F1]">
                  {editingItem
                    ? isHindi
                      ? 'यंत्र टेम्पलेट संपादित करें'
                      : 'Edit Catalogue Template'
                    : isHindi
                    ? 'नया यंत्र टेम्पलेट जोड़ें'
                    : 'Add Catalogue Template'}
                </h3>
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="w-8 h-8 rounded-xl border border-slate-200 dark:border-[#34483A] flex items-center justify-center"
                >
                  <i className="ri-close-line"></i>
                </button>
              </div>
              {itemError && <ErrorMessage error={itemError} />}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">Template Code</label>
                  <input
                    required
                    disabled={Boolean(editingItem)}
                    value={itemForm.code}
                    onChange={(e) => setItemForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    placeholder="e.g. HAPPY_SEEDER"
                    className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 font-mono disabled:opacity-60 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">
                    {isHindi ? 'श्रेणी' : 'Category'}
                  </label>
                  <select
                    value={itemForm.category}
                    onChange={(e) => setItemForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  >
                    {categories.map((c) => (
                      <option key={c.code} value={c.code}>
                        {isHindi ? c.nameHi : c.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">Name (English)</label>
                  <input
                    required
                    value={itemForm.nameEn}
                    onChange={(e) => setItemForm((p) => ({ ...p, nameEn: e.target.value }))}
                    className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">नाम (हिंदी)</label>
                  <input
                    required
                    value={itemForm.nameHi}
                    onChange={(e) => setItemForm((p) => ({ ...p, nameHi: e.target.value }))}
                    className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">Description (English)</label>
                <textarea
                  required
                  rows={2}
                  value={itemForm.descriptionEn}
                  onChange={(e) => setItemForm((p) => ({ ...p, descriptionEn: e.target.value }))}
                  className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>
              <div className="text-xs">
                <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">विवरण (हिंदी)</label>
                <textarea
                  required
                  rows={2}
                  value={itemForm.descriptionHi}
                  onChange={(e) => setItemForm((p) => ({ ...p, descriptionHi: e.target.value }))}
                  className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                />
              </div>

              <div className="text-xs space-y-1.5">
                <label className="block font-bold text-slate-600 dark:text-[#B6C5B8]">
                  {isHindi ? 'समर्थित किराया इकाइयाँ' : 'Supported Rental Units'}
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALL_PRICING_UNITS.map((u) => (
                    <label
                      key={u}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-slate-50 dark:bg-[#101B16] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={itemForm.supportedUnits.includes(u)}
                        onChange={() => toggleSupportedUnit(u)}
                      />
                      {getPricingUnitMeta(u, isHindi).unitLabel}
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs items-center">
                <div>
                  <label className="block font-bold mb-1 text-slate-600 dark:text-[#B6C5B8]">
                    {isHindi ? 'मानक घंटे / एकड़' : 'Default Hours / Acre'}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="12"
                    value={itemForm.defaultHoursPerAcre}
                    onChange={(e) => setItemForm((p) => ({ ...p, defaultHoursPerAcre: e.target.value }))}
                    className="w-full rounded-xl border border-[#cde7bd] dark:border-[#34483A] bg-white dark:bg-[#101B16] px-3 py-2 text-slate-900 dark:text-[#F3F7F1]"
                  />
                </div>
                <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-[#F3F7F1] mt-4">
                  <input
                    type="checkbox"
                    checked={itemForm.isActive}
                    onChange={(e) => setItemForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  {isHindi ? 'सक्रिय रखें' : 'Template Active'}
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-[#34483A] text-xs font-bold"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={itemSaving}
                  className="px-4 py-2 rounded-xl bg-[#075B35] dark:bg-[#65B832] text-white dark:text-[#101B16] text-xs font-extrabold disabled:opacity-60"
                >
                  {itemSaving ? (isHindi ? 'सहेजें...' : 'Saving...') : isHindi ? 'सहेजें' : 'Save Template'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
