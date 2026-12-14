export type JadwalTiktok = Record<number, { pagi: string[]; siang: string[] }>;

const HARI_KEY = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];

/**
 * Isi otomatis jadwal Live TikTok berdasarkan jadwal shift promotor.
 * - Pagi  : promotor berstatus P atau L (lembur)
 * - Siang : promotor berstatus S atau L (lembur)
 * - OFF / kosong tidak pernah dipilih
 * - Yang paling sedikit kebagian live diprioritaskan (merata)
 * - 1 orang tidak boleh kebagian pagi & siang di hari yang sama
 * - Sebisa mungkin 2 orang dalam 1 shift beda brand
 */
export function generateJadwalTiktok(promotors: any[], tahun: number, bulan: number) {
  const jumlahHari = new Date(tahun, bulan + 1, 0).getDate();
  const jadwal: JadwalTiktok = {};
  const kurang: string[] = [];

  const hitung: Record<string, number> = {};
  const terakhir: Record<string, number> = {};
  promotors.forEach((p) => {
    hitung[p.name] = 0;
    terakhir[p.name] = -999;
  });

  for (let tgl = 1; tgl <= jumlahHari; tgl++) {
    const hari = HARI_KEY[new Date(tahun, bulan, tgl).getDay()];
    const dipakaiHariIni = new Set<string>();
    jadwal[tgl] = { pagi: [], siang: [] };

    const pilih = (shift: 'P' | 'S'): string[] => {
      let kandidat = promotors.filter((p) => {
        const s = String(p[hari] || '').trim().toUpperCase();
        if (s === 'OFF' || s === '') return false;
        return s === shift || s === 'L';
      });

      const terpilih: any[] = [];
      for (let n = 0; n < 2; n++) {
        kandidat = kandidat.filter((k) => !dipakaiHariIni.has(k.name));
        if (kandidat.length === 0) break;

        kandidat.sort(
          (a, b) =>
            hitung[a.name] - hitung[b.name] ||
            terakhir[a.name] - terakhir[b.name] ||
            Math.random() - 0.5
        );

        const minCount = hitung[kandidat[0].name];
        const pick =
          kandidat.find(
            (k) =>
              hitung[k.name] <= minCount + 1 &&
              !terpilih.some((t) => t.brand === k.brand)
          ) ?? kandidat[0];

        terpilih.push(pick);
        dipakaiHariIni.add(pick.name);
      }

      terpilih.forEach((p) => {
        hitung[p.name]++;
        terakhir[p.name] = tgl;
      });
      return terpilih.map((p) => p.name);
    };

    jadwal[tgl].pagi = pilih('P');
    jadwal[tgl].siang = pilih('S');

    if (jadwal[tgl].pagi.length < 2) kurang.push(`${tgl} Pagi`);
    if (jadwal[tgl].siang.length < 2) kurang.push(`${tgl} Siang`);
  }

  return { jadwal, kurang, hitung };
}
