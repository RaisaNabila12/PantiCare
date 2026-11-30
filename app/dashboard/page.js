'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Baby,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Package,
  TrendingUp,
  MapPin,
  RefreshCw,
  Clock,
  HeartHandshake,
} from 'lucide-react';
import { apiRequest } from '../lib/api';

const formatRupiah = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatTanggal = (value) => {
  if (!value) return '-';

  return new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const getArray = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  return [];
};

export default function DashboardOverview() {
  const [anak, setAnak] = useState([]);
  const [donasi, setDonasi] = useState([]);
  const [kebutuhan, setKebutuhan] = useState([]);
  const [kegiatan, setKegiatan] = useState([]);

  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');

    const endpoints = [
      '/children',
      '/donations',
      '/needs',
      '/activities',
    ];

    const results = await Promise.allSettled(
      endpoints.map((endpoint) => apiRequest(endpoint))
    );

    const setters = [
      setAnak,
      setDonasi,
      setKebutuhan,
      setKegiatan,
    ];

    let failed = false;

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        setters[index](getArray(result.value));
      } else {
        failed = true;
        console.error(
          `Gagal mengambil ${endpoints[index]}:`,
          result.reason
        );
      }
    });

    if (failed) {
      setError(
        'Sebagian data gagal dimuat. Periksa koneksi backend atau coba muat ulang.'
      );
    }

    setLoading(false);
  };

  useEffect(() => {
    const currentRole = localStorage.getItem('panticare_role');
    setRole(currentRole);
    fetchDashboard();
  }, []);

  // Perhitungan donasi
  const donasiTerverifikasi = donasi.filter(
    (item) => item.status === 'VERIFIED'
  );

  const donasiMenunggu = donasi.filter(
    (item) => item.status === 'PENDING'
  );

  const donasiDitolak = donasi.filter(
    (item) => item.status === 'REJECTED'
  );

  const totalDonasi = donasiTerverifikasi.reduce(
    (total, item) => total + Number(item.amount || 0),
    0
  );

  const anakAktif = anak.filter(
    (item) => item.status === 'ACTIVE'
  ).length;

  const kebutuhanBelumTerpenuhi = kebutuhan.filter(
    (item) => item.status !== 'FULFILLED'
  ).length;

  // Urutkan kegiatan berdasarkan tanggal paling awal
  const upcoming = useMemo(() => {
    return [...kegiatan]
      .filter((item) => item.date)
      .sort(
        (a, b) =>
          new Date(a.date).getTime() -
          new Date(b.date).getTime()
      )
      .slice(0, 4);
  }, [kegiatan]);

  // Statistik ADMIN dan USER
  const adminStats = [
    {
      label: 'Total Anak Asuh',
      value: `${anak.length} Anak`,
      change: `${anakAktif} aktif`,
      icon: Baby,
    },
    {
      label: 'Total Donasi Terverifikasi',
      value: formatRupiah(totalDonasi),
      change: `${donasi.length} transaksi`,
      icon: CircleDollarSign,
    },
    {
      label: 'Kebutuhan Belum Terpenuhi',
      value: `${kebutuhanBelumTerpenuhi} Item`,
      change: 'Perlu dipantau',
      icon: Package,
    },
    {
      label: 'Kegiatan Mendatang',
      value: `${upcoming.length} Agenda`,
      change: 'Daftar kegiatan',
      icon: CalendarDays,
    },
  ];

  const userStats = [
    {
      label: 'Total Anak Asuh',
      value: `${anak.length} Anak`,
      change: `${anakAktif} anak aktif`,
      icon: Baby,
    },
    {
      label: 'Total Donasi Saya',
      value: formatRupiah(totalDonasi),
      change: `${donasiTerverifikasi.length} donasi diterima`,
      icon: HeartHandshake,
    },
    {
      label: 'Menunggu Verifikasi',
      value: `${donasiMenunggu.length} Donasi`,
      change: 'Sedang diproses',
      icon: Clock,
    },
    {
      label: 'Total Transaksi Saya',
      value: `${donasi.length} Donasi`,
      change: `${donasiDitolak.length} ditolak`,
      icon: CircleDollarSign,
    },
  ];

  const stats = role === 'USER' ? userStats : adminStats;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Ringkasan Dashboard
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            {role === 'USER'
              ? 'Pantau donasi dan informasi kegiatan PantiCare.'
              : 'Pantau aktivitas dan informasi PantiCare dalam satu halaman.'}
          </p>
        </div>

        <button
          onClick={fetchDashboard}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Muat ulang
        </button>
      </div>

      {/* Pesan error */}
      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {error}
        </div>
      )}

      {/* Statistik */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Icon size={22} />
                </div>

                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  {loading ? '...' : stat.change}
                </span>
              </div>

              <p className="mt-5 text-xs font-medium text-slate-500">
                {stat.label}
              </p>

              <p className="mt-1 text-xl font-bold text-slate-900">
                {loading ? 'Memuat...' : stat.value}
              </p>

              <p className="mt-3 border-t pt-3 text-xs text-slate-400">
                Data dari database PantiCare
              </p>
            </div>
          );
        })}
      </div>

      {/* Banner program */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="relative flex min-h-72 items-center overflow-hidden rounded-2xl p-8 text-white shadow-md lg:col-span-2">
          <img
            src="https://images.unsplash.com/photo-1542810634-71277d95dcbb?q=80&w=1200&auto=format&fit=crop"
            alt="Kegiatan anak PantiCare"
            className="absolute inset-0 h-full w-full object-cover brightness-50"
          />

          <div className="relative z-10 max-w-lg">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-bold uppercase">
              <TrendingUp size={13} />
              Program Unggulan
            </span>

            <h2 className="mt-3 text-2xl font-bold">
              Pendidikan Digital untuk Anak Asuh
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              Membantu anak-anak belajar pemrograman dasar dan
              keahlian digital untuk mempersiapkan masa depan
              yang lebih baik.
            </p>
          </div>
        </div>

        {/* Ringkasan pengelolaan */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-900">
                Ringkasan Pengelolaan
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Kondisi data saat ini
              </p>
            </div>

            <CheckCircle2 className="text-emerald-600" size={22} />
          </div>

          <div className="mt-6 space-y-4">
            {[
              ['Data Anak', `${anak.length} data`],
              [
                role === 'USER' ? 'Donasi Saya' : 'Pencatatan Donasi',
                `${donasi.length} transaksi`,
              ],
              ['Kebutuhan Panti', `${kebutuhan.length} item`],
              ['Agenda Kegiatan', `${kegiatan.length} agenda`],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-2"
              >
                <span className="text-sm text-slate-500">
                  {label}
                </span>

                <span className="text-xs font-semibold text-emerald-700">
                  {loading ? '...' : value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Riwayat donasi USER */}
      {role === 'USER' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b p-5">
            <div>
              <h2 className="font-bold text-slate-900">
                Donasi Saya
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Ringkasan donasi yang telah kamu lakukan.
              </p>
            </div>

            <Link
              href="/dashboard/donasi"
              className="text-sm font-semibold text-emerald-700"
            >
              Lihat semua
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {loading ? (
              <p className="p-6 text-sm text-slate-500">
                Memuat donasi...
              </p>
            ) : (
              <>
                {donasi.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Donasi #{item.id}
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        {formatTanggal(item.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <span className="text-sm font-bold text-slate-900">
                        {formatRupiah(item.amount)}
                      </span>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          item.status === 'VERIFIED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.status === 'PENDING'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {item.status === 'VERIFIED'
                          ? 'Diterima'
                          : item.status === 'PENDING'
                            ? 'Menunggu'
                            : item.status === 'REJECTED'
                              ? 'Ditolak'
                              : item.status || '-'}
                      </span>
                    </div>
                  </div>
                ))}

                {donasi.length === 0 && (
                  <div className="p-6 text-center">
                    <p className="text-sm text-slate-500">
                      Kamu belum memiliki transaksi donasi.
                    </p>

                    <Link
                      href="/dashboard/buat-donasi"
                      className="mt-3 inline-flex rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                    >
                      Buat Donasi
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {/* Daftar kegiatan */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b p-5">
          <div>
            <h2 className="font-bold text-slate-900">
              Daftar Kegiatan
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Daftar agenda kegiatan yang telah ditambahkan.
            </p>
          </div>

          <Link
            href="/dashboard/kegiatan"
            className="text-sm font-semibold text-emerald-700"
          >
            Lihat semua
          </Link>
        </div>

        <div className="divide-y divide-slate-100">
          {loading ? (
            <p className="p-6 text-sm text-slate-500">
              Memuat kegiatan...
            </p>
          ) : (
            <>
              {upcoming.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 p-5 hover:bg-slate-50 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                      <CalendarDays size={18} />
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {item.name}
                      </h3>

                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                        <MapPin size={13} />
                        {item.location || 'Lokasi belum ditentukan'}
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-semibold text-emerald-700">
                    {formatTanggal(item.date)}
                  </span>
                </div>
              ))}

              {upcoming.length === 0 && (
                <p className="p-6 text-sm text-slate-500">
                  Belum ada kegiatan yang ditambahkan.
                </p>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}