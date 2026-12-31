import React, { useState } from 'react';
import { Download, FileText, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { GlobalProfile, ModulAjar, Project } from '../../types/app';
import { MODEL_PEMBELAJARAN_OPTIONS } from '../../data/constants';
import { uid } from '../../utils/storage';
import { generateModulAjarWithAi } from '../../services/geminiService';
import { exportModulAjarDocx } from '../../services/docxService';

interface ModulAjarModuleProps {
  profile: GlobalProfile;
  project: Project;
  onUpdateProject: (patch: Partial<Project>) => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const ModulAjarModule: React.FC<ModulAjarModuleProps> = ({
  profile,
  project,
  onUpdateProject,
  notify,
}) => {
  const [selectedTpId, setSelectedTpId] = useState(project.atp[0]?.id || '');
  const [modelPembelajaran, setModelPembelajaran] = useState(MODEL_PEMBELAJARAN_OPTIONS[0]);
  const [saranaMedia, setSaranaMedia] = useState('');
  const [jumlahPertemuan, setJumlahPertemuan] = useState(2);
  const [generating, setGenerating] = useState(false);
  const [activeModulId, setActiveModulId] = useState<string | null>(project.modulAjar[0]?.id || null);

  const activeModul = project.modulAjar.find((m) => m.id === activeModulId) || project.modulAjar[0] || null;

  const handleGenerate = async () => {
    const tp = project.atp.find((t) => t.id === selectedTpId);
    if (!tp) {
      notify('error', 'Pilih satu Tujuan Pembelajaran (TP) terlebih dahulu.');
      return;
    }
    const cp = project.cps.find((c) => c.id === tp.cpId);
    setGenerating(true);
    try {
      const modul = await generateModulAjarWithAi(profile, project, tp, cp, {
        modelPembelajaran,
        saranaMedia,
        jumlahPertemuan,
      });
      onUpdateProject({ modulAjar: [modul, ...project.modulAjar] });
      setActiveModulId(modul.id);
      notify('success', `Modul Ajar "${modul.judul}" berhasil disusun!`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyusun Modul Ajar.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateManual = () => {
    const tp = project.atp.find((t) => t.id === selectedTpId) || project.atp[0];
    const modul: ModulAjar = {
      id: uid('mod'),
      tpId: tp?.id || '',
      judul: tp ? `Modul Ajar ${project.mapel}: ${tp.materiPokok}` : `Modul Ajar ${project.mapel} Baru`,
      modelPembelajaran,
      saranaMedia: saranaMedia || 'Buku paket, papan tulis, LKPD',
      jumlahPertemuan,
      infoUmum: {
        kompetensiAwal: 'Peserta didik telah memahami materi prasyarat sebelumnya.',
        profilPelajarPancasila: tp?.dimensiP3.join(', ') || 'Bernalar Kritis, Mandiri',
        targetPesertaDidik: 'Peserta didik reguler.',
        saranaPrasarana: saranaMedia || 'Buku teks, papan tulis, LKPD.',
        modelPembelajaran,
      },
      komponenInti: {
        tujuanPembelajaran: tp?.tujuan || 'Tuliskan tujuan pembelajaran di sini...',
        pemahamanBermakna: 'Tuliskan pemahaman bermakna di sini...',
        pertanyaanPemantik: '1. Tuliskan pertanyaan pemantik...',
      },
      kegiatan: Array.from({ length: jumlahPertemuan }, (_, idx) => ({
        pertemuanKe: idx + 1,
        alokasiMenit: `${project.jpPerPertemuan} JP`,
        pendahuluan: 'Salam, doa, presensi, apersepsi, penyampaian tujuan pembelajaran.',
        inti: `Langkah kegiatan inti sesuai sintaks ${modelPembelajaran}...`,
        penutup: 'Refleksi peserta didik, kesimpulan bersama, doa penutup.',
      })),
      asesmenSingkat: {
        diagnostik: 'Pertanyaan pemantik lisan di awal pertemuan.',
        formatif: 'Observasi keaktifan dan hasil LKPD.',
        sumatif: 'Tes tertulis di akhir lingkup materi.',
      },
      ringkasanMateri: 'Tuliskan ringkasan materi untuk peserta didik di sini...',
      lkpd: {
        judul: tp ? `LKPD: ${tp.materiPokok}` : 'LKPD Peserta Didik',
        petunjuk: '1. Bacalah petunjuk dengan cermat.\n2. Kerjakan secara berkelompok/mandiri.',
        aktivitas: 'Tuliskan langkah aktivitas atau soal LKPD di sini...',
      },
      updatedAt: new Date().toISOString(),
    };
    onUpdateProject({ modulAjar: [modul, ...project.modulAjar] });
    setActiveModulId(modul.id);
    notify('success', 'Template Modul Ajar manual berhasil dibuat! Silakan edit sesuai kebutuhan.');
  };

  const handleUpdateModul = (id: string, updater: (m: ModulAjar) => ModulAjar) => {
    onUpdateProject({
      modulAjar: project.modulAjar.map((m) => (m.id === id ? updater(m) : m)),
    });
  };

  const handleDeleteModul = (id: string) => {
    const next = project.modulAjar.filter((m) => m.id !== id);
    onUpdateProject({ modulAjar: next });
    setActiveModulId(next[0]?.id || null);
    notify('info', 'Modul ajar dihapus.');
  };

  const handleExport = async (modul: ModulAjar) => {
    try {
      await exportModulAjarDocx(profile, project, modul);
      notify('success', 'File Modul Ajar (.docx) berhasil diunduh!');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal ekspor Modul Ajar.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">Modul 5</span>
        <h2 className="text-2xl font-bold text-slate-900">Modul Ajar &amp; LKPD</h2>
        <p className="text-sm text-slate-500">
          Tarik data otomatis dari TP pilihan, susun dengan sintaks model pembelajaran, lalu edit &amp; unduh ke Word (.docx).
        </p>
      </div>

      {/* Generator Card */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 mb-1">Pilih Tujuan Pembelajaran (TP)</label>
          <select
            value={selectedTpId}
            onChange={(e) => setSelectedTpId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            {project.atp.length === 0 && <option value="">-- Belum ada TP --</option>}
            {project.atp.map((tp) => (
              <option key={tp.id} value={tp.id}>
                {tp.kode} — {tp.materiPokok} ({tp.jp} JP)
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Model Pembelajaran</label>
          <select
            value={modelPembelajaran}
            onChange={(e) => setModelPembelajaran(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            {MODEL_PEMBELAJARAN_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Jumlah Pertemuan</label>
          <input
            type="number"
            min={1}
            max={10}
            value={jumlahPertemuan}
            onChange={(e) => setJumlahPertemuan(Math.max(1, Number(e.target.value) || 1))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <div className="md:col-span-2 lg:col-span-3">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Sarana / Media Belajar Lokal (Opsional)
          </label>
          <input
            type="text"
            value={saranaMedia}
            onChange={(e) => setSaranaMedia(e.target.value)}
            placeholder="mis: Benda di lingkungan sekolah, karton, spidol, HP guru, LKPD cetak..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <div className="flex items-end gap-2">
          <button
            onClick={handleGenerate}
            disabled={generating || !project.atp.length}
            className="btn-glow-teal flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl disabled:opacity-50 text-white text-xs sm:text-sm font-semibold"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? 'Menyusun...' : 'Generate AI'}
          </button>
          <button
            type="button"
            onClick={handleCreateManual}
            title="Buat template Modul Ajar manual tanpa API Key"
            className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-300/30 text-cyan-100 text-xs font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" /> Manual
          </button>
        </div>
      </section>

      {/* Daftar & Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 space-y-2">
          <h3 className="text-xs font-bold uppercase text-slate-500 px-1">Arsip Modul Ajar ({project.modulAjar.length})</h3>
          {project.modulAjar.length === 0 ? (
            <div className="p-5 rounded-2xl border-2 border-dashed border-slate-200 text-center text-xs text-slate-400">
              Belum ada modul ajar tersimpan.
            </div>
          ) : (
            project.modulAjar.map((m) => (
              <div
                key={m.id}
                onClick={() => setActiveModulId(m.id)}
                className={`cursor-pointer p-3.5 rounded-xl border transition ${
                  activeModul?.id === m.id
                    ? 'bg-brand-50 border-brand-400 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-slate-900 text-xs leading-snug">{m.judul}</p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteModul(m.id);
                    }}
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">{m.modelPembelajaran} • {m.jumlahPertemuan} pertemuan</p>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-3">
          {!activeModul ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-500">Pilih atau generate Modul Ajar untuk melihat &amp; mengedit isinya.</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <input
                  value={activeModul.judul}
                  onChange={(e) =>
                    handleUpdateModul(activeModul.id, (m) => ({ ...m, judul: e.target.value }))
                  }
                  className="flex-1 min-w-[220px] font-bold text-lg text-slate-900 px-2 py-1 rounded border border-transparent hover:border-slate-300 focus:border-brand-500 outline-none"
                />
                <button
                  onClick={() => handleExport(activeModul)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                >
                  <Download className="w-4 h-4" /> Export (.docx)
                </button>
              </div>

              {/* Informasi Umum */}
              <div className="space-y-2">
                <h4 className="font-bold text-brand-900 text-sm bg-blue-50 px-3 py-1.5 rounded-lg">A. Informasi Umum</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      ['kompetensiAwal', 'Kompetensi Awal'],
                      ['profilPelajarPancasila', 'Profil Pelajar Pancasila'],
                      ['targetPesertaDidik', 'Target Peserta Didik'],
                      ['saranaPrasarana', 'Sarana & Prasarana'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">{label}</label>
                      <textarea
                        rows={2}
                        value={activeModul.infoUmum[key]}
                        onChange={(e) =>
                          handleUpdateModul(activeModul.id, (m) => ({
                            ...m,
                            infoUmum: { ...m.infoUmum, [key]: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Komponen Inti */}
              <div className="space-y-2">
                <h4 className="font-bold text-brand-900 text-sm bg-blue-50 px-3 py-1.5 rounded-lg">B. Komponen Inti</h4>
                {(
                  [
                    ['tujuanPembelajaran', 'Tujuan Pembelajaran'],
                    ['pemahamanBermakna', 'Pemahaman Bermakna'],
                    ['pertanyaanPemantik', 'Pertanyaan Pemantik'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key}>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">{label}</label>
                    <textarea
                      rows={2}
                      value={activeModul.komponenInti[key]}
                      onChange={(e) =>
                        handleUpdateModul(activeModul.id, (m) => ({
                          ...m,
                          komponenInti: { ...m.komponenInti, [key]: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>
                ))}
              </div>

              {/* Kegiatan */}
              <div className="space-y-3">
                <h4 className="font-bold text-brand-900 text-sm bg-blue-50 px-3 py-1.5 rounded-lg">C. Kegiatan Pembelajaran</h4>
                {activeModul.kegiatan.map((k, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-slate-800">Pertemuan Ke-{k.pertemuanKe}</span>
                      <span className="text-[11px] text-slate-500 font-medium">{k.alokasiMenit}</span>
                    </div>
                    {(['pendahuluan', 'inti', 'penutup'] as const).map((phase) => (
                      <div key={phase}>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">{phase}</label>
                        <textarea
                          rows={phase === 'inti' ? 4 : 2}
                          value={k[phase]}
                          onChange={(e) =>
                            handleUpdateModul(activeModul.id, (m) => {
                              const next = [...m.kegiatan];
                              next[idx] = { ...next[idx], [phase]: e.target.value };
                              return { ...m, kegiatan: next };
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {/* Materi & LKPD */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="font-bold text-brand-900 text-sm bg-emerald-50 text-emerald-900 px-3 py-1.5 rounded-lg">
                    E. Ringkasan Materi
                  </h4>
                  <textarea
                    rows={6}
                    value={activeModul.ringkasanMateri}
                    onChange={(e) =>
                      handleUpdateModul(activeModul.id, (m) => ({ ...m, ringkasanMateri: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <div className="space-y-2">
                  <h4 className="font-bold text-emerald-900 text-sm bg-emerald-50 px-3 py-1.5 rounded-lg">
                    F. LKPD Siap Cetak
                  </h4>
                  <input
                    value={activeModul.lkpd.judul}
                    onChange={(e) =>
                      handleUpdateModul(activeModul.id, (m) => ({
                        ...m,
                        lkpd: { ...m.lkpd, judul: e.target.value },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold"
                    placeholder="Judul LKPD"
                  />
                  <textarea
                    rows={2}
                    value={activeModul.lkpd.petunjuk}
                    onChange={(e) =>
                      handleUpdateModul(activeModul.id, (m) => ({
                        ...m,
                        lkpd: { ...m.lkpd, petunjuk: e.target.value },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    placeholder="Petunjuk pengerjaan..."
                  />
                  <textarea
                    rows={3}
                    value={activeModul.lkpd.aktivitas}
                    onChange={(e) =>
                      handleUpdateModul(activeModul.id, (m) => ({
                        ...m,
                        lkpd: { ...m.lkpd, aktivitas: e.target.value },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    placeholder="Aktivitas / soal LKPD..."
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
