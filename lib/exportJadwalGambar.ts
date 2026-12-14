const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

interface ExportGambarParams {
  activeDay: string;
  harianData: Record<string, Record<string, Record<string, string[]>>>;
  jadwalBulanIni: { tanggal: Date; sales: any }[];
  allPromotors: any[]; 
  format: 'png' | 'jpg';
  shareIfPossible?: boolean;
}

export async function exportJadwalGambar({
  activeDay,
  harianData,
  jadwalBulanIni,
  allPromotors = [], 
  format = 'png',
  shareIfPossible = false,
}: ExportGambarParams): Promise<{ ok: boolean; message: string }> {
  try {
    const dayKey = activeDay.toLowerCase();
    const isWeekend = dayKey === 'sabtu' || dayKey === 'minggu';
    const dayMap = harianData[dayKey] || {};

    const areaOrder = ['LANTAI 1', 'LANTAI 2/AV', 'FREEZER'];
    const sortedAreas = Object.keys(dayMap).sort((a, b) => {
      const ia = areaOrder.indexOf(a.toUpperCase());
      const ib = areaOrder.indexOf(b.toUpperCase());
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    const tugasOrder = [
      'MENYAPU',
      'MENGEPEL',
      'CLEAN BRAND NON PROMOTOR + TANGGA',
      'GENERAL CLEANING (SETELAH PIKET)',
    ];

    const rows: { area: string; tugas: string; brand: string; isHeader?: boolean }[] = [
      { area: 'AREA', tugas: 'TUGAS', brand: 'BRAND PENANGGUNG JAWAB', isHeader: true },
    ];

    for (const area of sortedAreas) {
      const tugasMap = dayMap[area] || {};
      const tugasKeys = Object.keys(tugasMap)
        .filter((t) => !(t.includes('GENERAL CLEANING') && !isWeekend))
        .sort((a, b) => {
          const ia = tugasOrder.indexOf(a);
          const ib = tugasOrder.indexOf(b);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });

      for (const tugas of tugasKeys) {
        if (tugas.toUpperCase().includes('GENERAL CLEANING')) {
          continue; 
        }

        const brandText = (tugasMap[tugas] || []).join(', ') || '-';
        rows.push({
          area: area.toUpperCase(),
          tugas: tugas.toUpperCase(),
          brand: brandText.toUpperCase(),
        });
      }
    }

    const hariIni = new Date();
    const piketHariIni = jadwalBulanIni.find(
      (j) => j.tanggal.toDateString() === hariIni.toDateString()
    );
    const promotorToilet = piketHariIni
      ? (piketHariIni.sales?.name || piketHariIni.sales?.nama || '-').toUpperCase()
      : '-';

    rows.push({
      area: 'PIKET TOILET',
      tugas: '',
      brand: promotorToilet,
    });

    // =========================================================
    // LOGIKA LIVE TIKTOK YANG LEBIH PINTAR
    // =========================================================
    
    // 1. Fungsi bantuan untuk mengambil nilai dari objek tanpa peduli huruf besar/kecil
    const getFieldValue = (obj: any, keyName: string) => {
      if (!obj) return '';
      const keys = Object.keys(obj);
      const realKey = keys.find(k => k.toLowerCase() === keyName.toLowerCase());
      return realKey ? obj[realKey] : '';
    };

    // 2. Filter promotor berdasarkan shift 'P' atau 'PAGI' dan 'S' atau 'SIANG'
    const promotorPagi = allPromotors
      .filter((s: any) => {
        const val = String(getFieldValue(s, dayKey) || '').toUpperCase();
        return val === 'P' || val.includes('PAGI');
      })
      .map((s: any) => {
        // Ambil nama, antisipasi jika field-nya 'name', 'nama', atau 'Nama'
        const nm = getFieldValue(s, 'name') || getFieldValue(s, 'nama') || '';
        return String(nm).toUpperCase();
      })
      .filter(Boolean); // Buang yang namanya kosong

    const promotorSiang = allPromotors
      .filter((s: any) => {
        const val = String(getFieldValue(s, dayKey) || '').toUpperCase();
        return val === 'S' || val.includes('SIANG');
      })
      .map((s: any) => {
        const nm = getFieldValue(s, 'name') || getFieldValue(s, 'nama') || '';
        return String(nm).toUpperCase();
      })
      .filter(Boolean);

    // 3. Susun teks (ambil maksimal 2 orang)
    const pagiStr = [promotorPagi[0], promotorPagi[1]].filter(Boolean).join(' & ') || '-';
    const siangStr = [promotorSiang[0], promotorSiang[1]].filter(Boolean).join(' & ') || '-';

    rows.push({ area: 'LIVE TIKTOK', tugas: 'SHIFT PAGI', brand: pagiStr });
    rows.push({ area: 'LIVE TIKTOK', tugas: 'SHIFT SIANG', brand: siangStr });

    // =========================================================
    // PROSES CANVAS
    // =========================================================
    const colWidths = [220, 440, 380];
    const totalWidth = colWidths.reduce((a, b) => a + b, 0);
    const rowHeight = 42;
    const padding = 16;
    const canvas = document.createElement('canvas');
    const scale = 2;
    canvas.width = (totalWidth + padding * 2) * scale;
    canvas.height = (rows.length * rowHeight + padding * 2) * scale;

    const ctx = canvas.getContext('2d');
    if (!ctx) return { ok: false, message: 'Canvas tidak didukung browser' };

    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width / scale, canvas.height / scale);

    const startX = padding;
    const startY = padding;

    rows.forEach((r, rowIdx) => {
      const y = startY + rowIdx * rowHeight;
      let x = startX;
      const cells = [r.area, r.tugas, r.brand];

      cells.forEach((text, colIdx) => {
        const w = colWidths[colIdx];

        if (r.isHeader) {
          ctx.fillStyle = '#ffff00';
        } else if (r.area === 'LIVE TIKTOK') {
          ctx.fillStyle = '#e3f2fd';
        } else {
          ctx.fillStyle = '#ffffff';
        }
        ctx.fillRect(x, y, w, rowHeight);

        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x, y, w, rowHeight);

        if (text) {
          ctx.fillStyle = '#000000';
          ctx.font = r.isHeader
            ? '700 16px Inter, Arial, sans-serif'
            : '700 15px Inter, Arial, sans-serif';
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

    const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const ext = format === 'jpg' ? 'jpg' : 'png';
    const tglLabel = `${hariIni.getDate()}-${NAMA_BULAN[hariIni.getMonth()].slice(0, 3)}-${hariIni.getFullYear()}`;
    const fileName = `Jadwal-${dayKey}-${tglLabel}.${ext}`;

    const blob: Blob | null = await new Promise((resolve) => {
      canvas.toBlob((b) => resolve(b), mimeType, format === 'jpg' ? 0.95 : undefined);
    });

    if (!blob) return { ok: false, message: 'Gagal membuat gambar' };

    if (shareIfPossible && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
      const file = new File([blob], fileName, { type: mimeType });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Jadwal Piket (${dayKey.toUpperCase()})`,
          text: `Jadwal Piket Harian, Toilet & Live TikTok - ${NAMA_HARI[hariIni.getDay()]}, ${hariIni.getDate()} ${NAMA_BULAN[hariIni.getMonth()]}`,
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
    if (err?.name === 'AbortError') return { ok: false, message: 'Share dibatalkan' };
    return { ok: false, message: 'Gagal mengekspor gambar' };
  }
}