"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useData } from '@/hooks/useData';
import { useAdmin } from '@/hooks/useAdmin';
import { exportJadwalTiktok } from '@/lib/exportJadwalTiktok';
import { generateJadwalTiktok } from '@/lib/generateJadwalTiktok';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export default function HalamanLiveTiktok() {
  const { data } = useData();
  const { isAdmin } = useAdmin((data as any)?.adminEmails);

  const [jadwalTiktok, setJadwalTiktok] = useState<Record<string, { pagi: string[]; siang: string[] }>>({});
  const [loading, setLoading] = useState(true);
  const [isMounted, setIsMounted] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<number | null>(null);
  const [selectedShift, setSelectedShift] = useState<'pagi' | 'siang' | null>(null);

  const hariIni = new Date();
  const tahun = hariIni.getFullYear();
  const bulan = hariIni.getMonth();
  const jumlahHari = new Date(tahun, bulan + 1, 0).getDate();

  const semuaPromotor = data?.sales?.filter((s: any) => s.name && s.name.trim() !== '') || [];

  // Hanya sinkron dari database kalau ISI tiktokData benar-benar berubah,
  // bukan setiap kali objek `data` dibuat ulang (itu yang bikin jadwal "berkedip" lalu hilang)
  const tiktokKey = JSON.stringify((data as any)?.tiktokData || {});

  useEffect(() => {
    setIsMounted(true);
    setJadwalTiktok(JSON.parse(tiktokKey));
    setLoading(false);
  }, [tiktokKey]);

  const simpanKeDatabase = async (jadwal: Record<string, { pagi: string[]; siang: string[] }>) => {
    const docRef = doc(db, 'config', 'ufo_data');
    await setDoc(docRef, { tiktokData: jadwal }, { merge: true });
  };

  const handleOpenModal = (tgl: number, shift: 'pagi' | 'siang') => {
    if (!isAdmin) {
      alert('Hanya Admin yang bisa mengubah jadwal.');
      return;
    }
    setSelectedDate(tgl);
    setSelectedShift(shift);
    setModalOpen(true);
  };

  const handlePilihNama = async (nama: string) => {
    if (!isAdmin || !selectedDate || !selectedShift) return;

    const currentJadwal = { ...jadwalTiktok };
    if (!currentJadwal[selectedDate]) {
      currentJadwal[selectedDate] = { pagi: [], siang: [] };
    }

    const listSekarang = currentJadwal[selectedDate][selectedShift];

    if (listSekarang.includes(nama)) {
      currentJadwal[selectedDate][selectedShift] = listSekarang.filter(n => n !== nama);
    } else {
      if (listSekarang.length >= 2) {
        alert(`Shift ${selectedShift.toUpperCase()} sudah penuh (maksimal 2 orang).`);
        return;
      }
      currentJadwal[selectedDate][selectedShift] = [...listSekarang, nama];
    }

    setJadwalTiktok(currentJadwal);

    try {
      await simpanKeDatabase(currentJadwal);
    } catch (error) {
      console.error("Gagal simpan:", error);
    }
  };

  const handleIsiOtomatis = async () => {
    if (!isAdmin) {
      alert('Hanya Admin yang bisa mengisi jadwal otomatis.');
      return;
    }

    const adaIsi = Object.values(jadwalTiktok).some((h) => h.pagi.length || h.siang.length);
    if (adaIsi && !confirm('Jadwal yang sudah terisi akan ditimpa. Lanjutkan?')) return;

    if (semuaPromotor.length === 0) {
      alert('Data promotor kosong, jadwal tidak bisa dibuat.');
      return;
    }

    const { jadwal, kurang } = generateJadwalTiktok(semuaPromotor, tahun, bulan);
    const terisi = Object.values(jadwal).reduce((a, h) => a + h.pagi.length + h.siang.length, 0);
    console.log('Hasil generate:', { terisi, kurang, jadwal });

    if (terisi === 0) {
      alert('Tidak ada promotor yang cocok. Cek kolom hari (senin, selasa, ...) di data promotor.');
      return;
    }

    setJadwalTiktok(jadwal);

    try {
      await simpanKeDatabase(jadwal);
    } catch (error) {
      console.error('Gagal simpan:', error);
      alert('Jadwal terbuat tapi gagal disimpan ke database.');
      return;
    }

    if (kurang.length) {
      alert(`Kandidat kurang dari 2 orang pada: ${kurang.join(', ')}. Silakan isi manual.`);
    }
  };

  const handleShareTiktok = async () => {
    for (let i = 1; i <= jumlahHari; i++) {
      const shiftHariIni = jadwalTiktok[i] || { pagi: [], siang: [] };
      if (shiftHariIni.pagi.length < 2 || shiftHariIni.siang.length < 2) {
        alert(`Jadwal tanggal ${i} belum lengkap! Wajib 2 Pagi & 2 Siang.`);
        return;
      }
    }

    try {
      const dataExport = [];
      for (let i = 1; i <= jumlahHari; i++) {
        const tanggal = new Date(tahun, bulan, i);
        const shiftHariIni = jadwalTiktok[i] || { pagi: [], siang: [] };
        dataExport.push({ tanggal, pagi: shiftHariIni.pagi, siang: shiftHariIni.siang });
      }

      const result = await exportJadwalTiktok({
        jadwalBulanIni: dataExport,
        format: 'png',
        shareIfPossible: true,
      });
      alert(result.message);
    } catch (error) {
      alert('Terjadi kesalahan saat export');
    }
  };

  // Rekap jumlah live per promotor
  const rekap = (() => {
    const r: Record<string, number> = {};
    semuaPromotor.forEach((p: any) => { r[p.name] = 0; });
    Object.values(jadwalTiktok).forEach((h) =>
      [...h.pagi, ...h.siang].forEach((n) => { r[n] = (r[n] || 0) + 1; })
    );
    return Object.entries(r).sort((a, b) => b[1] - a[1]);
  })();

  if (!isMounted || loading) {
    return <div className="p-6 text-center text-gray-500">Memuat jadwal Live TikTok...</div>;
  }

  return (
    <section className="p-6 max-w-6xl mx-auto">
      <div className="mb-4">
        <Link href="/" className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-blue-600 transition-colors">
          <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" className="mr-2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Kembali ke Menu
        </Link>
      </div>

      <div className="flex justify-between items-center mb-6 gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Jadwal Live TikTok</h1>
          <p className="text-gray-500">
            {isAdmin
              ? 'Klik pada kolom Pagi/Siang untuk memilih nama (Wajib 2 Orang).'
              : 'Jadwal Live TikTok bulan ini.'}
          </p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <button
              onClick={handleIsiOtomatis}
              className="bg-emerald-600 text-white px-6 py-2 rounded-lg hover:bg-emerald-700 font-medium shadow-sm transition-all"
            >
              Isi Otomatis
            </button>
          )}
          <button
            onClick={handleShareTiktok}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-medium shadow-sm transition-all"
          >
            Share Gambar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: jumlahHari }).map((_, index) => {
          const tgl = index + 1;
          const tanggal = new Date(tahun, bulan, tgl);
          const shiftHariIni = jadwalTiktok[tgl] || { pagi: [], siang: [] };

          return (
            <div key={tgl} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
              <div className="flex justify-between items-center border-b pb-2 mb-3">
                <div className="font-bold text-lg text-gray-800">
                  {tgl} {NAMA_BULAN[bulan].slice(0, 3)}
                </div>
                <div className="text-sm text-gray-500 font-medium">
                  {NAMA_HARI[tanggal.getDay()]}
                </div>
              </div>

              <div className="space-y-2">
                <div
                  onClick={() => handleOpenModal(tgl, 'pagi')}
                  className={`flex justify-between items-center bg-blue-50 p-2 rounded-lg transition ${
                    isAdmin ? 'cursor-pointer hover:bg-blue-100' : 'cursor-default'
                  }`}
                >
                  <span className="text-xs font-bold text-blue-700">SHIFT PAGI</span>
                  <span className="text-sm font-semibold text-gray-700">
                    {shiftHariIni.pagi.length > 0 ? shiftHariIni.pagi.join(' & ') : '-'}
                  </span>
                </div>

                <div
                  onClick={() => handleOpenModal(tgl, 'siang')}
                  className={`flex justify-between items-center bg-orange-50 p-2 rounded-lg transition ${
                    isAdmin ? 'cursor-pointer hover:bg-orange-100' : 'cursor-default'
                  }`}
                >
                  <span className="text-xs font-bold text-orange-700">SHIFT SIANG</span>
                  <span className="text-sm font-semibold text-gray-700">
                    {shiftHariIni.siang.length > 0 ? shiftHariIni.siang.join(' & ') : '-'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* REKAP JUMLAH LIVE PER PROMOTOR */}
      <div className="mt-8 bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
        <h3 className="font-bold text-gray-800 mb-3">Rekap Jumlah Live per Promotor</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
          {rekap.map(([nama, jml]) => (
            <div key={nama} className="flex justify-between bg-gray-50 rounded-lg px-3 py-2 text-sm">
              <span className="font-medium text-gray-700">{nama}</span>
              <span className="font-bold text-blue-600">{jml}x</span>
            </div>
          ))}
        </div>
      </div>

      {/* MODAL PEMILIHAN NAMA */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-800">
                Pilih Nama ({selectedShift === 'pagi' ? 'Pagi' : 'Siang'})
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-gray-500 hover:text-gray-800 font-bold text-xl"
              >
                ✕
              </button>
            </div>

            <p className="text-sm text-gray-500 mb-2">
              Terpilih: {jadwalTiktok[selectedDate!]?.[selectedShift!]?.length || 0} / 2 orang
            </p>

            <div className="max-h-64 overflow-y-auto space-y-2">
              {semuaPromotor.map((p: any) => {
                const isSelected = jadwalTiktok[selectedDate!]?.[selectedShift!]?.includes(p.name);
                const isFull = (jadwalTiktok[selectedDate!]?.[selectedShift!]?.length || 0) >= 2;
                const isDisabled = isFull && !isSelected;

                return (
                  <button
                    key={p.name}
                    onClick={() => handlePilihNama(p.name)}
                    disabled={isDisabled}
                    className={`w-full text-left px-4 py-2 rounded-lg font-medium transition ${
                      isSelected
                        ? 'bg-blue-600 text-white'
                        : isDisabled
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                    }`}
                  >
                    {p.name} {isSelected && '✓'}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 text-right">
              <button
                onClick={() => setModalOpen(false)}
                className="bg-gray-800 text-white px-4 py-2 rounded-lg font-medium hover:bg-gray-900"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
