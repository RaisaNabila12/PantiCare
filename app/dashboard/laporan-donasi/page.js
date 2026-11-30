'use client';

import { useEffect, useMemo, useState } from 'react';

import {
  ArrowDownToLine,
  CalendarDays,
  ChartColumnIncreasing,
  CircleDollarSign,
  FileText,
  HeartHandshake,
  Printer,
  Search,
  TrendingUp,
  Wallet,
} from 'lucide-react';

import { apiRequest } from '../../lib/api';
import * as XLSX from 'xlsx';

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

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

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(key) {
  const [year, month] = key.split('-').map(Number);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

function statusLabel(status) {
  const labels = {
    VERIFIED: 'Diterima',
    PENDING: 'Menunggu',
    REJECTED: 'Ditolak',
  };

  return labels[status] || status || '-';
}

function exportExcel(rows, report) {
  const workbook = XLSX.utils.book_new();

  const summaryRows = [
    ['LAPORAN DONASI PANTICARE'],
    ['Dibuat pada', new Date().toLocaleString('id-ID')],
    [],
    ['RINGKASAN SESUAI FILTER'],
    ['Total donasi terverifikasi', report.total],
    ['Transaksi terverifikasi', report.verifiedCount],
    ['Rata-rata donasi', report.average],
    ['Donasi terbesar', report.largestAmount],
    ['Nama donatur terbesar', report.largestDonor],
    [],
    ['TREN DONASI BULANAN'],
    ['Bulan', 'Total terverifikasi', 'Jumlah transaksi'],
    ...report.monthly.map((item) => [
      `${MONTH_NAMES[item.month - 1]} ${item.year}`,
      Number(item.total || 0),
      Number(item.transactions || 0),
    ]),
    [],
    ['STATUS DONASI'],
    ['Status', 'Jumlah transaksi'],
    ...report.statuses.map((item) => [item.label, item.count]),
    [],
    ['METODE PEMBAYARAN'],
    ['Metode', 'Total terverifikasi', 'Jumlah transaksi'],
    ...report.payments.map((item) => [
      item.paymentMethod || 'Tidak diketahui',
      Number(item.total || 0),
      Number(item.transactions || 0),
    ]),
  ];

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [
    { wch: 30 },
    { wch: 24 },
    { wch: 20 },
  ];

  XLSX.utils.book_append_sheet(
    workbook,
    summarySheet,
    'Ringkasan Laporan'
  );

  const transactionRows = [
    [
      'ID Donasi',
      'Nama Donatur',
      'Nominal (Rp)',
      'Metode Pembayaran',
      'Tanggal',
      'Status',
    ],
    ...rows.map((item) => [
      item.id,
      item.donorName || 'Donatur',
      Number(item.amount || 0),
      item.paymentMethod || 'Tidak diketahui',
      formatTanggal(item.createdAt),
      statusLabel(item.status),
    ]),
  ];

  const transactionSheet = XLSX.utils.aoa_to_sheet(transactionRows);
  transactionSheet['!cols'] = [
    { wch: 12 },
    { wch: 28 },
    { wch: 18 },
    { wch: 24 },
    { wch: 18 },
    { wch: 16 },
  ];

  XLSX.utils.book_append_sheet(
    workbook,
    transactionSheet,
    'Rincian Transaksi'
  );

  XLSX.writeFile(workbook, 'laporan-donasi-panticare.xlsx');
}

export default function LaporanDonasiPage() {
  const [donasi, setDonasi] = useState([]);
  const [summary, setSummary] = useState(null);
  const [monthly, setMonthly] = useState([]);
  const [statusReport, setStatusReport] = useState([]);
  const [paymentReport, setPaymentReport] = useState([]);

  const [keyword, setKeyword] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('semua');
  const [selectedStatus, setSelectedStatus] = useState('semua');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadReports() {
    try {
      setError('');

      const [
        summaryData,
        monthlyData,
        statusData,
        paymentData,
        transactionData,
      ] = await Promise.all([
        apiRequest('/donation-reports'),
        apiRequest('/donation-reports/monthly'),
        apiRequest('/donation-reports/status'),
        apiRequest('/donation-reports/payment-method'),
        apiRequest('/donation-reports/transactions'),
      ]);

      setSummary(summaryData);
      setMonthly(Array.isArray(monthlyData) ? monthlyData : []);
      setStatusReport(Array.isArray(statusData) ? statusData : []);
      setPaymentReport(Array.isArray(paymentData) ? paymentData : []);
      setDonasi(
        Array.isArray(transactionData) ? transactionData : []
      );
    } catch (err) {
      setError(
        err.message || 'Gagal mengambil laporan dari server.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const currentRole = localStorage.getItem('panticare_role');

    if (currentRole !== 'ADMIN') {
      window.location.replace('/login');
      return;
    }

    loadReports();
  }, []);

  const monthOptions = useMemo(() => {
    return [
      ...new Set(
        donasi
          .map((item) => {
            if (!item.createdAt) return null;

            const date = new Date(item.createdAt);

            return Number.isNaN(date.getTime())
              ? null
              : monthKey(date);
          })
          .filter(Boolean)
      ),
    ].sort().reverse();
  }, [donasi]);

  const filtered = useMemo(() => {
    return donasi.filter((item) => {
      const date = item.createdAt
        ? new Date(item.createdAt)
        : null;

      const validDate =
        date && !Number.isNaN(date.getTime());

      const matchesMonth =
        selectedMonth === 'semua' ||
        (validDate && monthKey(date) === selectedMonth);

      const matchesStatus =
        selectedStatus === 'semua' ||
        statusLabel(item.status) === selectedStatus;

      const q = keyword.trim().toLowerCase();

      const matchesKeyword =
        !q ||
        [
          item.donorName,
          item.paymentMethod,
          item.id,
        ].some((value) =>
          String(value ?? '').toLowerCase().includes(q)
        );

      return matchesMonth && matchesStatus && matchesKeyword;
    });
  }, [donasi, keyword, selectedMonth, selectedStatus]);

  const filteredVerified = useMemo(
    () => filtered.filter((item) => item.status === 'VERIFIED'),
    [filtered]
  );

  const total = filteredVerified.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const average = filteredVerified.length
    ? total / filteredVerified.length
    : 0;

  const largest = filteredVerified.reduce(
    (best, item) =>
      Number(item.amount) > Number(best?.amount || 0)
        ? item
        : best,
    null
  );

  const maxMonthly = Math.max(
    1,
    ...monthly.map((item) => Number(item.total || 0))
  );

  const statuses = [
    {
      label: 'Diterima',
      count:
        statusReport.find((item) => item.status === 'VERIFIED')
          ?.total || 0,
      color: 'bg-emerald-500',
    },
    {
      label: 'Menunggu',
      count:
        statusReport.find((item) => item.status === 'PENDING')
          ?.total || 0,
      color: 'bg-amber-500',
    },
    {
      label: 'Ditolak',
      count:
        statusReport.find((item) => item.status === 'REJECTED')
          ?.total || 0,
      color: 'bg-rose-500',
    },
  ];

  const statusTotal = Math.max(
    1,
    statuses.reduce((sum, item) => sum + item.count, 0)
  );

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
        Memuat laporan donasi dari server...
      </div>
    );
  }

  return (
    <div id="laporan-donasi-print" className="space-y-6">
      {/* Judul halaman */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-700">
            <FileText size={17} />
            PUSAT LAPORAN
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Laporan Donasi
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Pantau pemasukan, tren donasi, dan riwayat kontribusi PantiCare.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <Printer size={17} />
            Cetak / PDF
          </button>

          <button
            type="button"
            onClick={() =>
              exportExcel(filtered, {
                total,
                verifiedCount: filteredVerified.length,
                average,
                largestAmount: Number(largest?.amount || 0),
                largestDonor: largest?.donorName || '-',
                monthly,
                statuses,
                payments: paymentReport,
              })
            }
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowDownToLine size={17} />
            Ekspor Excel
          </button>
        </div>
      </div>

      {/* Pesan error */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}

          <button
            type="button"
            onClick={loadReports}
            className="ml-2 font-semibold underline"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Ringkasan utama */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">
              Total donasi terverifikasi
            </span>
            <span className="rounded-xl bg-emerald-100 p-2 text-emerald-700">
              <Wallet size={19} />
            </span>
          </div>

          <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            {rupiah(total)}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Berdasarkan filter laporan
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">
              Transaksi terverifikasi
            </span>
            <span className="rounded-xl bg-sky-50 p-2 text-sky-700">
              <HeartHandshake size={19} />
            </span>
          </div>

          <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            {filteredVerified.length}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Dari {filtered.length} transaksi pada filter ini
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">
              Rata-rata donasi
            </span>
            <span className="rounded-xl bg-violet-50 p-2 text-violet-700">
              <ChartColumnIncreasing size={19} />
            </span>
          </div>

          <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            {rupiah(average)}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Per transaksi terverifikasi
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">
              Donasi terbesar
            </span>
            <span className="rounded-xl bg-amber-50 p-2 text-amber-700">
              <TrendingUp size={19} />
            </span>
          </div>

          <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            {rupiah(largest?.amount || 0)}
          </p>

          <p className="mt-1 truncate text-xs text-slate-500">
            {largest?.donorName || 'Belum ada transaksi'}
          </p>
        </div>
      </section>

      {/* Tren dan status donasi */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">
                Tren donasi bulanan
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Total donasi terverifikasi dalam enam bulan terakhir
              </p>
            </div>

            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700">
              <ChartColumnIncreasing size={19} />
            </span>
          </div>

          {monthly.length ? (
            <div className="flex h-56 items-end gap-3 border-b border-slate-100 pb-2 sm:gap-5">
              {monthly.map((item) => (
                <div
                  key={`${item.year}-${item.month}`}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                >
                  <span className="max-w-full truncate text-center text-[10px] font-semibold text-slate-600 sm:text-xs">
                    {rupiah(item.total)}
                  </span>

                  <div className="flex h-36 w-full items-end">
                    <div
                      title={`${MONTH_NAMES[item.month - 1]} ${item.year}: ${rupiah(item.total)}`}
                      className="w-full rounded-t-lg bg-gradient-to-t from-emerald-600 to-emerald-400 transition-all"
                      style={{
                        height: `${Math.max(
                          5,
                          Number(item.total || 0) / maxMonthly * 100
                        )}%`,
                      }}
                    />
                  </div>

                  <span className="text-center text-[10px] text-slate-500 sm:text-xs">
                    {MONTH_NAMES[item.month - 1]} {item.year}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">
              Belum ada data donasi bulanan.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h2 className="font-bold text-slate-900">
              Status donasi
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Ringkasan seluruh transaksi
            </p>
          </div>

          <div className="space-y-4">
            {statuses.map((item) => (
              <div key={item.label}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="text-slate-600">{item.label}</span>
                  <strong className="text-slate-900">
                    {item.count}
                  </strong>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`${item.color} h-full rounded-full`}
                    style={{
                      width: `${item.count / statusTotal * 100}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">
              Total transaksi tercatat
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {summary?.totalTransactions || 0} transaksi
            </p>
          </div>
        </div>
      </section>

      {/* Metode pembayaran dan filter */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-1">
          <div className="mb-4 flex items-center gap-2">
            <CircleDollarSign
              size={18}
              className="text-emerald-600"
            />
            <h2 className="font-bold text-slate-900">
              Metode pembayaran
            </h2>
          </div>

          {paymentReport.length ? (
            <div className="space-y-4">
              {paymentReport.map((item) => {
                const maxValue = Math.max(
                  1,
                  ...paymentReport.map((method) =>
                    Number(method.total || 0)
                  )
                );

                return (
                  <div key={item.paymentMethod}>
                    <div className="mb-1 flex justify-between gap-2 text-sm">
                      <span className="truncate text-slate-600">
                        {item.paymentMethod}
                      </span>
                      <strong className="whitespace-nowrap text-slate-900">
                        {rupiah(item.total)}
                      </strong>
                    </div>

                    <div className="h-2 rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full bg-sky-500"
                        style={{
                          width: `${Number(item.total || 0) / maxValue * 100}%`,
                        }}
                      />
                    </div>

                    <p className="mt-1 text-xs text-slate-400">
                      {item.transactions} transaksi
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Belum ada data pembayaran.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays
              size={18}
              className="text-emerald-600"
            />
            <h2 className="font-bold text-slate-900">
              Filter laporan
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 print:hidden">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                Cari donatur / metode
              </span>

              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Ketik kata kunci..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                Periode
              </span>

              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
              >
                <option value="semua">Semua periode</option>

                {monthOptions.map((key) => (
                  <option key={key} value={key}>
                    {monthLabel(key)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                Status
              </span>

              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
              >
                <option value="semua">Semua status</option>
                <option value="Diterima">Diterima</option>
                <option value="Menunggu">Menunggu</option>
                <option value="Ditolak">Ditolak</option>
              </select>
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span>
              Menampilkan {filtered.length} dari {donasi.length} transaksi
            </span>

            <button
              type="button"
              onClick={() => {
                setKeyword('');
                setSelectedMonth('semua');
                setSelectedStatus('semua');
              }}
              className="font-semibold text-emerald-700 hover:text-emerald-800 print:hidden"
            >
              Reset filter
            </button>
          </div>
        </div>
      </section>

      {/* Tabel transaksi */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-slate-900">
              Rincian transaksi donasi
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Daftar transaksi sesuai filter yang dipilih
            </p>
          </div>

          <span className="text-xs font-medium text-slate-500">
            Total terverifikasi:{' '}
            <strong className="text-emerald-700">
              {rupiah(total)}
            </strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Donatur</th>
                <th className="px-5 py-3 font-semibold">Tanggal</th>
                <th className="px-5 py-3 font-semibold">Metode</th>
                <th className="px-5 py-3 text-right font-semibold">
                  Nominal
                </th>
                <th className="px-5 py-3 text-center font-semibold">
                  Status
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filtered.length ? (
                filtered.map((item) => {
                  const status = statusLabel(item.status);

                  const statusClass =
                    item.status === 'VERIFIED'
                      ? 'bg-emerald-50 text-emerald-700'
                      : item.status === 'PENDING'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-rose-50 text-rose-700';

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-800">
                          {item.donorName || 'Donatur'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          ID #{item.id}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {formatTanggal(item.createdAt)}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {item.paymentMethod || '-'}
                      </td>

                      <td className="px-5 py-4 text-right font-bold text-slate-900">
                        {rupiah(item.amount)}
                      </td>

                      <td className="px-5 py-4 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass}`}
                        >
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                      <Search size={18} />
                    </div>

                    <p className="font-semibold text-slate-700">
                      Transaksi tidak ditemukan
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Coba ubah kata kunci atau filter laporan.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>

            {filtered.length > 0 && (
              <tfoot className="border-t-2 border-slate-100 bg-slate-50">
                <tr>
                  <td
                    colSpan={3}
                    className="px-5 py-4 font-bold text-slate-700"
                  >
                    Total donasi terverifikasi
                  </td>

                  <td className="px-5 py-4 text-right font-bold text-emerald-700">
                    {rupiah(total)}
                  </td>

                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      <p className="text-xs text-slate-400">
        Laporan menggunakan data transaksi dari database PantiCare.
        Hanya donasi berstatus Diterima yang dihitung sebagai donasi
        terverifikasi.
      </p>

      <style jsx global>{`
        @page {
          size: A4 landscape;
          margin: 12mm;
        }

        @media print {
          html,
          body {
            background: white !important;
            height: auto !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          body * {
            visibility: hidden !important;
          }

          #laporan-donasi-print,
          #laporan-donasi-print * {
            visibility: visible !important;
          }

          #laporan-donasi-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
          }

          #laporan-donasi-print [class~="print:hidden"] {
            display: none !important;
          }

          #laporan-donasi-print section,
          #laporan-donasi-print .rounded-2xl {
            break-inside: avoid;
            box-shadow: none !important;
          }

          #laporan-donasi-print table {
            width: 100% !important;
            font-size: 9pt !important;
          }

          #laporan-donasi-print th,
          #laporan-donasi-print td {
            padding: 6px !important;
          }
        }
      `}</style>
    </div>
  );
}