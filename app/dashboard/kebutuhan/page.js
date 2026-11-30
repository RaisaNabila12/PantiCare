'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, X, Package, Search } from 'lucide-react';
import { apiRequest } from '../../lib/api';

const EMPTY = {
  barang: '',
  jumlah: '',
  prioritas: 'Sedang',
  status: 'Belum Terpenuhi',
  catatan: '',
};

const PRIORITY_TO_API = {
  'Sangat Tinggi': 'VERY_HIGH',
  Tinggi: 'HIGH',
  Sedang: 'MEDIUM',
  Rendah: 'LOW',
};

const PRIORITY_FROM_API = {
  VERY_HIGH: 'Sangat Tinggi',
  HIGH: 'Tinggi',
  MEDIUM: 'Sedang',
  LOW: 'Rendah',
};

const STATUS_TO_API = {
  'Belum Terpenuhi': 'NOT_FULFILLED',
  'Terpenuhi Sebagian': 'PARTIALLY_FULFILLED',
  Terpenuhi: 'FULFILLED',
};

const STATUS_FROM_API = {
  NOT_FULFILLED: 'Belum Terpenuhi',
  PARTIALLY_FULFILLED: 'Terpenuhi Sebagian',
  FULFILLED: 'Terpenuhi',
};

function mapNeedFromApi(item) {
  return {
    id: item.id,
    barang: item.name || '',
    jumlah: item.amount || '',
    prioritas: PRIORITY_FROM_API[item.priority] || 'Sedang',
    status: STATUS_FROM_API[item.status] || 'Belum Terpenuhi',
    catatan: item.notes || '',
  };
}

function mapNeedToApi(form) {
  return {
    name: form.barang.trim(),
    amount: form.jumlah.trim(),
    priority: PRIORITY_TO_API[form.prioritas],
    status: STATUS_TO_API[form.status],
    notes: form.catatan.trim(),
  };
}

export default function KebutuhanPage() {
  const [items, setItems] = useState([]);
  const [role, setRole] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('Semua');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');

  async function loadNeeds() {
    try {
      setError('');

      const data = await apiRequest('/needs');

      setItems(
        Array.isArray(data)
          ? data.map(mapNeedFromApi)
          : []
      );
    } catch (err) {
      setError(err.message || 'Gagal mengambil data kebutuhan.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setRole(localStorage.getItem('panticare_role'));
    loadNeeds();
  }, []);

  const filtered = useMemo(
    () =>
      items.filter(
        (item) =>
          item.barang.toLowerCase().includes(search.toLowerCase()) &&
          (filter === 'Semua' || item.status === filter)
      ),
    [items, search, filter]
  );

  async function save(e) {
    e.preventDefault();

    if (role !== 'ADMIN') return;

    try {
      setSaving(true);
      setError('');

      const payload = mapNeedToApi(form);

      if (editing !== null) {
        await apiRequest(`/needs/${editing}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/needs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setOpen(false);
      setEditing(null);
      setForm(EMPTY);

      await loadNeeds();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan kebutuhan.');
    } finally {
      setSaving(false);
    }
  }

  function edit(item) {
    if (role !== 'ADMIN') return;

    setEditing(item.id);
    setForm({
      barang: item.barang,
      jumlah: item.jumlah,
      prioritas: item.prioritas,
      status: item.status,
      catatan: item.catatan || '',
    });
    setOpen(true);
  }

  async function remove(id) {
    if (role !== 'ADMIN') return;
    if (!confirm('Hapus kebutuhan ini?')) return;

    try {
      setDeletingId(id);
      setError('');

      await apiRequest(`/needs/${id}`, {
        method: 'DELETE',
      });

      await loadNeeds();
    } catch (err) {
      setError(err.message || 'Gagal menghapus kebutuhan.');
    } finally {
      setDeletingId(null);
    }
  }

  const priority = (p) =>
    p === 'Sangat Tinggi'
      ? 'bg-rose-100 text-rose-700'
      : p === 'Tinggi'
        ? 'bg-amber-100 text-amber-700'
        : p === 'Rendah'
          ? 'bg-slate-100 text-slate-700'
          : 'bg-sky-100 text-sky-700';

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
        Memuat data kebutuhan...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Daftar Kebutuhan Panti
          </h1>
          <p className="text-sm text-slate-500">
            Kelola kebutuhan dan pantau pemenuhannya.
          </p>
        </div>

        {role === 'ADMIN' && (
          <button
            onClick={() => {
              setEditing(null);
              setForm(EMPTY);
              setOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white"
          >
            <Plus size={17} />
            Tambah Kebutuhan
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
          <button
            type="button"
            onClick={loadNeeds}
            className="ml-2 font-semibold underline"
          >
            Coba lagi
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          ['Total Kebutuhan', items.length],
          [
            'Belum Terpenuhi',
            items.filter((x) => x.status === 'Belum Terpenuhi').length,
          ],
          [
            'Sudah Terpenuhi',
            items.filter((x) => x.status === 'Terpenuhi').length,
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border bg-white p-5"
          >
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-3 text-slate-400"
            size={18}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kebutuhan..."
            className="w-full rounded-xl border bg-white py-2.5 pl-10 pr-3"
          />
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-xl border bg-white px-3 py-2.5"
        >
          <option>Semua</option>
          {[
            'Belum Terpenuhi',
            'Terpenuhi Sebagian',
            'Terpenuhi',
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="rounded-2xl border bg-white p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Package size={20} />
              </div>

              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${priority(item.prioritas)}`}
              >
                {item.prioritas}
              </span>
            </div>

            <h2 className="mt-4 font-bold text-slate-900">
              {item.barang}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Jumlah dibutuhkan:{' '}
              <b className="text-slate-700">{item.jumlah}</b>
            </p>

            {item.catatan && (
              <p className="mt-3 text-sm text-slate-500">
                {item.catatan}
              </p>
            )}

            <div className="mt-4 flex items-center justify-between border-t pt-3">
              <span className="text-xs text-slate-500">
                {item.status}
              </span>

              {role === 'ADMIN' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => edit(item)}
                    disabled={deletingId === item.id}
                    aria-label="Edit"
                    className="rounded-lg p-2 text-sky-700 hover:bg-sky-50 disabled:opacity-50"
                  >
                    <Pencil size={16} />
                  </button>

                  <button
                    onClick={() => remove(item.id)}
                    disabled={deletingId === item.id}
                    aria-label="Hapus"
                    className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                  >
                    {deletingId === item.id ? (
                      <span className="text-xs">...</span>
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                </div>
              )}
            </div>
          </article>
        ))}

        {filtered.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed bg-white p-10 text-center text-sm text-slate-500">
            Tidak ada kebutuhan yang cocok.
          </div>
        )}
      </div>

      {open && role === 'ADMIN' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={save}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editing !== null ? 'Edit Kebutuhan' : 'Tambah Kebutuhan'}
              </h2>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setEditing(null);
                  setForm(EMPTY);
                }}
              >
                <X />
              </button>
            </div>

            <label className="block text-sm font-medium">
              Nama kebutuhan
              <input
                required
                value={form.barang}
                onChange={(e) =>
                  setForm({ ...form, barang: e.target.value })
                }
                className="mt-1 w-full rounded-xl border p-3"
              />
            </label>

            <label className="block text-sm font-medium">
              Jumlah dibutuhkan
              <input
                required
                value={form.jumlah}
                onChange={(e) =>
                  setForm({ ...form, jumlah: e.target.value })
                }
                placeholder="Contoh: 20 paket"
                className="mt-1 w-full rounded-xl border p-3"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium">
                Prioritas
                <select
                  value={form.prioritas}
                  onChange={(e) =>
                    setForm({ ...form, prioritas: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border p-3"
                >
                  {[
                    'Rendah',
                    'Sedang',
                    'Tinggi',
                    'Sangat Tinggi',
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-medium">
                Status
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border p-3"
                >
                  {[
                    'Belum Terpenuhi',
                    'Terpenuhi Sebagian',
                    'Terpenuhi',
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block text-sm font-medium">
              Catatan
              <textarea
                value={form.catatan}
                onChange={(e) =>
                  setForm({ ...form, catatan: e.target.value })
                }
                className="mt-1 w-full rounded-xl border p-3"
                rows="3"
              />
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setEditing(null);
                  setForm(EMPTY);
                }}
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