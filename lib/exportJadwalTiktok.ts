const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

interface ExportTiktokParams {
  activeDay: string;
  allPromotors: string[];
  promotorOff: string[];
  format: 'png' | 'jpg';
  shareIfPossible?: boolean;
}

export async function exportJadwalTiktok({
  activeDay,
  allPromotors,
  promotorOff,
  format = 'png',
  shareIfPossible = false,
}: ExportTiktokParams): Promise<{ ok: boolean; message: string }> {
  try {
    const dayKey = activeDay.toLowerCase();
    const hariIni = new Date();

    // Filter promotor yang tersedia (tidak OFF)
    const promotorTersedia = allPromotors.filter(
      (p) => !promotorOff.map((o) => o.toUpperCase()).includes(p.toUpperCase())
    );

    // Bagi menjadi Shift Pagi (2 orang) dan Shift Siang (2 orang)
    const pagiTiktok = [
      promotorTersedia[0] ? promotorTersedia[0].toUpperCase() : '-',
      promotorTersedia[1] ? promotorTersedia[1].toUpperCase() : '-',
    ];
    const siangTiktok = [
      promotorTersedia[2] ? promotorTersedia[2].toUpperCase() : '-',
      promotorTersedia[3] ? promotorTersedia[3].toUpperCase() : '-',
    ];

    // Susun Baris Tabel
    const rows: { shift: string; nama: string; isHeader?: boolean }[] = [
      { shift: 'SHIFT', nama: 'NAMA PROMOTOR', isHeader: true },
      { shift: 'PAGI (2 ORANG)', nama: pagiTiktok.join(' & ') },
      { shift: 'SIANG (2 ORANG)', nama: siangTiktok.join(' & ') },
    ];

    // Setup Canvas
    const colWidths = [300, 500]; 
    const totalWidth = colWidths.reduce((a, b) => a + b, 0);
    const rowHeight = 50;
    const padding = 20;
    const titleHeight = 60; 
    
    const canvas = document.createElement('canvas');
    const scale = 2;
    canvas.width = (totalWidth + padding * 2) * scale;
    canvas.height = (rows.length * rowHeight + padding * 2 + titleHeight) * scale;

    const ctx = canvas.getContext('2d');
    if (!ctx) return { ok: false, message: 'Canvas tidak didukung browser' };

    ctx.scale(scale, scale);

    // Background Utama
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width / scale, canvas.height / scale);

    const startX = padding;
    let startY = padding;

    // Gambar Judul
    ctx.fillStyle = '#000000';
    ctx.font = '700 22px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `JADWAL LIVE TIKTOK - ${NAMA_HARI[hariIni.getDay()].toUpperCase()}`,
      canvas.width / (2 * scale),
      startY + 20
    );
    
    ctx.font = '500 16px Inter, Arial, sans-serif';
    ctx.fillStyle = '#555555';
    ctx.fillText(
      `${hariIni.getDate()} ${NAMA_BULAN[hariIni.getMonth()]} ${hariIni.getFullYear()}`,
      canvas.width / (2 * scale),
      startY + 45
    );

    startY += titleHeight;

    // Gambar Tabel
    rows.forEach((r, rowIdx) => {
      const y = startY + rowIdx * rowHeight;
      let x = startX;
      const cells = [r.shift, r.nama];

      cells.forEach((text, colIdx) => {
        const w = colWidths[colIdx];

        if (r.isHeader) {
          ctx.fillStyle = '#ffeb3b';
        } else if (r.shift.includes('PAGI')) {
          ctx.fillStyle = '#e3f2fd';
        } else if (r.shift.includes('SIANG')) {
          ctx.fillStyle = '#fff3e0';
        } else {
          ctx.fillStyle = '#ffffff';
        }
        ctx.fillRect(x, y, w, rowHeight);

        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, rowHeight);

        if (text) {
          ctx.fillStyle = '#000000';
          ctx.font = r.isHeader
            ? '700 18px Inter, Arial, sans-serif'
            : '600 18px Inter, Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          const maxTextWidth = w - 20;
          let displayText = text;
          while (ctx.measureText(displayText).width > maxTextWidth && displayText.length > 3) {
            displayText = displayText.slice(0, -4) + '...';
          }
          ctx.fillText(displayText, x + w / 2, y + rowHeight / 2 + 1);
        }
        x += w;
      });
    });

    // Proses Export / Share
    const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const ext = format === 'jpg' ? 'jpg' : 'png';
    const tglLabel = `${hariIni.getDate()}-${NAMA_BULAN[hariIni.getMonth()].slice(0, 3)}-${hariIni.getFullYear()}`;
    const fileName = `Jadwal-LiveTiktok-${dayKey}-${tglLabel}.${ext}`;

    const blob: Blob | null = await new Promise((resolve) => {
      canvas.toBlob(
        (b) => resolve(b),
        mimeType,
        format === 'jpg' ? 0.95 : undefined
      );
    });

    if (!blob) return { ok: false, message: 'Gagal membuat gambar' };

    if (shareIfPossible && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
      const file = new File([blob], fileName, { type: mimeType });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Jadwal Live TikTok (${dayKey.toUpperCase()})`,
          text: `Jadwal Live TikTok - ${NAMA_HARI[hariIni.getDay()]}, ${hariIni.getDate()} ${NAMA_BULAN[hariIni.getMonth()]}`,
          files: [file],
        });
        return { ok: true, message: `Gambar ${ext.toUpperCase()} berhasil di-share` };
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
    if (err?.name === 'AbortError') {
      return { ok: false, message: 'Share dibatalkan' };
    }
    return { ok: false, message: 'Gagal mengekspor gambar' };
  }
}