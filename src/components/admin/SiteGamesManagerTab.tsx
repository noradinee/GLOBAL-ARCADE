import React, { useMemo, useState } from 'react';
import {
  Gamepad2,
  Search,
  Star,
  Flame,
  Edit3,
  Power,
  PowerOff,
  ExternalLink,
  X,
  Save,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { adminService } from '../../services/adminService';

interface SiteGamesManagerTabProps {
  games: any[];
  onRefresh: () => void;
}

const PAGE_SIZE = 25;

export const SiteGamesManagerTab: React.FC<SiteGamesManagerTabProps> = ({
  games,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterSeo, setFilterSeo] = useState('all');
  const [page, setPage] = useState(1);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [editingGame, setEditingGame] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    title: '',
    seoTitle: '',
    seoDescription: '',
    category: '',
    tags: '',
    featured: false,
    trending: false,
    status: 'active' as 'active' | 'disabled' | 'unlisted' | 'published',
  });
  const [saveError, setSaveError] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    games.forEach((g) => {
      if (g.category) set.add(String(g.category).toLowerCase());
    });
    return Array.from(set).sort();
  }, [games]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return games.filter((g) => {
      const matchesQ =
        !q ||
        String(g.title || '').toLowerCase().includes(q) ||
        String(g.slug || '').toLowerCase().includes(q) ||
        String(g.seoTitle || '').toLowerCase().includes(q);
      const matchesCat =
        filterCategory === 'all' || String(g.category || '').toLowerCase() === filterCategory;
      const st = g.status || 'active';
      const matchesStatus = filterStatus === 'all' || st === filterStatus;
      const hasCustomSeo = Boolean(g.seoTitle && g.seoDescription);
      const matchesSeo =
        filterSeo === 'all' ||
        (filterSeo === 'has_seo' && hasCustomSeo) ||
        (filterSeo === 'missing_seo' && !hasCustomSeo) ||
        (filterSeo === 'featured' && Boolean(g.featured)) ||
        (filterSeo === 'trending' && Boolean(g.trending));
      return matchesQ && matchesCat && matchesStatus && matchesSeo;
    });
  }, [games, search, filterCategory, filterStatus, filterSeo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const openEditor = (g: any) => {
    setSaveError(null);
    setEditingGame(g);
    setEditForm({
      title: g.title || '',
      seoTitle: g.seoTitle || '',
      seoDescription: g.seoDescription || '',
      category: g.category || 'arcade',
      tags: Array.isArray(g.tags) ? g.tags.join(', ') : '',
      featured: Boolean(g.featured),
      trending: Boolean(g.trending),
      status: g.status || 'active',
    });
  };

  const handleQuickUpdate = async (slug: string, payload: Record<string, any>) => {
    setBusySlug(slug);
    try {
      await adminService.updateGameMetadata(slug, payload);
      onRefresh();
    } catch (err: any) {
      alert(`Update failed: ${err.message}`);
    } finally {
      setBusySlug(null);
    }
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGame) return;
    setBusySlug(editingGame.slug);
    setSaveError(null);
    try {
      await adminService.updateGameMetadata(editingGame.slug, {
        title: editForm.title,
        seoTitle: editForm.seoTitle,
        seoDescription: editForm.seoDescription,
        category: editForm.category,
        tags: editForm.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        featured: editForm.featured,
        trending: editForm.trending,
        status: editForm.status,
      });
      setEditingGame(null);
      onRefresh();
    } catch (err: any) {
      setSaveError(err.message || 'Failed to save changes');
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <div className="bg-dark-900 border border-dark-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-primary-400" />
              <span>إدارة كتالوج الألعاب ومحرر الـ SEO ({games.length.toLocaleString()})</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              بحث وتصفية عبر كل الألعاب الحية، تعديل العناوين والوصف المخصص للـ SEO، وتمييز الألعاب Featured / Trending.
            </p>
          </div>
          <div className="text-xs text-slate-400">
            النتائج: <span className="font-bold text-white">{filtered.length.toLocaleString()}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="ابحث بالاسم أو الـ slug..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full bg-dark-950 border border-dark-750 text-xs text-slate-200 rounded-xl pl-9 pr-3 py-2 focus:outline-none focus:border-primary-500"
            />
          </div>

          <select
            value={filterCategory}
            onChange={(e) => {
              setFilterCategory(e.target.value);
              setPage(1);
            }}
            className="bg-dark-950 border border-dark-750 text-xs text-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-primary-500"
          >
            <option value="all">كل الفئات</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
            className="bg-dark-950 border border-dark-750 text-xs text-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-primary-500"
          >
            <option value="all">كل الحالات</option>
            <option value="active">نشطة (Active)</option>
            <option value="disabled">معطلة (Disabled)</option>
            <option value="unlisted">غير مدرجة (Unlisted)</option>
          </select>

          <select
            value={filterSeo}
            onChange={(e) => {
              setFilterSeo(e.target.value);
              setPage(1);
            }}
            className="bg-dark-950 border border-dark-750 text-xs text-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-primary-500"
          >
            <option value="all">كل خيارات SEO</option>
            <option value="has_seo">تحتوي SEO مخصص ✓</option>
            <option value="missing_seo">بدون SEO مخصص</option>
            <option value="featured">المميزة (Featured)</option>
            <option value="trending">الرائجة (Trending)</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-dark-900 border border-dark-800 rounded-2xl shadow-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-dark-950/80 border-b border-dark-800 text-slate-400 uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4">اللعبة</th>
              <th className="py-3 px-4">الفئة</th>
              <th className="py-3 px-4">حالة SEO</th>
              <th className="py-3 px-4">تمييز</th>
              <th className="py-3 px-4">الحالة</th>
              <th className="py-3 px-4 text-right">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dark-800/70">
            {pageItems.map((g) => {
              const st = g.status || 'active';
              const hasSeo = Boolean(g.seoTitle && g.seoDescription);
              const isBusy = busySlug === g.slug;
              return (
                <tr key={g.slug} className="hover:bg-dark-850/40 transition">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      {g.thumbnail && (
                        <img
                          src={g.thumbnail}
                          alt={g.title}
                          className="w-10 h-10 rounded-lg object-cover bg-dark-950 flex-shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-slate-100 truncate max-w-[220px]">
                          {g.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                          /{g.slug}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-md bg-dark-800 text-slate-300 capitalize">
                      {g.category || '—'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {hasSeo ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        مخصص
                      </span>
                    ) : (
                      <span className="text-slate-500">افتراضي</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <button
                        disabled={isBusy}
                        onClick={() => handleQuickUpdate(g.slug, { featured: !g.featured })}
                        title="Toggle Featured"
                        className={`p-1.5 rounded-lg border transition ${
                          g.featured
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            : 'bg-dark-950 text-slate-500 border-dark-800 hover:text-slate-300'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                      <button
                        disabled={isBusy}
                        onClick={() => handleQuickUpdate(g.slug, { trending: !g.trending })}
                        title="Toggle Trending"
                        className={`p-1.5 rounded-lg border transition ${
                          g.trending
                            ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                            : 'bg-dark-950 text-slate-500 border-dark-800 hover:text-slate-300'
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        st === 'active' || st === 'published'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {st}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => openEditor(g)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary-600/20 hover:bg-primary-600/30 text-primary-300 border border-primary-500/30 font-semibold transition"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        SEO
                      </button>
                      <button
                        disabled={isBusy}
                        onClick={() =>
                          handleQuickUpdate(g.slug, {
                            status: st === 'disabled' ? 'active' : 'disabled',
                          })
                        }
                        title={st === 'disabled' ? 'Enable game' : 'Disable game'}
                        className="p-1.5 rounded-lg bg-dark-950 hover:bg-dark-800 text-slate-300 border border-dark-750 transition"
                      >
                        {st === 'disabled' ? (
                          <Power className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <PowerOff className="w-3.5 h-3.5 text-rose-400" />
                        )}
                      </button>
                      <a
                        href={`/game/${g.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg bg-dark-950 hover:bg-dark-800 text-slate-300 border border-dark-750 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          صفحة {currentPage} من {totalPages}
        </span>
        <div className="flex items-center gap-2">
          <button
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-dark-900 border border-dark-800 text-slate-200 disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            السابق
          </button>
          <button
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-dark-900 border border-dark-800 text-slate-200 disabled:opacity-40"
          >
            التالي
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Edit SEO & Metadata Modal */}
      {editingGame && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditor}
            className="bg-dark-900 border border-dark-750 rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-dark-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">تعديل ميتا الـ SEO والبيانات</h3>
                <p className="text-xs text-slate-400">/game/{editingGame.slug}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingGame(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-dark-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {saveError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
                {saveError}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">اسم اللعبة (Title)</label>
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="w-full bg-dark-950 border border-dark-750 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-primary-500"
                  required
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-slate-300 font-semibold">عنوان السيو (seoTitle)</label>
                  <span className="text-slate-500">{editForm.seoTitle.length}/65</span>
                </div>
                <input
                  type="text"
                  value={editForm.seoTitle}
                  onChange={(e) => setEditForm({ ...editForm, seoTitle: e.target.value })}
                  placeholder="مثال: Game Name — Play Free Online No Download | KYRAXO"
                  className="w-full bg-dark-950 border border-dark-750 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-primary-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-slate-300 font-semibold">وصف السيو (seoDescription)</label>
                  <span className="text-slate-500">{editForm.seoDescription.length}/160</span>
                </div>
                <textarea
                  rows={3}
                  value={editForm.seoDescription}
                  onChange={(e) => setEditForm({ ...editForm, seoDescription: e.target.value })}
                  placeholder="وصف جذاب مطابق لنية الباحث..."
                  className="w-full bg-dark-950 border border-dark-750 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-primary-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">الفئة</label>
                  <select
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full bg-dark-950 border border-dark-750 rounded-xl px-3 py-2 text-slate-100"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">الحالة</label>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        status: e.target.value as 'active' | 'disabled' | 'unlisted' | 'published',
                      })
                    }
                    className="w-full bg-dark-950 border border-dark-750 rounded-xl px-3 py-2 text-slate-100"
                  >
                    <option value="active">active</option>
                    <option value="disabled">disabled</option>
                    <option value="unlisted">unlisted</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">الوسوم (Tags مفصولة بفاصلة)</label>
                <input
                  type="text"
                  value={editForm.tags}
                  onChange={(e) => setEditForm({ ...editForm, tags: e.target.value })}
                  className="w-full bg-dark-950 border border-dark-750 rounded-xl px-3 py-2 text-slate-100"
                />
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.featured}
                    onChange={(e) => setEditForm({ ...editForm, featured: e.target.checked })}
                    className="rounded border-dark-700"
                  />
                  <span className="text-slate-200 font-semibold">Featured (مميزة)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.trending}
                    onChange={(e) => setEditForm({ ...editForm, trending: e.target.checked })}
                    className="rounded border-dark-700"
                  />
                  <span className="text-slate-200 font-semibold">Trending (رائجة)</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-dark-800">
              <button
                type="button"
                onClick={() => setEditingGame(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-dark-800 text-slate-300 hover:bg-dark-750"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busySlug === editingGame.slug}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-primary-600 hover:bg-primary-500 text-white disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                حفظ التعديلات
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
