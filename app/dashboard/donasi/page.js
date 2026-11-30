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

function formatTanggal(value) {
  if (!value) return '-';

  return new Date(value).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function statusLabel(status) {
  const labels = {
    PENDING: 'Menunggu',
    VERIFIED: 'Diterima',
    REJECTED: 'Ditolak',
  };

  return labels[status] || status || 'Menunggu';
}

export default function DonasiPage() {
  const [donasi, setDonasi] = useState([]);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  async function loadDonasi() {
    try {
      setError('');

      const data = await apiRequest('/donations');

      setDonasi(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Gagal mengambil data donasi.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const currentRole = localStorage.getItem('panticare_role');
    setRole(currentRole);
    loadDonasi();
  }, []);

  const totalTerkumpul = donasi
    .filter((item) => item.status === 'VERIFIED')
    .reduce(
      (total, item) => total + Number(item.amount || 0),
      0
    );

  async function updateStatus(id, status) {
    if (role !== 'ADMIN') return;

    try {
      setUpdatingId(id);
      setError('');

      await apiRequest(`/donations/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });

      await loadDonasi();
    } catch (err) {
      setError(
        err.message || 'Gagal memperbarui status verifikasi.'
      );
    } finally {
      setUpdatingId(null);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
        Memuat data donasi...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Judul halaman */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Pencatatan Donasi
        </h1>
        <p className="text-sm text-slate-500">
          Rekapitulasi donasi PantiCare.
        </p>
      </div>

      {/* Pesan error */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
          <button
            type="button"
            onClick={loadDonasi}
            className="ml-2 font-semibold underline"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Ringkasan donasi */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">
            Total Terkumpul
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-600">
            {rupiah(totalTerkumpul)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">
            Jumlah Transaksi
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-600">
            {donasi.length} Transaksi
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">
            Status Laporan
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-600">
            Tercatat
          </p>
        </div>
      </div>

      {/* Tabel donasi */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="p-4 font-semibold">
                  Donatur
                </th>
                <th className="p-4 font-semibold">
                  Jumlah Donasi
                </th>
                <th className="p-4 font-semibold">
                  Metode Pembayaran
                </th>
                <th className="p-4 font-semibold">
                  Tanggal
                </th>
                <th className="p-4 font-semibold">
                  Status
                </th>

                {role === 'ADMIN' && (
                  <th className="p-4 font-semibold">
                    Verifikasi
                  </th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {donasi.length > 0 ? (
                donasi.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    {/* Donatur */}
                    <td className="p-4 font-semibold text-slate-800">
                      {item.user?.name || 'Donatur'}
                    </td>

                    {/* Jumlah donasi */}
                    <td className="p-4 font-bold text-emerald-600">
                      {rupiah(item.amount)}
                    </td>

                    {/* Metode pembayaran */}
                    <td className="p-4 text-slate-600">
                      {item.paymentMethod || '-'}
                    </td>

                    {/* Tanggal */}
                    <td className="p-4 text-slate-600">
                      {formatTanggal(item.createdAt)}
                    </td>

                    {/* Kolom status */}
                    <td className="p-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                          item.status === 'VERIFIED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.status === 'REJECTED'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {statusLabel(item.status)}
                      </span>
                    </td>

                    {/* Kolom verifikasi khusus admin */}
                    {role === 'ADMIN' && (
                      <td className="p-4">
                        <select
                          aria-label={`Verifikasi donasi ${item.id}`}
                          value={item.status || 'PENDING'}
                          disabled={updatingId === item.id}
                          onChange={(e) =>
                            updateStatus(
                              item.id,
                              e.target.value
                            )
                          }
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="PENDING">
                            Menunggu
                          </option>
                          <option value="VERIFIED">
                            Diterima
                          </option>
                          <option value="REJECTED">
                            Ditolak
                          </option>
                        </select>

                        {updatingId === item.id && (
                          <p className="mt-1 text-xs text-slate-400">
                            Menyimpan...
                          </p>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={role === 'ADMIN' ? 6 : 5}
                    className="p-10 text-center text-slate-500"
                  >
                    Belum ada data donasi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-4">
          <p className="text-xs text-slate-500">
            Menampilkan{' '}
            <span className="font-semibold text-slate-700">
              {donasi.length}
            </span>{' '}
            transaksi donasi.
          </p>
        </div>
      </div>
    </div>
  );
}