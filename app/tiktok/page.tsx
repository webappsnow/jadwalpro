"use client"; // 👈 WAJIB DITAMBAHKAN DI BARIS PALING ATAS

import React from 'react';
// 1. Import fungsinya di bagian paling atas file UI kamu
import { exportJadwalTiktok } from '@/lib/exportJadwalTiktok'; 

export default function HalamanLiveTiktok() {
  
  // 2. Buat fungsi untuk tombol share/download
  const handleShareTiktok = async () => {
    try {
      const result = await exportJadwalTiktok({
        activeDay: 'senin', // Sesuaikan dengan state hari di aplikasimu
        allPromotors: ['ADHE', 'FENDY', 'BUDI', 'SITI'], // Sesuaikan dengan data asli
        promotorOff: ['BUDI'], // Sesuaikan dengan data asli
        format: 'png',
        shareIfPossible: true, // true = langsung share ke WA, false = download
      });

      alert(result.message);
    } catch (error) {
      console.error(error);
      alert('Terjadi kesalahan saat export');
    }
  };

  return (
    <div className="p-6">
      {/* ... UI Tabel Jadwal Live Tiktok kamu ... */}
      
      {/* 3. Tambahkan tombol ini */}
      <button 
        onClick={handleShareTiktok}
        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
      >
        Share Jadwal Live TikTok
      </button>
    </div>
  );
}