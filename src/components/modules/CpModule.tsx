import React, { useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  Rocket,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Wand2,
} from 'lucide-react';
import { CPItem, GlobalProfile, NavTab, Project } from '../../types/app';
import { MODEL_PEMBELAJARAN_OPTIONS } from '../../data/constants';
import { uid } from '../../utils/storage';
import { getEffectiveJP, autoDistributePromes } from '../../utils/calendar';
import {
  FullPipelineResult,
  generateAtpFromCp,
  PipelineProgress,
  PipelineScope,
  runFullPipelineGeneration,
} from '../../services/geminiService';
import { exportAtpDocx, exportPromesDocx, exportProtaDocx } from '../../services/docxService';

interface CpModuleProps {
  profile: GlobalProfile;
  project: Project;
  onUpdateProject: (patch: Partial<Project>) => void;
  onNavigate: (tab: NavTab) => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const CpModule: React.FC<CpModuleProps> = ({
  profile,
  project,
  onUpdateProject,
  onNavigate,
  notify,
}) => {
  const [elemen, setElemen] = useState('');
  const [teksCP, setTeksCP] = useState('');
  const [generating, setGenerating] = useState(false);

  // 1-Click Full Pipeline State
  const [pipelineOpen, setPipelineOpen] = useState(true);
  const [runningAll, setRunningAll] = useState(false);
  const [scope, setScope] = useState<PipelineScope>('all');
  const [modelPembelajaran, setModelPembelajaran] = useState(MODEL_PEMBELAJARAN_OPTIONS[0]);
  const [jumlahPertemuan, setJumlahPertemuan] = useState(2);
  const [saranaMedia, setSaranaMedia] = useState('');
  const [includeAssessment, setIncludeAssessment] = useState(true);
  const [jenisAsesmen, setJenisAsesmen] = useState<'formatif' | 'sumatif'>('formatif');
  const [reuseExistingAtp, setReuseExistingAtp] = useState(false);
  const [progress, setProgress] = useState<PipelineProgress | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [result, setResult] = useState<FullPipelineResult | null>(null);
  const [downloadingPack, setDownloadingPack] = useState(false);
  const stopFlagRef = useRef(false);

  const handleAddCp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!elemen.trim() || !teksCP.trim()) return;
    const item: CPItem = { id: uid('cp'), elemen: elemen.trim(), teksCP: teksCP.trim() };
    onUpdateProject({ cps: [...project.cps, item] });
    setElemen('');
    setTeksCP('');
    notify('success', `Elemen CP "${item.elemen}" ditambahkan.`);
  };

  const handleUpdateCp = (id: string, patch: Partial<CPItem>) => {
    onUpdateProject({
      cps: project.cps.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const handleDeleteCp = (id: string) => {
    onUpdateProject({ cps: project.cps.filter((c) => c.id !== id) });
    notify('info', 'Elemen CP dihapus.');
  };

  const handleGenerateAtp = async () => {
    if (!project.cps.length) {
      notify('error', 'Masukkan minimal 1 Elemen CP resmi terlebih dahulu.');
      return;
    }
    setGenerating(true);
    try {
      const targetSem1 = getEffectiveJP(project, 1);
      const targetSem2 = getEffectiveJP(project, 2);
      const generatedAtp = await generateAtpFromCp(profile, project, project.cps, targetSem1, targetSem2);
      const tempProj = { ...project, atp: generatedAtp };
      const promes1 = autoDistributePromes(tempProj, 1);
      const promes2 = autoDistributePromes({ ...tempProj, promes: promes1 }, 2);
      onUpdateProject({ atp: generatedAtp, promes: promes2 });
      notify('success', `Berhasil menyusun ${generatedAtp.length} TP, ATP & KKTP dari CP resmi!`);
      onNavigate('atp');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal generate ATP dengan AI.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRunFullPipeline = async () => {
    if (!project.cps.length) {
      notify('error', 'Masukkan minimal 1 Elemen CP resmi terlebih dahulu.');
      return;
    }
    stopFlagRef.current = false;
    setRunningAll(true);
    setResult(null);
    setLogs([]);
    setProgress({
      percent: 4,
      stage: 'Memulai Mode Kilat 1-Klik...',
      detail: 'Menyiapkan koneksi AI dan konteks Capaian Pembelajaran...',
    });

    try {
      const res = await runFullPipelineGeneration(
        profile,
        project,
        {
          scope,
          modelPembelajaran,
          jumlahPertemuan,
          saranaMedia,
          includeAssessment,
          jenisAsesmen,
          reuseExistingAtp: reuseExistingAtp && project.atp.length > 0,
        },
        {
          onProgress: (p) => {
            setProgress(p);
            if (p.log) {
              setLogs((prev) => [...prev, p.log!]);
            }
          },
          onProjectPatch: (patch) => {
            onUpdateProject(patch);
          },
          shouldStop: () => stopFlagRef.current,
        }
      );

      setResult(res);
      if (res.stopped) {
        notify('info', `Proses dihentikan. Data yang sudah selesai (${res.atpCount} TP, ${res.modulCount} Modul, ${res.asesmenCount} Asesmen) tetap tersimpan.`);
      } else if (res.errors.length > 0) {
        notify('info', `Selesai dengan ${res.errors.length} catatan dilewati. Sebagian besar perangkat ajar sudah tersimpan!`);
      } else {
        notify('success', `Lengkap! ${res.atpCount} TP, Prota, Promes, ${res.modulCount} Modul Ajar & ${res.asesmenCount} Asesmen siap dipakai!`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat generate otomatis.';
      setLogs((prev) => [...prev, `❌ Gagal: ${msg}`]);
      notify('error', msg);
    } finally {
      setRunningAll(false);
    }
  };

  const handleStopPipeline = () => {
    stopFlagRef.current = true;
    setLogs((prev) => [...prev, '⏹ Meminta penghentian setelah tahap berjalan selesai...']);
  };

  const handleDownloadCorePack = async () => {
    if (!project.atp.length) return;
    setDownloadingPack(true);
    try {
      await exportAtpDocx(profile, project);
      await exportProtaDocx(profile, project);
      await exportPromesDocx(profile, project, 1);
      await exportPromesDocx(profile, project, 2);
      notify('success', 'Paket ATP, Prota, Promes Sem 1 & Sem 2 (.docx) berhasil diunduh!');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengunduh paket .docx.');
    } finally {
      setDownloadingPack(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">Modul 1</span>
          <h2 className="text-2xl font-bold text-slate-900">Capaian Pembelajaran (CP)</h2>
          <p className="text-sm text-slate-500">
            {project.mapel} • Kelas {project.kelas} (Fase {project.fase}) • Tahun Ajaran {project.tahunAjaran}
          </p>
        </div>
        <button
          onClick={handleGenerateAtp}
          disabled={generating || runningAll || project.cps.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-cyan-300/30 disabled:opacity-50 text-cyan-100 font-semibold text-xs sm:text-sm shadow transition"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {generating ? 'Menyusun ATP...' : 'Generate ATP Saja'}
        </button>
      </div>

      {/* MODE KILAT: 1 KLIK GENERATE SEMUA PERANGKAT AJAR */}
      <section className="glass-hero rounded-2xl p-5 sm:p-6 text-white space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-400/20 border border-cyan-300/40 flex items-center justify-center shrink-0">
              <Rocket className="w-5 h-5 text-cyan-200" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-base sm:text-lg text-white">
                  Mode Kilat: 1 Klik Generate Semua Perangkat Ajar
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-200">
                  Otomatis Penuh
                </span>
              </div>
              <p className="text-xs text-cyan-100/80 mt-0.5">
                Cukup isi CP resmi di bawah lalu klik 1 tombol: <strong>ATP &amp; KKTP → Prota → Promes → Modul Ajar &amp; LKPD → Asesmen &amp; Soal</strong> langsung tersusun &amp; tersimpan otomatis bertahap!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPipelineOpen((v) => !v)}
            className="text-xs font-semibold text-cyan-200 hover:text-white underline self-start sm:self-center shrink-0"
          >
            {pipelineOpen ? 'Sembunyikan Opsi' : 'Tampilkan Opsi'}
          </button>
        </div>

        {pipelineOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-semibold text-cyan-100/80 mb-1">Cakupan Modul &amp; Soal</label>
              <select
                disabled={runningAll}
                value={scope}
                onChange={(e) => setScope(e.target.value as PipelineScope)}
                className="w-full px-3 py-2 rounded-lg text-xs"
              >
                <option value="all">Semua TP (Lengkap 1 Tahun)</option>
                <option value="sem1">Semester 1 Saja (Lebih Cepat)</option>
                <option value="first1">1 TP Pertama Saja (Uji Cepat &amp; Hemat)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-cyan-100/80 mb-1">Model Pembelajaran</label>
              <select
                disabled={runningAll}
                value={modelPembelajaran}
                onChange={(e) => setModelPembelajaran(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs"
              >
                {MODEL_PEMBELAJARAN_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-cyan-100/80 mb-1">Pertemuan / Modul &amp; Jenis Soal</label>
              <div className="flex gap-2">
                <input
                  disabled={runningAll}
                  type="number"
                  min={1}
                  max={8}
                  value={jumlahPertemuan}
                  onChange={(e) => setJumlahPertemuan(Math.max(1, Number(e.target.value) || 1))}
                  className="w-20 px-2.5 py-2 rounded-lg text-xs text-center"
                  title="Jumlah Pertemuan"
                />
                <select
                  disabled={runningAll}
                  value={jenisAsesmen}
                  onChange={(e) => setJenisAsesmen(e.target.value as 'formatif' | 'sumatif')}
                  className="flex-1 px-2.5 py-2 rounded-lg text-xs"
                >
                  <option value="formatif">Formatif</option>
                  <option value="sumatif">Sumatif</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-cyan-100/80 mb-1">Sarana / Media Lokal (Opsional)</label>
              <input
                disabled={runningAll}
                type="text"
                value={saranaMedia}
                onChange={(e) => setSaranaMedia(e.target.value)}
                placeholder="mis: Buku paket, lingkungan sekolah, LKPD"
                className="w-full px-3 py-2 rounded-lg text-xs"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4 text-xs text-cyan-100">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={runningAll}
                    checked={includeAssessment}
                    onChange={(e) => setIncludeAssessment(e.target.checked)}
                    className="rounded accent-emerald-400"
                  />
                  <span>Sertakan Kisi-Kisi &amp; Paket Soal</span>
                </label>
                {project.atp.length > 0 && (
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={runningAll}
                      checked={reuseExistingAtp}
                      onChange={(e) => setReuseExistingAtp(e.target.checked)}
                      className="rounded accent-cyan-400"
                    />
                    <span>Gunakan {project.atp.length} TP/ATP yang sudah ada</span>
                  </label>
                )}
              </div>

              <div className="flex items-center gap-2">
                {runningAll ? (
                  <button
                    type="button"
                    onClick={handleStopPipeline}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold shadow transition"
                  >
                    <Square className="w-4 h-4 fill-current" />
                    Hentikan
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRunFullPipeline}
                    disabled={generating || project.cps.length === 0}
                    className="btn-glow-teal inline-flex items-center gap-2 px-5 py-2.5 rounded-xl disabled:opacity-50 text-white text-sm font-bold transition"
                  >
                    <Wand2 className="w-4 h-4" />
                    Generate Semua Sekarang (1 Klik)
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Live Progress */}
        {(runningAll || progress) && (
          <div className="mt-3 p-4 rounded-xl bg-[#061624]/80 border border-cyan-300/25 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-cyan-100">
                {runningAll ? (
                  <Loader2 className="w-4 h-4 animate-spin text-cyan-300" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                )}
                <span>{progress?.stage}</span>
              </div>
              <span className="font-extrabold text-cyan-200">{progress?.percent ?? 0}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${progress?.percent ?? 0}%` }}
              />
            </div>
            {progress?.detail && <p className="text-xs text-slate-300">{progress.detail}</p>}

            {logs.length > 0 && (
              <div className="max-h-36 overflow-y-auto scrollbar-thin bg-[#04101a]/90 rounded-lg p-2.5 space-y-1 text-[11px] font-mono text-cyan-100/85 border border-slate-700/60">
                {logs.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            )}

            {result && !runningAll && (
              <div className="pt-2 border-t border-cyan-300/15 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => onNavigate('atp')}
                    className="px-3 py-1.5 rounded-lg bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/40 text-xs font-semibold text-sky-100"
                  >
                    Lihat ATP ({result.atpCount})
                  </button>
                  <button
                    onClick={() => onNavigate('prota')}
                    className="px-3 py-1.5 rounded-lg bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/40 text-xs font-semibold text-sky-100"
                  >
                    Lihat Prota
                  </button>
                  <button
                    onClick={() => onNavigate('promes')}
                    className="px-3 py-1.5 rounded-lg bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/40 text-xs font-semibold text-sky-100"
                  >
                    Lihat Promes
                  </button>
                  <button
                    onClick={() => onNavigate('modul')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/40 text-xs font-semibold text-emerald-100"
                  >
                    Lihat Modul Ajar ({result.modulCount})
                  </button>
                  <button
                    onClick={() => onNavigate('asesmen')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/40 text-xs font-semibold text-emerald-100"
                  >
                    Lihat Asesmen ({result.asesmenCount})
                  </button>
                </div>
                <button
                  onClick={handleDownloadCorePack}
                  disabled={downloadingPack}
                  className="btn-glow-blue inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white"
                >
                  {downloadingPack ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  Unduh ATP + Prota + Promes (.docx)
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Anti-Halusinasi Notice */}
      <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Prinsip Anti-Halusinasi CP</p>
          <p className="text-xs text-emerald-800 mt-0.5">
            Tempelkan (paste) teks CP resmi dari dokumen BSKAP pemerintah. AI hanya bertugas memecah CP ini menjadi
            TP, ATP, KKTP, Modul Ajar, dan Soal — bukan mengarang CP baru.
          </p>
        </div>
      </div>

      {/* Form Tambah Elemen CP */}
      <form onSubmit={handleAddCp} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <Plus className="w-4 h-4 text-brand-700" /> Tambah Elemen CP Baru
        </h3>
        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Nama Elemen CP (contoh: Pemahaman IPAS, Keterampilan Proses, Menyimak)
            </label>
            <input
              type="text"
              required
              value={elemen}
              onChange={(e) => setElemen(e.target.value)}
              placeholder="Masukkan nama elemen CP..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Teks CP Resmi</label>
            <textarea
              required
              rows={4}
              value={teksCP}
              onChange={(e) => setTeksCP(e.target.value)}
              placeholder="Salin & tempel teks Capaian Pembelajaran resmi di sini..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm leading-relaxed"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="btn-glow-blue inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Tambah Elemen CP
          </button>
        </div>
      </form>

      {/* Daftar CP */}
      <div className="space-y-3">
        {project.cps.length === 0 ? (
          <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center">
            <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-500">Belum ada Elemen CP yang dimasukkan.</p>
          </div>
        ) : (
          project.cps.map((cp, idx) => (
            <div key={cp.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1">
                  <span className="px-2.5 py-1 rounded-lg bg-brand-100 text-brand-800 text-xs font-bold shrink-0">
                    Elemen {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={cp.elemen}
                    onChange={(e) => handleUpdateCp(cp.id, { elemen: e.target.value })}
                    className="flex-1 font-bold text-slate-900 text-sm px-2 py-1 rounded border border-transparent hover:border-slate-300 focus:border-brand-500 outline-none"
                  />
                </div>
                <button
                  onClick={() => handleDeleteCp(cp.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  title="Hapus elemen CP"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <textarea
                rows={4}
                value={cp.teksCP}
                onChange={(e) => handleUpdateCp(cp.id, { teksCP: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm leading-relaxed text-slate-700 bg-slate-50 focus:bg-white focus:border-brand-500 outline-none"
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
};
