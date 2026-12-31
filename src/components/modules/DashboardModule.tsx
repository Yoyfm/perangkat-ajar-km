import React, { useRef, useState } from 'react';
import {
  Copy,
  Download,
  FolderPlus,
  KeyRound,
  Loader2,
  School,
  Sparkles,
  Trash2,
  Upload,
  CheckCircle2,
  Image as ImageIcon,
  FolderOpen,
} from 'lucide-react';
import { GlobalProfile, NavTab, PaperSize, Project } from '../../types/app';
import { FASE_OPTIONS, GEMINI_MODELS, PAPER_SIZES_TWIPS } from '../../data/constants';
import { listAvailableModels, testGeminiConnection } from '../../services/geminiService';

interface DashboardModuleProps {
  profile: GlobalProfile;
  projects: Project[];
  activeProject: Project | null;
  onUpdateProfile: (patch: Partial<GlobalProfile>) => void;
  onCreateProject: (data: {
    name: string;
    mapel: string;
    kelas: string;
    fase: string;
    tahunAjaran: string;
    jpPerMinggu: number;
    jpPerPertemuan: number;
  }) => void;
  onSelectProject: (id: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onLoadDemo: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onNavigate: (tab: NavTab) => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  profile,
  projects,
  activeProject,
  onUpdateProfile,
  onCreateProject,
  onSelectProject,
  onDuplicateProject,
  onDeleteProject,
  onLoadDemo,
  onExportJson,
  onImportJson,
  onNavigate,
  notify,
}) => {
  const [testingApi, setTestingApi] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [fetchedGeminiModels, setFetchedGeminiModels] = useState<string[]>([]);
  const [fetchedOpenAiModels, setFetchedOpenAiModels] = useState<string[]>([]);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newProj, setNewProj] = useState({
    name: '',
    mapel: 'Matematika',
    kelas: '5',
    fase: 'C',
    tahunAjaran: '2026/2027',
    jpPerMinggu: 5,
    jpPerPertemuan: 2,
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const handleTestApi = async () => {
    setTestingApi(true);
    try {
      const msg = await testGeminiConnection(profile);
      notify('success', msg);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menguji koneksi API.');
    } finally {
      setTestingApi(false);
    }
  };

  const handleFetchModels = async () => {
    setLoadingModels(true);
    try {
      const models = await listAvailableModels(profile);
      if (!models.length) {
        notify('info', 'Tidak ada model yang ditemukan untuk API key ini.');
      } else if (profile.aiProvider === 'openai') {
        setFetchedOpenAiModels(models);
        const preferred =
          models.find((m) => m === 'deepseek-v4.1-flash-hemat') ||
          models.find((m) => m.includes('hemat')) ||
          models[0];
        onUpdateProfile({ customApiModel: preferred });
        notify('success', `Berhasil memuat ${models.length} model aktif! Otomatis pilih: ${preferred}`);
      } else {
        setFetchedGeminiModels(models);
        const preferred =
          models.find((m) => m.includes('flash') && !m.includes('image') && !m.includes('audio')) ||
          models[0];
        onUpdateProfile({ geminiModel: 'custom', customGeminiModel: preferred });
        notify('success', `Berhasil memuat ${models.length} model Gemini! Otomatis pilih: ${preferred}`);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat daftar model.');
    } finally {
      setLoadingModels(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('error', 'Ukuran logo maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Normalize any image (WebP/SVG/JPG/PNG) into a crisp 200x200 padded PNG for 100% Word compatibility
        const canvas = document.createElement('canvas');
        const size = 200;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, size, size);
          const scale = Math.min(size / img.width, size / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
          onUpdateProfile({ logoBase64: canvas.toDataURL('image/png') });
          notify('success', 'Logo sekolah berhasil diunggah & dioptimalkan untuk Word (.docx).');
        }
      };
      img.onerror = () => notify('error', 'File gambar tidak dapat dibaca.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newProj.name.trim() || `${newProj.mapel} - Kelas ${newProj.kelas}`;
    onCreateProject({ ...newProj, name: label });
    setShowNewForm(false);
    setNewProj({
      name: '',
      mapel: 'Matematika',
      kelas: '5',
      fase: 'C',
      tahunAjaran: '2026/2027',
      jpPerMinggu: 5,
      jpPerPertemuan: 2,
    });
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="glass-hero rounded-2xl text-white p-6 sm:p-7 relative overflow-hidden">
        <div className="absolute -bottom-10 left-1/4 right-1/4 h-20 bg-cyan-400/25 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-cyan-400/15 border border-cyan-300/35 text-cyan-100 px-3 py-1 rounded-full mb-3">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Kurikulum Merdeka • Rantai Data Terintegrasi
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Dashboard &amp; Pengaturan Perangkat Ajar</h2>
            <p className="text-sm text-cyan-100/80 mt-1.5 max-w-2xl leading-relaxed">
              Susun CP → ATP &amp; KKTP → Prota → Promes → Modul Ajar → Asesmen &amp; Nilai dalam satu alur terhubung.
              Semua tersimpan otomatis di browser Anda dan siap diekspor ke Word (.docx).
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              onClick={onLoadDemo}
              className="btn-glow-teal inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-semibold text-sm transition"
            >
              <Sparkles className="w-4 h-4" />
              Isi Contoh Data (Demo)
            </button>
          </div>
        </div>
      </div>

      {/* Workspace / Daftar Proyek */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-800 flex items-center justify-center">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Daftar Proyek Perangkat Ajar (Multi-Mapel)</h3>
              <p className="text-xs text-slate-500">Kelola banyak mata pelajaran atau kelas tanpa menimpa data.</p>
            </div>
          </div>
          <button
            onClick={() => setShowNewForm((v) => !v)}
            className="btn-glow-blue inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-sm font-semibold transition"
          >
            <FolderPlus className="w-4 h-4" />
            Proyek Baru
          </button>
        </div>

        {showNewForm && (
          <form onSubmit={handleCreateSubmit} className="mb-5 p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Proyek (Opsional)</label>
              <input
                type="text"
                value={newProj.name}
                onChange={(e) => setNewProj({ ...newProj, name: e.target.value })}
                placeholder="mis: Matematika - Kelas 5"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mata Pelajaran *</label>
              <input
                required
                type="text"
                value={newProj.mapel}
                onChange={(e) => setNewProj({ ...newProj, mapel: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Kelas *</label>
              <input
                required
                type="text"
                value={newProj.kelas}
                onChange={(e) => setNewProj({ ...newProj, kelas: e.target.value })}
                placeholder="5"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Fase</label>
              <select
                value={newProj.fase}
                onChange={(e) => setNewProj({ ...newProj, fase: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {FASE_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tahun Ajaran</label>
              <input
                type="text"
                value={newProj.tahunAjaran}
                onChange={(e) => setNewProj({ ...newProj, tahunAjaran: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">JP / Minggu</label>
              <input
                type="number"
                min={1}
                max={20}
                value={newProj.jpPerMinggu}
                onChange={(e) => setNewProj({ ...newProj, jpPerMinggu: Number(e.target.value) || 1 })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">JP / Pertemuan</label>
              <input
                type="number"
                min={1}
                max={10}
                value={newProj.jpPerPertemuan}
                onChange={(e) => setNewProj({ ...newProj, jpPerPertemuan: Number(e.target.value) || 1 })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="flex-1 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
              >
                Simpan
              </button>
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-slate-600 text-sm"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {projects.length === 0 ? (
          <div className="text-center py-8 border-2 border-dashed border-slate-200 rounded-xl">
            <p className="text-sm text-slate-500">Belum ada proyek perangkat ajar.</p>
            <p className="text-xs text-slate-400 mt-1">
              Klik <strong>Proyek Baru</strong> atau tekan <strong>Isi Contoh Data (Demo)</strong> di atas untuk langsung mencoba.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {projects.map((p) => {
              const isActive = activeProject?.id === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => onSelectProject(p.id)}
                  className={`cursor-pointer p-4 rounded-xl border transition-all ${
                    isActive
                      ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-100'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {isActive && <CheckCircle2 className="w-4 h-4 text-brand-700 shrink-0" />}
                        <h4 className="font-bold text-slate-900 text-sm truncate">{p.name}</h4>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">{p.mapel}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onDuplicateProject(p.id)}
                        title="Duplikasi proyek"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-brand-700 hover:bg-brand-50"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteProject(p.id)}
                        title="Hapus proyek"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">Kelas {p.kelas}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">Fase {p.fase}</span>
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800">{p.jpPerMinggu} JP/mgg</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">{p.cps.length} CP</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">{p.atp.length} TP</span>
                  </div>
                  {isActive && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigate('cp');
                      }}
                      className="btn-glow-teal mt-3 w-full py-2 rounded-lg text-white text-xs font-bold"
                    >
                      Buka CP &amp; Mode Kilat 1-Klik AI →
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Identitas Global */}
        <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <School className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Identitas Global Sekolah &amp; Pendidik</h3>
              <p className="text-xs text-slate-500">Digunakan otomatis untuk Kop Surat &amp; Blok Tanda Tangan di semua file .docx.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Sekolah</label>
              <input
                type="text"
                value={profile.schoolName}
                onChange={(e) => onUpdateProfile({ schoolName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Alamat Sekolah</label>
              <input
                type="text"
                value={profile.schoolAddress}
                onChange={(e) => onUpdateProfile({ schoolAddress: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Kabupaten / Kota</label>
              <input
                type="text"
                value={profile.regency}
                onChange={(e) => onUpdateProfile({ regency: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Kepala Sekolah</label>
              <input
                type="text"
                value={profile.principalName}
                onChange={(e) => onUpdateProfile({ principalName: e.target.value })}
                placeholder="Nama lengkap & gelar"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">NIP Kepala Sekolah</label>
              <input
                type="text"
                value={profile.principalNip}
                onChange={(e) => onUpdateProfile({ principalNip: e.target.value })}
                placeholder="1970..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Guru</label>
              <input
                type="text"
                value={profile.teacherName}
                onChange={(e) => onUpdateProfile({ teacherName: e.target.value })}
                placeholder="Nama lengkap & gelar"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">NIP Guru</label>
              <input
                type="text"
                value={profile.teacherNip}
                onChange={(e) => onUpdateProfile({ teacherNip: e.target.value })}
                placeholder="1992..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Ukuran Kertas Default (.docx)</label>
              <select
                value={profile.defaultPaperSize}
                onChange={(e) => onUpdateProfile({ defaultPaperSize: e.target.value as PaperSize })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {Object.entries(PAPER_SIZES_TWIPS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Logo Sekolah / Pemda (Opsional)</label>
              <div className="flex items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium hover:bg-slate-50"
                >
                  <ImageIcon className="w-4 h-4 text-slate-500" />
                  Pilih Logo
                </button>
                {profile.logoBase64 && (
                  <>
                    <img
                      src={profile.logoBase64}
                      alt="Logo Sekolah"
                      className="w-9 h-9 object-contain rounded border border-slate-200 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => onUpdateProfile({ logoBase64: '' })}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      Hapus
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Pengaturan Gemini AI & Backup */}
        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-brand-700 flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Pengaturan Provider AI</h3>
                <p className="text-[11px] text-slate-500">Tersimpan aman hanya di browser Anda (localStorage).</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Provider AI</label>
                <select
                  value={profile.aiProvider || 'gemini'}
                  onChange={(e) => onUpdateProfile({ aiProvider: e.target.value as 'gemini' | 'openai' })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="gemini">Google Gemini API</option>
                  <option value="openai">OpenAI-Compatible (Custom / nbytes.id)</option>
                </select>
              </div>

              {(profile.aiProvider || 'gemini') === 'gemini' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">API Key Gemini</label>
                    <input
                      type="password"
                      value={profile.geminiApiKey}
                      onChange={(e) => onUpdateProfile({ geminiApiKey: e.target.value })}
                      placeholder="AIzaSy..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-600">Model Gemini</label>
                      <button
                        type="button"
                        disabled={loadingModels}
                        onClick={handleFetchModels}
                        className="text-[11px] font-semibold text-cyan-300 hover:underline disabled:opacity-50"
                      >
                        {loadingModels ? 'Memuat...' : 'Muat model dari API Key'}
                      </button>
                    </div>
                    <select
                      value={profile.geminiModel}
                      onChange={(e) => onUpdateProfile({ geminiModel: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      {GEMINI_MODELS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {fetchedGeminiModels.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-semibold text-emerald-300 mb-1">
                        Pilih dari {fetchedGeminiModels.length} model aktif API Key Anda:
                      </label>
                      <select
                        value={profile.customGeminiModel}
                        onChange={(e) =>
                          onUpdateProfile({ geminiModel: 'custom', customGeminiModel: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      >
                        {fetchedGeminiModels.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {profile.geminiModel === 'custom' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Model Kustom</label>
                      <input
                        type="text"
                        value={profile.customGeminiModel}
                        onChange={(e) => onUpdateProfile({ customGeminiModel: e.target.value })}
                        placeholder="mis: gemini-3.8-flash"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">URL Endpoint</label>
                    <input
                      type="url"
                      value={profile.customApiBaseUrl ?? 'https://nbytes.id/v1'}
                      onChange={(e) => onUpdateProfile({ customApiBaseUrl: e.target.value })}
                      placeholder="https://nbytes.id/v1"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-600">Model (Aktif di nbytes.id)</label>
                      <button
                        type="button"
                        disabled={loadingModels}
                        onClick={handleFetchModels}
                        className="text-[11px] font-semibold text-cyan-300 hover:underline disabled:opacity-50"
                      >
                        {loadingModels ? 'Memuat...' : 'Muat model dari API Key'}
                      </button>
                    </div>
                    <select
                      value={
                        (fetchedOpenAiModels.length > 0
                          ? fetchedOpenAiModels
                          : [
                              'deepseek-v4.1-flash-hemat',
                              'deepseek-v4.1-flash-1214-hemat',
                              'deepseek-v4.1-flash-fast-hemat',
                              'deepseek-v4-flash-hemat',
                              'glm-5.3-hemat',
                              'glm-5.2-hemat',
                              'minimax-m3.1-flash-hemat',
                            ]
                        ).includes(profile.customApiModel || '')
                          ? profile.customApiModel
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          onUpdateProfile({ customApiModel: e.target.value });
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white mb-2"
                    >
                      {fetchedOpenAiModels.length > 0 ? (
                        fetchedOpenAiModels.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="deepseek-v4.1-flash-hemat">deepseek-v4.1-flash-hemat (Disarankan)</option>
                          <option value="deepseek-v4.1-flash-1214-hemat">deepseek-v4.1-flash-1214-hemat</option>
                          <option value="deepseek-v4.1-flash-fast-hemat">deepseek-v4.1-flash-fast-hemat (Cepat)</option>
                          <option value="deepseek-v4-flash-hemat">deepseek-v4-flash-hemat</option>
                          <option value="glm-5.3-hemat">glm-5.3-hemat</option>
                          <option value="glm-5.2-hemat">glm-5.2-hemat</option>
                          <option value="minimax-m3.1-flash-hemat">minimax-m3.1-flash-hemat</option>
                        </>
                      )}
                      <option value="__custom__">Input model manual...</option>
                    </select>
                    <input
                      type="text"
                      value={profile.customApiModel ?? 'deepseek-v4.1-flash-hemat'}
                      onChange={(e) => onUpdateProfile({ customApiModel: e.target.value })}
                      placeholder="deepseek-v4.1-flash-hemat"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">API Key (nbytes.id / Custom)</label>
                    <input
                      type="password"
                      value={profile.customApiKey ?? ''}
                      onChange={(e) => onUpdateProfile({ customApiKey: e.target.value })}
                      placeholder="nbk_..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                    <p className="text-[10px] text-cyan-200/70 mt-1">
                      Tempel API key Anda di sini. Hanya tersimpan di browser lokal, tidak diunggah ke GitHub.
                    </p>
                  </div>
                </>
              )}

              <button
                type="button"
                disabled={testingApi}
                onClick={handleTestApi}
                className="btn-glow-blue w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl disabled:opacity-60 text-white text-sm font-semibold transition"
              >
                {testingApi ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Uji Koneksi API
              </button>
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 text-sm mb-1">Backup &amp; Restore Data</h3>
            <p className="text-xs text-slate-500 mb-3">
              Amankan seluruh proyek ke file JSON agar tidak hilang jika cache browser dibersihkan.
            </p>
            <div className="flex gap-2">
              <button
                onClick={onExportJson}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <Download className="w-4 h-4" /> Export JSON
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <Upload className="w-4 h-4" /> Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportJson(file);
                  e.target.value = '';
                }}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
