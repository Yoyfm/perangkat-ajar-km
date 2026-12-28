import React, { useState } from 'react';
import { BookOpen, Loader2, Plus, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { CPItem, GlobalProfile, NavTab, Project } from '../../types/app';
import { uid } from '../../utils/storage';
import { getEffectiveJP, autoDistributePromes } from '../../utils/calendar';
import { generateAtpFromCp } from '../../services/geminiService';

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
          disabled={generating || project.cps.length === 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-800 to-edu-700 hover:opacity-95 disabled:opacity-50 text-white font-semibold text-sm shadow transition"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {generating ? 'Menyusun TP & KKTP...' : 'Generate TP, ATP & KKTP dengan AI'}
        </button>
      </div>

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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-800 hover:bg-brand-700 text-white text-sm font-semibold"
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
