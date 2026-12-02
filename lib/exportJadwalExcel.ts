import * as XLSX from 'xlsx';

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

interface ExportGabunganParams {
  activeDay: string;
  harianData: Record<string, Record<string, Record<string, string[]>>>;
  jadwalBulanIni: { tanggal: Date; sales: any }[];
  bulanAcuan: Date;
  shareIfPossible?: boolean;
}

export async function exportJadwalGabunganExcel({
  activeDay,
  harianData,
  jadwalBulanIni,
  bulanAcuan,
  shareIfPossible = false,
}: ExportGabunganParams): Promise<{ ok: boolean; shared?: boolean; message: string }> {
  try {
    const wb = XLSX.utils.book_new();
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

    const harianRows: (string | number)[][] = [
      ['JADWAL PIKET HARIAN - UFO KEBONSARI MALANG'],
      [`Hari Dipilih: ${activeDay.toUpperCase()}`],
      [],
      ['AREA', 'TUGAS', 'BRAND PENANGGUNG JAWAB'],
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
        const isGeneral = tugas.includes('GENERAL CLEANING');
        const brandText = isGeneral
          ? 'Semua Promotor Shift Pagi'
          : (tugasMap[tugas] || []).join(', ') || '-';
        harianRows.push([area, tugas, brandText]);
      }
    }

    harianRows.push([]);
    harianRows.push([
      'CATATAN GENERAL CLEANING',
      'HARI SABTU & MINGGU: GENERAL CLEANING WAJIB UNTUK SEMUA YANG SHIFT PAGI (SETELAH PIKET HARIAN SELESAI).',
      '',
    ]);

    const wsHarian = XLSX.utils.aoa_to_sheet(harianRows);
    wsHarian['!cols'] = [{ wch: 18 }, { wch: 42 }, { wch: 38 }];
    XLSX.utils.book_append_sheet(wb, wsHarian, 'Jadwal Harian');

    const hariIni = new Date();
    const piketHariIni = jadwalBulanIni.find(
      (j) => j.tanggal.toDateString() === hariIni.toDateString()
    );

    const toiletRows: (string | number)[][] = [
      [`JADWAL PIKET TOILET - ${NAMA_BULAN[bulanAcuan.getMonth()].toUpperCase()} ${bulanAcuan.getFullYear()}`],
      [
        'Piket Hari Ini',
        piketHariIni
          ? `${piketHariIni.sales.name} (${piketHariIni.sales.brand}) - ${NAMA_HARI[hariIni.getDay()]}, ${hariIni.getDate()} ${NAMA_BULAN[hariIni.getMonth()]}`
          : 'Tidak ada jadwal piket hari ini',
        '',
        '',
      ],
      [],
      ['TANGGAL', 'HARI', 'BRAND', 'PROMOTOR'],
    ];

    for (const item of jadwalBulanIni) {
      const tglLabel = `${item.tanggal.getDate()} ${NAMA_BULAN[item.tanggal.getMonth()].slice(0, 3)} ${item.tanggal.getFullYear()}`;
      toiletRows.push([
        tglLabel,
        NAMA_HARI[item.tanggal.getDay()],
        item.sales.brand || '-',
        item.sales.name || '-',
      ]);
    }

    const wsToilet = XLSX.utils.aoa_to_sheet(toiletRows);
    wsToilet['!cols'] = [{ wch: 18 }, { wch: 14 }, { wch: 18 }, { wch: 24 }];
    XLSX.utils.book_append_sheet(wb, wsToilet, 'Piket Toilet');

    const fileName = `Jadwal-Harian-Toilet-${activeDay}-${bulanAcuan.getFullYear()}-${String(bulanAcuan.getMonth() + 1).padStart(2, '0')}.xlsx`;

    if (shareIfPossible && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
      const wbOut = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbOut], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const file = new File([blob], fileName, { type: blob.type });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Jadwal Piket Harian & Toilet',
          text: `Jadwal Piket Harian (${activeDay.toUpperCase()}) & Piket Toilet (${NAMA_BULAN[bulanAcuan.getMonth()]} ${bulanAcuan.getFullYear()})`,
          files: [file],
        });
        return { ok: true, shared: true, message: 'File Excel berhasil di-share' };
      }
    }

    XLSX.writeFile(wb, fileName);
    return { ok: true, shared: false, message: `File ${fileName} berhasil diunduh` };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { ok: false, message: 'Share dibatalkan' };
    }
    return { ok: false, message: 'Gagal membuat file Excel' };
  }
}