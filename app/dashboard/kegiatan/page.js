'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
  ImagePlus,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

const EMPTY = {
  judul: '',
  tanggal: '',
  lokasi: '',
  deskripsi: '',
  gambar: '',
};

function mapActivityFromApi(item) {
  return {
    id: item.id,
    judul: item.name || '',
    tanggal: item.date ? String(item.date).slice(0, 10) : '',
    lokasi: item.location || '',
    deskripsi: item.description || '',
    gambar: item.imageUrl || '',
  };
}

function formatTanggal(value) {
  if (!value) return '-';

  return new Date(`${String(value).slice(0, 10)}T00:00:00`)
    .toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
}

function imageUrl(path) {
  if (!path) return '';

  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  return `${API_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

export default function KegiatanPage() {
  const [items, setItems] = useState([]);
  const [role, setRole] = useState(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [imageFile, setImageFile] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [search, setSearch] = useState('');
  const [imageError, setImageError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  async function loadActivities() {
    try {
      setError('');

      const data = await apiRequest('/activities');

      setItems(
        Array.isArray(data)
          ? data.map(mapActivityFromApi)
          : []
      );
    } catch (err) {
      setError(err.message || 'Gagal mengambil data kegiatan.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setRole(localStorage.getItem('panticare_role'));
    loadActivities();
  }, []);

  const filtered = useMemo(
    () =>
      items
        .filter(
          (item) =>
            item.judul.toLowerCase().includes(search.toLowerCase()) ||
            item.lokasi.toLowerCase().includes(search.toLowerCase())
        )
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal)),
    [items, search]
  );

  function handleImage(e) {
    const file = e.target.files?.[0];

    if (!file) return;

    setImageError('');

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setImageError('Format gambar harus JPG, JPEG, atau PNG.');
      e.target.value = '';
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setImageError('Ukuran gambar maksimal 2 MB.');
      e.target.value = '';
      return;
    }

    setImageFile(file);
    setRemoveImage(false);

    setForm((prev) => ({
      ...prev,
      gambar: URL.createObjectURL(file),
    }));

    e.target.value = '';
  }

  async function uploadImage(activityId) {
    if (!imageFile) return;

    const data = new FormData();
    data.append('file', imageFile);

    await apiRequest(`/activities/${activityId}/image`, {
      method: 'POST',
      body: data,
    });
  }

  async function save(e) {
    e.preventDefault();

    if (role !== 'ADMIN') return;

    try {
      setSaving(true);
      setError('');
      setImageError('');

      const payload = {
        name: form.judul.trim(),
        date: form.tanggal,
        location: form.lokasi.trim(),
        description: form.deskripsi.trim() || null,
      };

      if (removeImage && editing !== null) {
        payload.imageUrl = null;
      }

      let activityId;

      if (editing !== null) {
        await apiRequest(`/activities/${editing}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });

        activityId = editing;
      } else {
        const created = await apiRequest('/activities', {
          method: 'POST',
          body: JSON.stringify(payload),
        });

        activityId = created.id;
      }

      if (imageFile) {
        await uploadImage(activityId);
      }

      closeForm();
      await loadActivities();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan kegiatan.');
      await loadActivities();
    } finally {
      setSaving(false);
    }
  }

  function edit(item) {
    if (role !== 'ADMIN') return;

    setEditing(item.id);
    setForm({
      judul: item.judul,
      tanggal: item.tanggal,
      lokasi: item.lokasi,
      deskripsi: item.deskripsi || '',
      gambar: item.gambar || '',
    });
    setImageFile(null);
    setRemoveImage(false);
    setImageError('');
    setOpen(true);
  }

  async function remove(id) {
    if (role !== 'ADMIN') return;
    if (!confirm('Hapus agenda kegiatan ini?')) return;

    try {
      setDeletingId(id);
      setError('');

      await apiRequest(`/activities/${id}`, {
        method: 'DELETE',
      });

      await loadActivities();
    } catch (err) {
      setError(err.message || 'Gagal menghapus kegiatan.');
    } finally {
      setDeletingId(null);
    }
  }

  function closeForm() {
    if (form.gambar?.startsWith('blob:')) {
      URL.revokeObjectURL(form.gambar);
    }

    setOpen(false);
    setEditing(null);
    setForm(EMPTY);
    setImageFile(null);
    setRemoveImage(false);
    setImageError('');
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
        Memuat data kegiatan...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Agenda Kegiatan
          </h1>
          <p className="text-sm text-slate-500">
            Jadwal kegiatan sosial dan edukasi anak-anak panti.
          </p>
        </div>

        {role === 'ADMIN' && (
          <button
            onClick={() => {
              setEditing(null);
              setForm(EMPTY);
              setImageFile(null);
              setRemoveImage(false);
              setImageError('');
              setOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white"
          >
            <Plus size={17} />
            Tambah Kegiatan
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
          <button
            type="button"
            onClick={loadActivities}
            className="ml-2 font-semibold underline"
          >
            Coba lagi
          </button>
        </div>
      )}

      <div className="relative">
        <Search
          size={18}
          className="absolute left-3 top-3 text-slate-400"
        />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama kegiatan atau lokasi..."
          className="w-full rounded-xl border bg-white py-2.5 pl-10 pr-3"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="overflow-hidden rounded-2xl border bg-white shadow-sm"
          >
            <div className="h-48 bg-slate-100">
              {item.gambar ? (
                <img
                  src={imageUrl(item.gambar)}
                  alt={item.judul}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <CalendarDays size={42} />
                </div>
              )}
            </div>

            <div className="space-y-3 p-5">
              <h2 className="text-lg font-bold text-slate-900">
                {item.judul}
              </h2>

              <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                <CalendarDays size={16} />
                {formatTanggal(item.tanggal)}
              </p>

              <p className="flex items-center gap-2 text-sm text-slate-500">
                <MapPin size={16} />
                {item.lokasi}
              </p>

              {item.deskripsi && (
                <p className="text-sm leading-relaxed text-slate-600">
                  {item.deskripsi}
                </p>
              )}

              {role === 'ADMIN' && (
                <div className="flex justify-end gap-2 border-t pt-3">
                  <button
                    onClick={() => edit(item)}
                    disabled={deletingId === item.id}
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-sky-700 hover:bg-sky-50 disabled:opacity-50"
                  >
                    <Pencil size={15} />
                    Edit
                  </button>

                  <button
                    onClick={() => remove(item.id)}
                    disabled={deletingId === item.id}
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <Trash2 size={15} />
                    {deletingId === item.id ? 'Menghapus...' : 'Hapus'}
                  </button>
                </div>
              )}
            </div>
          </article>
        ))}

        {filtered.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed bg-white p-10 text-center text-sm text-slate-500">
            Belum ada kegiatan yang cocok.
          </div>
        )}
      </div>

      {open && role === 'ADMIN' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={save}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editing !== null ? 'Edit Kegiatan' : 'Tambah Kegiatan'}
              </h2>

              <button type="button" onClick={closeForm}>
                <X />
              </button>
            </div>

            <label className="block text-sm font-medium">
              Nama kegiatan
              <input
                required
                value={form.judul}
                onChange={(e) =>
                  setForm({ ...form, judul: e.target.value })
                }
                className="mt-1 w-full rounded-xl border p-3"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Tanggal
                <input
                  required
                  type="date"
                  value={form.tanggal}
                  onChange={(e) =>
                    setForm({ ...form, tanggal: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border p-3"
                />
              </label>

              <label className="text-sm font-medium">
                Lokasi
                <input
                  required
                  value={form.lokasi}
                  onChange={(e) =>
                    setForm({ ...form, lokasi: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border p-3"
                />
              </label>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Gambar kegiatan
              </label>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-5 text-center hover:border-emerald-500 hover:bg-emerald-50">
                {form.gambar ? (
                  <img
                    src={
                      form.gambar.startsWith('blob:')
                        ? form.gambar
                        : imageUrl(form.gambar)
                    }
                    alt="Preview gambar kegiatan"
                    className="mb-3 h-40 w-full rounded-lg object-cover"
                  />
                ) : (
                  <>
                    <ImagePlus
                      size={32}
                      className="mb-2 text-emerald-600"
                    />
                    <span className="text-sm font-semibold text-slate-700">
                      Pilih gambar dari perangkat
                    </span>
                    <span className="mt-1 text-xs text-slate-500">
                      JPG atau PNG · Maksimal 2 MB
                    </span>
                  </>
                )}

                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handleImage}
                  className="hidden"
                />
              </label>

              {form.gambar && (
                <button
                  type="button"
                  onClick={() => {
                    if (form.gambar.startsWith('blob:')) {
                      URL.revokeObjectURL(form.gambar);
                    }

                    setForm({ ...form, gambar: '' });
                    setImageFile(null);
                    setRemoveImage(editing !== null);
                  }}
                  className="mt-2 text-sm text-rose-600 hover:underline"
                >
                  Hapus gambar
                </button>
              )}

              {imageError && (
                <p className="mt-2 text-sm text-rose-600">
                  {imageError}
                </p>
              )}
            </div>

            <label className="block text-sm font-medium">
              Deskripsi
              <textarea
                value={form.deskripsi}
                onChange={(e) =>
                  setForm({ ...form, deskripsi: e.target.value })
                }
                rows="3"
                className="mt-1 w-full rounded-xl border p-3"
              />
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-xl border px-4 py-2.5"
              >
                Batal
              </button>

              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-emerald-600 px-4 py-2.5 font-semibold text-white disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}