'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import { Trash2, RefreshCw, Upload } from 'lucide-react';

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
  const [success, setSuccess] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [uploadingId, setUploadingId] = useState(null);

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
      setSuccess('');

      await apiRequest(`/donations/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });

      await loadDonasi();
      setSuccess('Status donasi berhasil diperbarui.');
    } catch (err) {
      setError(
        err.message || 'Gagal memperbarui status verifikasi.'
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function uploadProof(id, file) {
    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'application/pdf',
    ];

    if (!allowedTypes.includes(file.type)) {
      setError('File harus berupa JPG, PNG, atau PDF.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Ukuran file maksimal 5 MB.');
      return;
    }

    try {
      setUploadingId(id);
      setError('');
      setSuccess('');

      const formData = new FormData();
      formData.append('file', file);

      await apiRequest(`/donations/${id}/proof`, {
        method: 'POST',
        body: formData,
      });

      await loadDonasi();
      setSuccess('Bukti pembayaran berhasil diunggah.');
    } catch (err) {
      setError(
        err.message || 'Gagal mengunggah bukti pembayaran.'
      );
    } finally {
      setUploadingId(null);
    }
  }

  async function deleteDonation(item) {
    if (role !== 'ADMIN') return;

    const confirmed = window.confirm(
      `Apakah kamu yakin ingin menghapus donasi dari ${
        item.user?.name || 'Donatur'
      } sebesar ${rupiah(item.amount)}?\n\nData yang dihapus tidak dapat dikembalikan.`
    );

    if (!confirmed) return;

    try {
      setDeletingId(item.id);
      setError('');
      setSuccess('');

      await apiRequest(`/donations/${item.id}`, {
        method: 'DELETE',
      });

      setDonasi((previous) =>
        previous.filter((donation) => donation.id !== item.id)
      );

      setSuccess('Data donasi berhasil dihapus.');
    } catch (err) {
      setError(err.message || 'Gagal menghapus data donasi.');
    } finally {
      setDeletingId(null);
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
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Pencatatan Donasi
          </h1>
          <p className="text-sm text-slate-500">
            Rekapitulasi donasi PantiCare.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDonasi}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Muat ulang
        </button>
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

      {/* Pesan berhasil */}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {success}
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
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="p-4 font-semibold">Donatur</th>
                <th className="p-4 font-semibold">Jumlah Donasi</th>
                <th className="p-4 font-semibold">Metode Pembayaran</th>
                <th className="p-4 font-semibold">Tanggal</th>
                <th className="p-4 font-semibold">Status</th>
                <th className="p-4 font-semibold">Bukti Pembayaran</th>

                {role === 'ADMIN' && (
                  <>
                    <th className="p-4 font-semibold">Verifikasi</th>
                    <th className="p-4 text-center font-semibold">
                      Aksi
                    </th>
                  </>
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
                    <td className="p-4 font-semibold text-slate-800">
                      {item.user?.name || 'Donatur'}
                    </td>

                    <td className="p-4 font-bold text-emerald-600">
                      {rupiah(item.amount)}
                    </td>

                    <td className="p-4 text-slate-600">
                      {item.paymentMethod || '-'}
                    </td>

                    <td className="p-4 text-slate-600">
                      {formatTanggal(item.createdAt)}
                    </td>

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

                    {/* Upload atau lihat bukti pembayaran */}
                    <td className="p-4">
                      {item.proofUrl ? (
                        <a
                          href={item.proofUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-emerald-600 underline"
                        >
                          Lihat / Unduh Bukti
                        </a>
                      ) : role !== 'ADMIN' &&
                        item.status === 'PENDING' ? (
                        <label className="inline-flex cursor-pointer flex-col gap-2">
                          <span className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
                            <Upload size={14} />
                            {uploadingId === item.id
                              ? 'Mengunggah...'
                              : 'Upload Bukti'}
                          </span>

                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            disabled={uploadingId === item.id}
                            onChange={(e) => {
                              const file = e.target.files?.[0];

                              if (file) {
                                uploadProof(item.id, file);
                              }

                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      ) : (
                        <span className="text-slate-400">
                          Belum tersedia
                        </span>
                      )}
                    </td>

                    {/* Aksi khusus admin */}
                    {role === 'ADMIN' && (
                      <>
                        <td className="p-4">
                          <select
                            aria-label={`Verifikasi donasi ${item.id}`}
                            value={item.status || 'PENDING'}
                            disabled={
                              updatingId === item.id ||
                              deletingId === item.id
                            }
                            onChange={(e) =>
                              updateStatus(item.id, e.target.value)
                            }
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <option value="PENDING">Menunggu</option>
                            <option value="VERIFIED">Diterima</option>
                            <option value="REJECTED">Ditolak</option>
                          </select>

                          {updatingId === item.id && (
                            <p className="mt-1 text-xs text-slate-400">
                              Menyimpan...
                            </p>
                          )}
                        </td>

                        <td className="p-4 text-center">
                          <button
                            type="button"
                            onClick={() => deleteDonation(item)}
                            disabled={
                              deletingId === item.id ||
                              updatingId === item.id
                            }
                            title="Hapus donasi"
                            className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 size={15} />
                            {deletingId === item.id
                              ? 'Menghapus...'
                              : 'Hapus'}
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={role === 'ADMIN' ? 8 : 6}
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
          <p className="mt-1 text-xs text-slate-400">
            Format bukti: JPG, PNG, atau PDF. Maksimal 5 MB.
          </p>
        </div>
      </div>
    </div>
  );
}