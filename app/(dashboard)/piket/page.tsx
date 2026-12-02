'use client';
import { useState, useMemo, useEffect } from 'react';
import { useData } from '@/hooks/useData';
import { useAdmin } from '@/hooks/useAdmin';
import { useToast } from '@/hooks/useToast';

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// --- KUMPULAN SVG ICON ---
const IconLock = () => (
  <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.3" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '6px' }}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
);

const IconCheck = () => (
  <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.3" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '6px' }}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const IconWarning = () => (
  <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.3" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '6px' }}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
  </svg>
);

const IconCalendar = () => (
  <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '6px' }}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
);

export default function PiketPage() {
  const { data, saveData } = useData();
  const { isAdmin } = useAdmin(data.adminEmails);
  const { show } = useToast();

  const [bulanAcuan, setBulanAcuan] = useState(new Date());
  const [isSaving, setIsSaving] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const config = (data as any).piketConfig || {
    antrian: data.sales.map((s: any) => s.id),
    posisi: 0,
    lastSavedMonth: '',
  };

  const isPagi = (row: any, tanggal: Date) => {
    const hariIndex = tanggal.getDay();
    const hariMap = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
    const shift = (row[hariMap[hariIndex]] || '').toUpperCase();
    return shift === 'P' || shift === 'L';
  };

  const jadwalBulanIni = useMemo(() => {
    const tahun = bulanAcuan.getFullYear();
    const bulan = bulanAcuan.getMonth();
    const jumlahHari = new Date(tahun, bulan + 1, 0).getDate();

    const hasil: { tanggal: Date; sales: any }[] = [];
    let posisi = config.posisi || 0;
    const antrian = config.antrian || data.sales.map((s: any) => s.id);

    for (let tgl = 1; tgl <= jumlahHari; tgl++) {
      const tanggal = new Date(tahun, bulan, tgl);
      let foundIdx = -1;

      for (let i = 0; i < antrian.length; i++) {
        const idx = (posisi + i) % antrian.length;
        const row = data.sales.find((s: any) => s.id === antrian[idx]);
        if (row && isPagi(row, tanggal)) {
          foundIdx = idx;
          hasil.push({ tanggal, sales: row });
          break;
        }
      }
      if (foundIdx !== -1) posisi = (foundIdx + 1) % antrian.length;
    }

    return hasil;
  }, [bulanAcuan, data.sales, config.antrian, config.posisi]);

  const handleTutupBuku = async () => {
    if (!isAdmin) return;
    if (jadwalBulanIni.length === 0) return;

    const bulanStr = `${bulanAcuan.getFullYear()}-${String(bulanAcuan.getMonth() + 1).padStart(2, '0')}`;

    if (confirm(`Kunci jadwal bulan ${NAMA_BULAN[bulanAcuan.getMonth()]} dan sambungkan ke bulan depan?`)) {
      setIsSaving(true);

      const antrian = config.antrian || data.sales.map((s: any) => s.id);
      const lastSales = jadwalBulanIni[jadwalBulanIni.length - 1].sales;
      const lastIdx = antrian.indexOf(lastSales.id);
      const nextPosisi = (lastIdx + 1) % antrian.length;

      const ok = await saveData({
        piketConfig: {
          ...config,
          posisi: nextPosisi,
          lastSavedMonth: bulanStr,
        },
      } as any);

      setIsSaving(false);
      if (ok) show(`Berhasil! Bulan depan lanjut dari: ${data.sales.find((s: any) => s.id === antrian[nextPosisi])?.name}`);
      else show('Gagal menyimpan', true);
    }
  };

  const prevBulan = () => {
    const d = new Date(bulanAcuan);
    d.setMonth(d.getMonth() - 1);
    setBulanAcuan(d);
  };
  const nextBulan = () => {
    const d = new Date(bulanAcuan);
    d.setMonth(d.getMonth() + 1);
    setBulanAcuan(d);
  };

  const hariIni = new Date();
  const jadwalHariIni = jadwalBulanIni.find((j) => j.tanggal.toDateString() === hariIni.toDateString());
  const bulanIniStr = `${bulanAcuan.getFullYear()}-${String(bulanAcuan.getMonth() + 1).padStart(2, '0')}`;
  const sudahDikunci = config.lastSavedMonth === bulanIniStr;

  return (
    <section>
      {/* HEADER & KONTROL BULAN */}
      <div style={{ marginBottom: '22px', display: 'flex', justifyContent: 'space-between', alignItems: isDesktop ? 'center' : 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontSize: isDesktop ? '1.75rem' : '1.75rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.025em', margin: 0 }}>
            Jadwal Piket Toilet
          </h2>
          <p style={{ color: '#64748b', fontSize: '0.88rem', marginTop: '4px', marginBottom: 0 }}>
            Otomatis dari shift Pagi & Lembur, dengan sistem antrian adil.{isDesktop ? ' Angka kotak menunjukkan tanggal di bulan berjalan.' : ''}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#ffffff', padding: '6px 12px', borderRadius: '999px', border: '1px solid #e2e8f0', boxShadow: isDesktop ? '0 4px 14px rgba(15, 23, 42, 0.05)' : 'none' }}>
          <button onClick={prevBulan} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', fontWeight: 700, color: '#334155' }}>‹</button>
          <span style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a', minWidth: '132px', textAlign: 'center' }}>
            {NAMA_BULAN[bulanAcuan.getMonth()]} {bulanAcuan.getFullYear()}
          </span>
          <button onClick={nextBulan} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', fontWeight: 700, color: '#334155' }}>›</button>
        </div>
      </div>

      {/* BAR TUTUP BUKU (ADMIN) */}
      {isAdmin && (
        <div
          style={
            isDesktop
              ? {
                  marginBottom: '20px',
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderLeft: `4px solid ${sudahDikunci ? '#10b981' : '#f59e0b'}`,
                  padding: '14px 20px',
                  borderRadius: '16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '14px',
                  boxShadow: '0 6px 18px rgba(15, 23, 42, 0.04)',
                }
              : {
                  marginBottom: '20px',
                  background: sudahDikunci ? 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)' : 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
                  border: `1px solid ${sudahDikunci ? '#86efac' : '#fcd34d'}`,
                  padding: '16px 20px',
                  borderRadius: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '14px',
                }
          }
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  padding: '3px 9px',
                  borderRadius: '999px',
                  background: sudahDikunci ? '#dcfce7' : '#fef3c7',
                  color: sudahDikunci ? '#15803d' : '#b45309',
                }}
              >
                {sudahDikunci ? 'Terkunci' : 'Belum Dikunci'}
              </span>
              <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center' }}>
                {!isDesktop && (sudahDikunci ? <IconCheck /> : <IconWarning />)}
                {sudahDikunci ? 'Jadwal bulan ini sudah dikunci & disambungkan ke bulan depan' : 'Jadwal bulan ini belum dikunci'}
              </span>
            </div>
            <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '4px' }}>
              {sudahDikunci ? 'Posisi antrian terakhir sudah tersimpan.' : 'Klik tombol Tutup Buku jika bulan ini sudah selesai agar bulan depan antrian menyambung.'}
            </div>
          </div>

          <button
            onClick={handleTutupBuku}
            disabled={sudahDikunci || isSaving}
            style={{
              padding: '9px 16px',
              borderRadius: '12px',
              fontSize: '0.84rem',
              fontWeight: 700,
              background: sudahDikunci ? '#f1f5f9' : 'linear-gradient(135deg, #2563eb, #0284c7)',
              color: sudahDikunci ? '#94a3b8' : '#ffffff',
              border: sudahDikunci ? '1px solid #e2e8f0' : 'none',
              cursor: sudahDikunci ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              boxShadow: sudahDikunci ? 'none' : '0 6px 16px rgba(37, 99, 235, 0.24)',
            }}
          >
            {isSaving ? 'Menyimpan...' : sudahDikunci ? 'Sudah Dikunci' : <><IconLock /> Tutup Buku & Sambung</>}
          </button>
        </div>
      )}

      {/* SPOTLIGHT PIKET HARI INI */}
      <div
        style={{
          marginBottom: '22px',
          background: isDesktop ? 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #0284c7 100%)' : '#eff6ff',
          color: isDesktop ? '#ffffff' : '#0f172a',
          borderLeft: isDesktop ? 'none' : '4px solid #3b82f6',
          padding: isDesktop ? '22px 26px' : '20px',
          borderRadius: isDesktop ? '20px' : '12px',
          boxShadow: isDesktop ? '0 14px 30px rgba(15, 23, 42, 0.16)' : undefined,
        }}
      >
        <div
          style={{
            fontSize: '0.75rem',
            fontWeight: 800,
            color: isDesktop ? '#bae6fd' : '#1d4ed8',
            marginBottom: '12px',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <IconCalendar />
          Piket Toilet Hari Ini ({NAMA_HARI[hariIni.getDay()]}, {hariIni.getDate()} {NAMA_BULAN[hariIni.getMonth()]})
        </div>

        {jadwalHariIni ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: data.colors[jadwalHariIni.sales.brand] || '#3b82f6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  fontWeight: 800,
                  fontSize: '1.15rem',
                  border: isDesktop ? '2px solid rgba(255,255,255,0.35)' : 'none',
                  boxShadow: '0 6px 14px rgba(0, 0, 0, 0.18)',
                }}
              >
                {jadwalHariIni.sales.name.charAt(0)}
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: isDesktop ? '1.22rem' : '1.1rem', color: isDesktop ? '#ffffff' : '#0f172a' }}>
                  {jadwalHariIni.sales.name}
                </div>
                <div style={{ fontSize: '0.86rem', color: isDesktop ? '#e0f2fe' : '#64748b', fontWeight: 600, marginTop: '2px' }}>
                  {jadwalHariIni.sales.brand}
                </div>
              </div>
            </div>

            {isDesktop && (
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  color: '#ffffff',
                  background: 'rgba(255, 255, 255, 0.16)',
                  border: '1px solid rgba(255, 255, 255, 0.28)',
                  padding: '6px 14px',
                  borderRadius: '999px',
                  letterSpacing: '0.04em',
                }}
              >
                PROMOTOR HARI INI
              </span>
            )}
          </div>
        ) : (
          <div style={{ color: isDesktop ? '#e2e8f0' : '#64748b', fontStyle: 'italic' }}>
            Tidak ada jadwal piket untuk hari ini.
          </div>
        )}
      </div>

      {/* DAFTAR JADWAL BULANAN: GAYA MOBILE, MENYESUAIKAN LAYOUT DI PC */}
      <div className="card-glass" style={{ padding: '0px', overflow: 'hidden' }}>
        <div style={{ padding: isDesktop ? '20px' : '16px' }}>
          <div
            style={
              isDesktop
                ? {
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
                    gap: '12px',
                  }
                : {
                    display: 'flex',
                    flexDirection: 'column',
                  }
            }
          >
            {jadwalBulanIni.map((item, idx) => {
              const isTodayRow = item.tanggal.toDateString() === hariIni.toDateString();
              return (
                <div
                  key={idx}
                  style={{
                    background: isTodayRow ? '#eff6ff' : 'white',
                    border: isTodayRow ? '1.5px solid #3b82f6' : '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: isDesktop ? '14px 16px' : '12px',
                    marginBottom: isDesktop ? '0px' : '8px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    boxShadow: isDesktop ? '0 2px 8px rgba(15, 23, 42, 0.03)' : undefined,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: '#1d4ed8' }}>
                      {item.tanggal.getDate()} {NAMA_BULAN[bulanAcuan.getMonth()].substring(0, 3)}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {NAMA_HARI[item.tanggal.getDay()]}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>
                      {item.sales.name}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {item.sales.brand}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}