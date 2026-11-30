'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiRequest } from '../../lib/api';

function rupiah(angka) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(angka) || 0);
}

function statusLabel(status) {
  const labels = {
    PENDING: 'Menunggu',
    VERIFIED: 'Diterima',
    REJECTED: 'Ditolak',
  };

  return labels[status] || status;
}

export default function DonaturPage() {
  const router = useRouter();

  const [nama, setNama] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [metode, setMetode] = useState('Transfer BCA');
  const [riwayat, setRiwayat] = useState([]);
  const [pesan, setPesan] = useState('');
  const [loading, setLoading] = useState(false);

  async function muatRiwayat() {
    const data = await apiRequest('/donations');

    setRiwayat(Array.isArray(data) ? data : data.data || []);
  }

  useEffect(() => {
    if (localStorage.getItem('panticare_role') !== 'USER') {
      router.replace('/login');
      return;
    }

    const user = JSON.parse(
      localStorage.getItem('panticare_user') || '{}'
    );

    setNama(user.name || 'Donatur');

    muatRiwayat().catch((error) => {
      setPesan(error.message || 'Gagal memuat riwayat donasi.');
    });
  }, [router]);

  async function submit(e) {
    e.preventDefault();
    setPesan('');

    const nominal = Number(jumlah);

    if (!Number.isSafeInteger(nominal) || nominal < 1000) {
      setPesan('Minimal donasi Rp 1.000.');
      return;
    }

    try {
      setLoading(true);

      await apiRequest('/donations', {
        method: 'POST',
        body: JSON.stringify({
          amount: nominal,
          paymentMethod: metode,
        }),
      });

      await muatRiwayat();

      setJumlah('');
      setPesan('Donasi berhasil dicatat. Status donasi: Menunggu verifikasi.');
    } catch (error) {
      setPesan(error.message || 'Gagal mencatat donasi.');
    } finally {
      setLoading(false);
    }
  }

  function cetakBukti(item) {
    const w = window.open('', '_blank');

    if (!w) {
      setPesan('Izinkan pop-up browser untuk mencetak bukti donasi.');
      return;
    }

    w.document.write(`
      <html>
        <head>
          <title>Bukti Donasi PantiCare</title>
        </head>
        <body style="font-family:Arial;padding:32px">
          <h1>PantiCare - Bukti Pencatatan Donasi</h1>
          <p>ID Donasi: ${item.id}</p>
          <p>Donatur: ${nama}</p>
          <p>Nominal: ${rupiah(item.amount)}</p>
          <p>Metode: ${item.paymentMethod || '-'}</p>
          <p>Status: ${statusLabel(item.status)}</p>
          <p>Catatan: Bukti pencatatan donasi, bukan bukti transfer dana.</p>
        </body>
      </html>
    `);

    w.document.close();
    w.print();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">
          Donasi untuk Anak Asuh
        </h1>
        <p className="text-slate-500">
          Isi formulir untuk mencatat donasi Anda.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="space-y-4 rounded-2xl border bg-white p-6 shadow-sm"
      >
        <div>
          <label className="mb-1 block text-sm font-semibold">
            Nama Donatur
          </label>
          <input
            value={nama}
            readOnly
            className="w-full rounded-xl border bg-slate-50 p-3"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-semibold">
            Nominal Donasi (Rp)
          </label>
          <input
            type="number"
            min="1000"
            required
            value={jumlah}
            onChange={(e) => setJumlah(e.target.value)}
            placeholder="Contoh: 50000"
            className="w-full rounded-xl border p-3"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-semibold">
            Metode Pembayaran (Simulasi)
          </label>
          <select
            value={metode}
            onChange={(e) => setMetode(e.target.value)}
            className="w-full rounded-xl border p-3"
          >
            {['Transfer BCA', 'Transfer Mandiri', 'QRIS'].map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? 'Menyimpan...' : 'Catat Donasi'}
        </button>

        {pesan && (
          <p role="status" className="text-sm text-emerald-700">
            {pesan}
          </p>
        )}
      </form>

      <section className="rounded-2xl border bg-white p-6">
        <h2 className="mb-3 font-bold">
          Riwayat Donasi Anda
        </h2>

        {riwayat.length === 0 ? (
          <p className="text-sm text-slate-500">
            Belum ada riwayat donasi.
          </p>
        ) : (
          riwayat.map((item) => (
            <div
              key={item.id}
              className="border-b py-3 text-sm"
            >
              <p>
                {new Date(item.createdAt).toLocaleDateString('id-ID')} —{' '}
                {rupiah(item.amount)} — {item.paymentMethod || '-'} —{' '}
                <strong>{statusLabel(item.status)}</strong>
              </p>

              <button
                type="button"
                onClick={() => cetakBukti(item)}
                className="mt-2 text-emerald-700 underline"
              >
                Cetak Bukti / PDF
              </button>
            </div>
          ))
        )}
      </section>
    </div>
  );
}