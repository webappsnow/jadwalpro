// 1. Import fungsinya di bagian paling atas file UI kamu
import { exportJadwalTiktok } from '@/lib/exportJadwalTiktok'; 

export default function HalamanLiveTiktok() {
  
  // 2. Buat fungsi untuk tombol share/download
  const handleShareTiktok = async () => {
    const result = await exportJadwalTiktok({
      activeDay: 'senin', // Sesuaikan dengan state hari di aplikasimu
      allPromotors: ['ADHE', 'FENDY', 'BUDI', 'SITI'], // Sesuaikan dengan data asli
      promotorOff: ['BUDI'], // Sesuaikan dengan data asli
      format: 'png',
      shareIfPossible: true, // true = langsung share ke WA, false = download
    });

    alert(result.message);
  };

  return (
    <div>
      {/* ... UI Tabel Jadwal Live Tiktok kamu ... */}
      
      {/* 3. Tambahkan tombol ini */}
      <button onClick={handleShareTiktok}>
        Share Jadwal Live TikTok
      </button>
    </div>
  );
}