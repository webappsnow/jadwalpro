const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

interface ExportTiktokParams {
  activeDay: string;
  jadwalBulanIni: { tanggal: Date; pagi: string[]; siang: string[] }[]; // Array data per tanggal
  format: 'png' | 'jpg';
  shareIfPossible?: boolean;
}

export async function exportJadwalTiktok({
  activeDay,
  jadwalBulanIni,
  format = 'png',
  shareIfPossible = false,
}: ExportTiktokParams): Promise<{ ok: boolean; message: string }> {
  try {
    const hariIni = new Date();
    
    // Konfigurasi Tabel
    const colWidths = [100, 120, 220, 220]; // Lebar: Tanggal, Hari, Pagi, Siang
    const totalWidth = colWidths.reduce((a, b) => a + b, 0);
    const rowHeight = 40;
    const padding = 20;
    const titleHeight = 60; 

    const canvas = document.createElement('canvas');
    const scale = 2;
    // Hitung tinggi dinamis berdasarkan jumlah tanggal
    canvas.width = (totalWidth + padding * 2) * scale;
    canvas.height = (jadwalBulanIni.length * rowHeight + padding * 2 + titleHeight) * scale;

    const ctx = canvas.getContext('2d');
    if (!ctx) return { ok: false, message: 'Canvas tidak didukung browser' };

    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width / scale, canvas.height / scale);

    const startX = padding;
    let startY = padding;

    // --- GAMBAR JUDUL ---
    ctx.fillStyle = '#000000';
    ctx.font = '700 22px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `JADWAL LIVE TIKTOK - ${NAMA_BULAN[hariIni.getMonth()].toUpperCase()} ${hariIni.getFullYear()}`,
      canvas.width / (2 * scale),
      startY + 20
    );
    startY += titleHeight;

    // --- GAMBAR TABEL ---
    jadwalBulanIni.forEach((item, rowIdx) => {
      const y = startY + rowIdx * rowHeight;
      let x = startX;
      
      const dateStr = `${item.tanggal.getDate()} ${NAMA_BULAN[item.tanggal.getMonth()].slice(0, 3)}`;
      const dayStr = NAMA_HARI[item.tanggal.getDay()];
      const pagiStr = item.pagi.join(' & ') || '-';
      const siangStr = item.siang.join(' & ') || '-';
      
      const cells = [dateStr, dayStr, pagiStr, siangStr];

      cells.forEach((text, colIdx) => {
        const w = colWidths[colIdx];

        // Warna background per kolom
        if (colIdx === 0 || colIdx === 1) {
          ctx.fillStyle = '#f8fafc'; // Abu-abu terang untuk tanggal/hari
        } else if (colIdx === 2) {
          ctx.fillStyle = '#e3f2fd'; // Biru muda untuk Pagi
        } else if (colIdx === 3) {
          ctx.fillStyle = '#fff3e0'; // Oranye muda untuk Siang
        }
        
        ctx.fillRect(x, y, w, rowHeight);

        // Garis Tabel
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, w, rowHeight);

        // Teks
        if (text) {
          ctx.fillStyle = '#1e293b';
          ctx.font = '600 14px Inter, Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          const maxTextWidth = w - 16;
          let displayText = text;
          while (ctx.measureText(displayText).width > maxTextWidth && displayText.length > 3) {
            displayText = displayText.slice(0, -4) + '...';
          }
          ctx.fillText(displayText, x + w / 2, y + rowHeight / 2 + 1);
        }
        x += w;
      });
    });

    // --- PROSES EXPORT ---
    const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const ext = format === 'jpg' ? 'jpg' : 'png';
    const fileName = `Jadwal-LiveTiktok-${NAMA_BULAN[hariIni.getMonth()]}-${hariIni.getFullYear()}.${ext}`;

    const blob: Blob | null = await new Promise((resolve) => {
      canvas.toBlob((b) => resolve(b), mimeType, format === 'jpg' ? 0.95 : undefined);
    });

    if (!blob) return { ok: false, message: 'Gagal membuat gambar' };

    if (shareIfPossible && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
      const file = new File([blob], fileName, { type: mimeType });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Jadwal Live TikTok`,
          text: `Jadwal Live TikTok - ${NAMA_BULAN[hariIni.getMonth()]} ${hariIni.getFullYear()}`,
          files: [file],
        });
        return { ok: true, message: `Gambar berhasil di-share` };
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    return { ok: true, message: `Gambar ${fileName} berhasil diunduh` };
  } catch (err: any) {
    if (err?.name === 'AbortError') return { ok: false, message: 'Share dibatalkan' };
    return { ok: false, message: 'Gagal mengekspor gambar' };
  }
}