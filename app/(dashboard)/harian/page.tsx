'use client';
import { useState, useEffect, useMemo } from 'react';
import { useData } from '@/hooks/useData';
import { useAdmin } from '@/hooks/useAdmin';
import { useToast } from '@/hooks/useToast';
import { HARI_ORDER, HARI_LABELS, TUGAS_OPTIONS } from '@/lib/constants';
import { ConfirmModal } from '@/components/ConfirmModal';
import { exportJadwalGambar } from '@/lib/exportJadwalGambar';

function getBrightStyle(hex: string) {
  if (!hex || hex.indexOf('#') !== 0) return { background: '#3b82f6', color: '#ffffff' };
  return {
    background: `linear-gradient(145deg, ${hex}, ${hex}dd)`,
    color: '#ffffff',
    borderColor: hex
  };
}

export default function HarianPage() {
  const { data, saveData } = useData();
  const { isAdmin } = useAdmin(data.adminEmails);
  const { show } = useToast();

  const [activeDay, setActiveDay] = useState<string>('senin');
  const [localHarian, setLocalHarian] = useState(data.harian);
  const [isDesktop, setIsDesktop] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  useEffect(() => { setLocalHarian(data.harian); }, [data.harian]);

  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [editHarian, setEditHarian] = useState<{day: string, area: string, tugas: string, brandIndex: number, brand: string} | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addTarget, setAddTarget] = useState<{day: string, area: string, tugas: string} | null>(null);

  const [confirmState, setConfirmState] = useState<{ isOpen: boolean; title: string; message: string; action: () => void; }>({ isOpen: false, title: '', message: '', action: () => {} });

  const openConfirm = (title: string, message: string, action: () => void) => setConfirmState({ isOpen: true, title, message, action });
  const closeConfirm = () => setConfirmState(prev => ({ ...prev, isOpen: false }));

  const bulanAcuan = useMemo(() => new Date(), []);

  const jadwalBulanIni = useMemo(() => {
    const config = (data as any).piketConfig || {
      antrian: data.sales.map((s: any) => s.id),
      posisi: 0,
    };
    const tahun = bulanAcuan.getFullYear();
    const bulan = bulanAcuan.getMonth();
    const jumlahHari = new Date(tahun, bulan + 1, 0).getDate();

    const hasil: { tanggal: Date; sales: any }[] = [];
    let posisi = config.posisi || 0;
    const antrian = config.antrian || data.sales.map((s: any) => s.id);

    const isPagi = (row: any, tanggal: Date) => {
      const hariIndex = tanggal.getDay();
      const hariMap = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
      const shift = (row[hariMap[hariIndex]] || '').toUpperCase();
      return shift === 'P' || shift === 'L';
    };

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
  }, [bulanAcuan, data.sales, (data as any).piketConfig]);

  const handleShareGambar = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const res = await exportJadwalGambar({
      activeDay,
      harianData: localHarian as any,
      jadwalBulanIni,
      allPromotors: data.sales, // 👈 TAMBAHKAN BARIS INI
      format: 'png',
      shareIfPossible: true,
    });
    setIsExporting(false);
    if (res.ok) show(res.message);
    else show(res.message, true);
  };

  const dayData = localHarian[activeDay as keyof typeof localHarian] || {};
  const areas = Object.keys(dayData).sort((a, b) => {
    const order = ['LANTAI 1', 'LANTAI 2/AV', 'FREEZER'];
    return order.indexOf(a.toUpperCase()) - order.indexOf(b.toUpperCase());
  });

  const openMoveModal = (day: string, area: string, tugas: string, brandIndex: number) => {
    if (!isAdmin) { show('Hanya Admin yang bisa memindahkan brand', true); return; }
    const brand = localHarian[day as keyof typeof localHarian]?.[area]?.[tugas]?.[brandIndex];
    if (!brand) return;
    setEditHarian({ day, area, tugas, brandIndex, brand });
    setMoveModalOpen(true);
  };

  const handleMove = async (targetTugas: string) => {
    if (!editHarian || !isAdmin) return;
    const { day, area, tugas, brandIndex, brand } = editHarian;
    if (tugas === targetTugas) { setMoveModalOpen(false); return; }

    const newHarian = JSON.parse(JSON.stringify(localHarian));
    newHarian[day as keyof typeof localHarian][area][tugas].splice(brandIndex, 1);
    if (!newHarian[day as keyof typeof localHarian][area][targetTugas]) {
      newHarian[day as keyof typeof localHarian][area][targetTugas] = [];
    }
    newHarian[day as keyof typeof localHarian][area][targetTugas].push(brand);

    setLocalHarian(newHarian);
    setMoveModalOpen(false);
    show(`${brand} dipindah ke ${targetTugas}`);

    const ok = await saveData({ harian: newHarian });
    if (!ok) {
      show('Gagal menyimpan ke database', true);
      setLocalHarian(data.harian);
    }
  };

  const removeBrand = async (day: string, area: string, tugas: string, brandIndex: number, ev: React.MouseEvent) => {
    ev.stopPropagation();
    if (!isAdmin) { show('Hanya Admin yang bisa menghapus brand', true); return; }
    const brand = localHarian[day as keyof typeof localHarian]?.[area]?.[tugas]?.[brandIndex];
    if (!brand) return;

    openConfirm('Hapus Brand', `Apakah Anda yakin ingin menghapus brand "${brand}" dari tugas ${tugas}?`, async () => {
      const newHarian = JSON.parse(JSON.stringify(localHarian));
      newHarian[day as keyof typeof localHarian][area][tugas].splice(brandIndex, 1);

      setLocalHarian(newHarian);
      show(`${brand} dihapus`);

      const ok = await saveData({ harian: newHarian });
      if (!ok) {
        show('Gagal menghapus di database', true);
        setLocalHarian(data.harian);
      }
      closeConfirm();
    });
  };

  const openAddModal = (day: string, area: string, tugas: string) => {
    if (!isAdmin) { show('Hanya Admin yang bisa menambah brand', true); return; }
    setAddTarget({ day, area, tugas });
    setAddModalOpen(true);
  };

  const handleAddBrand = async (brand: string) => {
    if (!addTarget || !isAdmin) return;
    const { day, area, tugas } = addTarget;

    const existing = localHarian[day as keyof typeof localHarian]?.[area]?.[tugas] || [];
    if (existing.includes(brand)) { show('Brand sudah ada di tugas ini', true); return; }

    const newHarian = JSON.parse(JSON.stringify(localHarian));
    if (!newHarian[day as keyof typeof localHarian][area][tugas]) {
      newHarian[day as keyof typeof localHarian][area][tugas] = [];
    }
    newHarian[day as keyof typeof localHarian][area][tugas].push(brand);

    setLocalHarian(newHarian);
    setAddModalOpen(false);
    show(`${brand} ditambahkan`);

    const ok = await saveData({ harian: newHarian });
    if (!ok) {
      show('Gagal menambahkan ke database', true);
      setLocalHarian(data.harian);
    }
  };

  const allBrands = Array.from(new Set([
    ...data.sales.map(s => s.brand.toUpperCase()),
    ...Object.keys(data.colors).map(b => b.toUpperCase())
  ])).sort();

  const sortTugas = (keys: string[]) => {
    const order = ['MENYAPU', 'MENGEPEL', 'CLEAN BRAND NON PROMOTOR + TANGGA', 'GENERAL CLEANING (SETELAH PIKET)'];
    return [...keys].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  };

  const renderBrandChips = (brands: string[], day: string, area: string, tugas: string) => {
    const canAdd = isAdmin && tugas !== 'GENERAL CLEANING (SETELAH PIKET)';
    if (!brands || brands.length === 0) {
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#94a3b8' }}>—</span>
          {canAdd && (
            <button
              type="button"
              onClick={() => openAddModal(day, area, tugas)}
              style={{
                fontSize: '0.72rem',
                padding: '5px 12px',
                borderRadius: '999px',
                border: '1px dashed #94a3b8',
                background: '#ffffff',
                cursor: 'pointer',
                color: '#334155',
                fontWeight: 700
              }}
            >
              + Brand
            </button>
          )}
        </div>
      );
    }

    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '7px' }}>
        {brands.map((b, bi) => {
          const baseColor = data.colors[b.toUpperCase()] || '#3b82f6';

          return (
            <span
              key={bi}
              onClick={() => openMoveModal(day, area, tugas, bi)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: isDesktop ? '5px 12px' : '4px 10px',
                borderRadius: '999px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                color: '#0f172a',
                fontSize: isDesktop ? '0.76rem' : '0.72rem',
                fontWeight: 800,
                cursor: isAdmin ? 'pointer' : 'default',
                boxShadow: '0 2px 6px rgba(15, 23, 42, 0.03)'
              }}
            >
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: baseColor,
                  flexShrink: 0
                }}
              />
              <span>{b}</span>
              {isAdmin && (
                <span
                  onClick={(e) => removeBrand(day, area, tugas, bi, e)}
                  style={{
                    marginLeft: '2px',
                    color: '#64748b',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    lineHeight: 1
                  }}
                >
                  ✕
                </span>
              )}
            </span>
          );
        })}
        {canAdd && (
          <button
            type="button"
            onClick={() => openAddModal(day, area, tugas)}
            style={{
              fontSize: '0.72rem',
              padding: isDesktop ? '5px 12px' : '4px 10px',
              borderRadius: '999px',
              border: '1px dashed #94a3b8',
              background: '#ffffff',
              cursor: 'pointer',
              color: '#334155',
              fontWeight: 700
            }}
          >
            + Brand
          </button>
        )}
      </div>
    );
  };

  const isWeekend = activeDay === 'sabtu' || activeDay === 'minggu';

  const areaAccentMap: Record<string, { badgeBg: string; badgeText: string; badgeBorder: string; accentBar: string }> = {
    'LANTAI 1': {
      badgeBg: '#eff6ff',
      badgeText: '#1d4ed8',
      badgeBorder: '#bfdbfe',
      accentBar: 'linear-gradient(90deg, #2563eb, #0284c7)'
    },
    'LANTAI 2/AV': {
      badgeBg: '#f5f3ff',
      badgeText: '#6d28d9',
      badgeBorder: '#ddd6fe',
      accentBar: 'linear-gradient(90deg, #4f46e5, #0284c7)'
    },
    'FREEZER': {
      badgeBg: '#ecfeff',
      badgeText: '#0e7490',
      badgeBorder: '#a5f3fc',
      accentBar: 'linear-gradient(90deg, #0284c7, #10b981)'
    }
  };

  return (
    <section>
      <div style={isDesktop ? { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '22px' } : { marginBottom: '16px' }}>
        <div>
          <h2 style={{ fontSize: isDesktop ? '1.75rem' : '1.45rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.025em', margin: 0 }}>
            Jadwal Piket Harian
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: isDesktop ? '0.88rem' : '0.8rem', color: '#64748b' }}>
            {isWeekend ? 'Akhir pekan · Termasuk General Cleaning setelah piket harian' : 'Penanggung jawab brand per area & tugas'}
          </p>
        </div>

        <div style={isDesktop ? { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } : { display: 'flex', alignItems: 'center', gap: '8px', marginTop: '14px' }}>
          <button
            type="button"
            onClick={handleShareGambar}
            disabled={isExporting}
            style={{
              padding: isDesktop ? '10px 15px' : '10px 13px',
              borderRadius: '14px',
              border: 'none',
              background: 'linear-gradient(135deg, #2563eb, #0284c7)',
              color: '#ffffff',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.2)',
              whiteSpace: 'nowrap',
              flexShrink: 0
            }}
          >
            {isExporting ? 'Memproses...' : '↗ Share Gambar'}
          </button>

          <div style={{ position: 'relative', width: isDesktop ? '175px' : '100%', flex: isDesktop ? undefined : 1 }}>
            <select
              value={activeDay}
              onChange={(e) => setActiveDay(e.target.value)}
              className="admin-input"
              style={{
                width: '100%',
                padding: '10px 34px 10px 14px',
                fontSize: '0.85rem',
                fontWeight: 700,
                color: '#0f172a',
                appearance: 'none',
                background: '#ffffff',
                cursor: 'pointer',
                borderRadius: '14px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 4px 14px rgba(15, 23, 42, 0.05)'
              }}
            >
              {HARI_ORDER.map(day => (<option key={day} value={day}>{HARI_LABELS[day]}</option>))}
            </select>
            <div style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#64748b' }}>
              <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
            </div>
          </div>
        </div>
      </div>

      {areas.length === 0 ? (
        <div className="card-glass" style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>Belum ada data untuk hari ini.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: isDesktop ? '18px' : '14px' }}>
          {areas.map(area => {
            const tugasMap = dayData[area] || {};
            const tugasKeys = sortTugas(Object.keys(tugasMap)).filter(tugas => !(tugas.includes('GENERAL CLEANING') && !isWeekend));
            if (tugasKeys.length === 0) return null;

            const accent = areaAccentMap[area.toUpperCase()] || {
              badgeBg: '#eff6ff',
              badgeText: '#1d4ed8',
              badgeBorder: '#bfdbfe',
              accentBar: 'linear-gradient(90deg, #2563eb, #0284c7)'
            };
            const totalBrandCount = tugasKeys.reduce((acc, t) => acc + ((tugasMap[t] || []).length), 0);

            return (
              <div
                key={area}
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  borderRadius: '20px',
                  background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 10px 28px rgba(15, 23, 42, 0.06)'
                }}
              >
                <div style={{ height: '4px', width: '100%', background: accent.accentBar }} />

                <div style={{ padding: isDesktop ? '18px 22px 22px' : '14px 14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: isDesktop ? '0.82rem' : '0.76rem',
                          fontWeight: 800,
                          color: accent.badgeText,
                          background: accent.badgeBg,
                          border: `1px solid ${accent.badgeBorder}`,
                          padding: '5px 12px',
                          borderRadius: '10px',
                          letterSpacing: '0.04em'
                        }}
                      >
                        {area}
                      </span>
                      <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#64748b' }}>
                        {tugasKeys.length} Tugas
                      </span>
                    </div>

                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        color: '#1e293b',
                        background: '#f1f5f9',
                        border: '1px solid #e2e8f0',
                        padding: '4px 11px',
                        borderRadius: '999px',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {totalBrandCount} Brand
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {tugasKeys.map(tugas => {
                      const brands = tugasMap[tugas] || [];
                      const isGeneralCleaning = tugas.includes('GENERAL CLEANING');
                      return (
                        <div
                          key={tugas}
                          style={
                            isDesktop
                              ? {
                                  display: 'grid',
                                  gridTemplateColumns: '275px 1fr',
                                  alignItems: 'center',
                                  gap: '16px',
                                  padding: '12px 16px',
                                  borderRadius: '14px',
                                  background: '#ffffff',
                                  border: '1px solid #e2e8f0',
                                  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
                                }
                              : {
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '8px',
                                  padding: '11px 13px',
                                  borderRadius: '14px',
                                  background: '#ffffff',
                                  border: '1px solid #e2e8f0',
                                  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
                                }
                          }
                        >
                          <div style={{ fontSize: isDesktop ? '0.82rem' : '0.78rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.4 }}>
                            {tugas}
                          </div>
                          <div>
                            {isGeneralCleaning ? (
                              <span style={{ fontSize: '0.76rem', color: '#047857', background: '#d1fae5', padding: '5px 12px', borderRadius: '10px', fontWeight: 700, display: 'inline-block' }}>
                                Semua Promotor Shift Pagi
                              </span>
                            ) : (
                              renderBrandChips(brands, activeDay, area, tugas)
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div
        style={{
          padding: isDesktop ? '16px 20px' : '14px 16px',
          borderRadius: '16px',
          marginTop: '18px',
          borderLeft: '4px solid #10b981',
          background: 'linear-gradient(135deg, #ffffff 0%, #ecfdf5 100%)',
          borderTop: '1px solid #d1fae5',
          borderRight: '1px solid #d1fae5',
          borderBottom: '1px solid #d1fae5',
          boxShadow: '0 6px 18px rgba(15, 23, 42, 0.04)'
        }}
      >
        <h3 style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: '#059669' }}>🧹</span> General Cleaning
        </h3>
        <p style={{ fontSize: '0.8rem', color: '#475569', margin: 0 }}>
          <strong>HARI SABTU & MINGGU:</strong> GENERAL CLEANING WAJIB UNTUK SEMUA YANG SHIFT PAGI (SETELAH PIKET HARIAN SELESAI).
        </p>
      </div>

      {moveModalOpen && editHarian && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setMoveModalOpen(false)}>
          <div className="modal-content">
            <h3>➡️ Pindahkan Brand</h3>
            <p className="sub">Pindahkan <strong>{editHarian.brand}</strong> dari tugas {editHarian.tugas}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
              {TUGAS_OPTIONS.map(opt => (
                <button key={opt} className={`tugas-option-btn ${opt === editHarian.tugas ? 'active' : ''}`} onClick={() => handleMove(opt)} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', background: opt === editHarian.tugas ? '#f8fafc' : 'white', cursor: 'pointer', fontWeight: 600 }}>
                  <span>{opt}</span>
                  {opt === editHarian.tugas && <span style={{ fontSize: '0.65rem', background: '#e2e8f0', padding: '2px 6px', borderRadius: '10px' }}>SAAT INI</span>}
                </button>
              ))}
            </div>
            <button className="btn-modern btn-outline" style={{ width: '100%' }} onClick={() => setMoveModalOpen(false)}>Batal</button>
          </div>
        </div>
      )}

      {addModalOpen && addTarget && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setAddModalOpen(false)}>
          <div className="modal-content">
            <h3>➕ Tambah Brand</h3>
            <p className="sub">Area: {addTarget.area} · Tugas: {addTarget.tugas}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', maxHeight: '240px', overflowY: 'auto', marginBottom: '16px' }}>
              {allBrands.map(b => {
                const baseColor = data.colors[b] || '#3b82f6';
                const style = getBrightStyle(baseColor);
                const isExist = (localHarian[addTarget.day as keyof typeof localHarian]?.[addTarget.area]?.[addTarget.tugas] || []).includes(b);
                return (
                  <button key={b} onClick={() => handleAddBrand(b)} disabled={isExist} style={{ padding: '6px 14px', borderRadius: '20px', fontWeight: 700, fontSize: '0.8rem', background: isExist ? '#e2e8f0' : style.background, color: isExist ? '#94a3b8' : style.color, border: 'none', cursor: isExist ? 'not-allowed' : 'pointer' }}>
                    {b} {isExist && '✓'}
                  </button>
                );
              })}
            </div>
            <button className="btn-modern btn-outline" style={{ width: '100%' }} onClick={() => setAddModalOpen(false)}>Batal</button>
          </div>
        </div>
      )}

      <ConfirmModal isOpen={confirmState.isOpen} title={confirmState.title} message={confirmState.message} onConfirm={confirmState.action} onCancel={closeConfirm} isDanger={true} />
    </section>
  );
}