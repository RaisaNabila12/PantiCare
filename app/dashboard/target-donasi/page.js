'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';

function rupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export default function TargetDonasi() {
  const [role, setRole] = useState(null);
  const [target, setTarget] = useState(null);

  const [judul, setJudul] = useState('');
  const [nilai, setNilai] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pesan, setPesan] = useState('');

  async function loadTarget() {
    try {
      setError('');

      const data = await apiRequest('/donation-target');

      setTarget(data);
      setJudul(data.title || '');
      setNilai(String(data.targetAmount ?? ''));
    } catch (err) {
      setTarget(null);

      // Target belum dibuat. Admin masih bisa membuatnya
      // melalui tombol Simpan Target.
      if (
        err.message &&
        err.message.toLowerCase().includes('target donasi belum dibuat')
      ) {
        setJudul('');
        setNilai('');
      } else {
        setError(err.message || 'Gagal mengambil data target donasi.');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const currentRole = localStorage.getItem('panticare_role');
    setRole(currentRole);

    loadTarget();
  }, []);

  async function simpanTarget(e) {
    e.preventDefault();

    if (role !== 'ADMIN') return;

    const nominal = Number(nilai);
    const namaTarget = judul.trim();

    if (!namaTarget) {
      setError('Judul donasi wajib diisi.');
      return;
    }

    if (!Number.isSafeInteger(nominal) || nominal <= 0) {
      setError('Target donasi harus berupa bilangan bulat lebih dari 0.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setPesan('');

      await apiRequest('/donation-target', {
        method: 'PUT',
        body: JSON.stringify({
          title: namaTarget,
          targetAmount: nominal,
        }),
      });

      await loadTarget();

      setPesan('Judul dan target donasi berhasil disimpan.');
    } catch (err) {
      setError(err.message || 'Gagal menyimpan target donasi.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border bg-white p-8 text-center text-slate-500">
        Memuat data target donasi...
      </div>
    );
  }

  const total = Number(target?.collectedAmount || 0);
  const targetAmount = Number(target?.targetAmount || 0);
  const percentage = Number(target?.percentage || 0);
  const progress = Math.min(100, percentage);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Target Penggalangan Dana
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Kelola judul dan nominal target penggalangan dana PantiCare.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
          <button
            type="button"
            onClick={loadTarget}
            className="ml-2 font-semibold underline"
          >
            Coba lagi
          </button>
        </div>
      )}

      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {target?.title || 'Belum ada target penggalangan dana'}
          </h2>
        </div>

        {target ? (
          <>
            <p className="text-slate-700">
              Donasi diterima:{' '}
              <strong className="text-emerald-700">
                {rupiah(total)}
              </strong>{' '}
              dari target{' '}
              <strong>{rupiah(targetAmount)}</strong>
            </p>

            <div
              className="h-5 w-full overflow-hidden rounded-full bg-slate-200"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="font-semibold text-emerald-700">
              {percentage}% tercapai
            </p>
          </>
        ) : (
          <p className="text-sm text-slate-500">
            Belum ada target donasi. Admin dapat membuat target pertama
            melalui formulir berikut.
          </p>
        )}

        {role === 'ADMIN' && (
          <form
            onSubmit={simpanTarget}
            className="space-y-4 border-t border-slate-100 pt-4"
          >
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Judul Donasi
              </label>
              <input
                type="text"
                required
                value={judul}
                onChange={(e) => {
                  setJudul(e.target.value);
                  setPesan('');
                }}
                placeholder="Contoh: Perlengkapan Sekolah Anak Asuh"
                className="w-full max-w-lg rounded-xl border border-slate-200 p-3 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Target Donasi (Rp)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={nilai}
                onChange={(e) => {
                  setNilai(e.target.value);
                  setPesan('');
                }}
                placeholder="Contoh: 20000000"
                className="w-full max-w-lg rounded-xl border border-slate-200 p-3 outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Target'}
            </button>

            {pesan && (
              <p className="text-sm font-medium text-emerald-700">
                {pesan}
              </p>
            )}
          </form>
        )}
      </section>

      <p className="text-sm text-slate-500">
        Total donasi dihitung dari seluruh donasi yang berstatus Diterima
        (VERIFIED).
      </p>
    </div>
  );
}