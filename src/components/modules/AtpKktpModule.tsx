import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Loader2,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { GlobalProfile, KKTPModel, Project, TPItem } from '../../types/app';
import { createDefaultKKTP, DIMENSI_P3 } from '../../data/constants';
import { uid } from '../../utils/storage';
import { exportAtpDocx } from '../../services/docxService';
import { generateKktpWithAi } from '../../services/geminiService';

interface AtpKktpModuleProps {
  profile: GlobalProfile;
  project: Project;
  onUpdateProject: (patch: Partial<Project>) => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const AtpKktpModule: React.FC<AtpKktpModuleProps> = ({
  profile,
  project,
  onUpdateProject,
  notify,
}) => {
  const [editingKktpTpId, setEditingKktpTpId] = useState<string | null>(null);
  const [generatingKktp, setGeneratingKktp] = useState(false);

  const editingTp = project.atp.find((t) => t.id === editingKktpTpId) || null;

  const handleAddTp = () => {
    const nextNum = project.atp.length + 1;
    const newTp: TPItem = {
      id: uid('tp'),
      kode: `TP ${project.kelas}.${nextNum}`,
      cpId: project.cps[0]?.id || '',
      tujuan: 'Peserta didik dapat ...',
      materiPokok: 'Materi Pokok Baru',
      dimensiP3: ['Bernalar Kritis'],
      jp: project.jpPerMinggu * 2,
      semester: nextNum <= 3 ? 1 : 2,
      kktp: createDefaultKKTP(),
    };
    onUpdateProject({ atp: [...project.atp, newTp] });
    notify('success', 'Baris TP baru ditambahkan.');
  };

  const handleUpdateTp = (id: string, patch: Partial<TPItem>) => {
    onUpdateProject({
      atp: project.atp.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    });
  };

  const handleDeleteTp = (id: string) => {
    onUpdateProject({ atp: project.atp.filter((t) => t.id !== id) });
    if (editingKktpTpId === id) setEditingKktpTpId(null);
    notify('info', 'TP dihapus.');
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const next = [...project.atp];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    onUpdateProject({ atp: next });
  };

  const handleToggleDimensi = (tp: TPItem, dim: string) => {
    const exists = tp.dimensiP3.includes(dim);
    const updated = exists ? tp.dimensiP3.filter((d) => d !== dim) : [...tp.dimensiP3, dim];
    handleUpdateTp(tp.id, { dimensiP3: updated });
  };

  const handleExport = async () => {
    if (!project.atp.length) {
      notify('error', 'Daftar ATP masih kosong.');
      return;
    }
    try {
      await exportAtpDocx(profile, project);
      notify('success', 'File ATP & KKTP (.docx) berhasil diunduh!');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal ekspor .docx.');
    }
  };

  const handleGenerateKktpAi = async (tp: TPItem, model: KKTPModel) => {
    setGeneratingKktp(true);
    try {
      const kktp = await generateKktpWithAi(profile, project, tp, model);
      handleUpdateTp(tp.id, { kktp });
      notify('success', `KKTP untuk ${tp.kode} berhasil disusun dengan AI.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal generate KKTP.');
    } finally {
      setGeneratingKktp(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">Modul 2</span>
          <h2 className="text-2xl font-bold text-slate-900">Alur Tujuan Pembelajaran (ATP) &amp; KKTP</h2>
          <p className="text-sm text-slate-500">
            Edit, urutkan TP, atur alokasi JP &amp; semester, lalu lengkapi KKTP tiap tujuan pembelajaran.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleAddTp}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-800 hover:bg-brand-700 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Tambah TP
          </button>
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            <Download className="w-4 h-4" /> Export ATP &amp; KKTP (.docx)
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm border-collapse min-w-[920px]">
            <thead className="bg-slate-100 text-slate-700 text-xs uppercase">
              <tr>
                <th className="p-3 border-b border-slate-200 w-16 text-center">Urut</th>
                <th className="p-3 border-b border-slate-200 w-24">Kode</th>
                <th className="p-3 border-b border-slate-200 w-36">Elemen CP</th>
                <th className="p-3 border-b border-slate-200">Tujuan Pembelajaran &amp; Materi Pokok</th>
                <th className="p-3 border-b border-slate-200 w-44">Profil Pelajar Pancasila</th>
                <th className="p-3 border-b border-slate-200 w-20 text-center">JP</th>
                <th className="p-3 border-b border-slate-200 w-24 text-center">Semester</th>
                <th className="p-3 border-b border-slate-200 w-28 text-center">KKTP</th>
                <th className="p-3 border-b border-slate-200 w-14 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {project.atp.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-400">
                    Belum ada baris TP. Tambahkan manual atau gunakan tombol Generate AI di Modul 1 (CP).
                  </td>
                </tr>
              ) : (
                project.atp.map((tp, idx) => (
                  <tr key={tp.id} className="hover:bg-slate-50/70 align-top">
                    <td className="p-2 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <button
                          onClick={() => handleMove(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleMove(idx, 1)}
                          disabled={idx === project.atp.length - 1}
                          className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={tp.kode}
                        onChange={(e) => handleUpdateTp(tp.id, { kode: e.target.value })}
                        className="w-full px-2 py-1.5 rounded border border-slate-300 text-xs font-bold text-brand-800"
                      />
                    </td>
                    <td className="p-2">
                      <select
                        value={tp.cpId}
                        onChange={(e) => handleUpdateTp(tp.id, { cpId: e.target.value })}
                        className="w-full px-2 py-1.5 rounded border border-slate-300 text-xs bg-white"
                      >
                        <option value="">- Pilih CP -</option>
                        {project.cps.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.elemen}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2 space-y-1.5">
                      <textarea
                        rows={2}
                        value={tp.tujuan}
                        onChange={(e) => handleUpdateTp(tp.id, { tujuan: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs"
                        placeholder="Tujuan Pembelajaran"
                      />
                      <input
                        type="text"
                        value={tp.materiPokok}
                        onChange={(e) => handleUpdateTp(tp.id, { materiPokok: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-200 bg-slate-50 text-xs font-medium"
                        placeholder="Materi Pokok"
                      />
                    </td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-1">
                        {DIMENSI_P3.map((dim) => {
                          const short = dim.split(',')[0].split(' ').slice(0, 2).join(' ');
                          const active = tp.dimensiP3.includes(dim);
                          return (
                            <button
                              key={dim}
                              type="button"
                              onClick={() => handleToggleDimensi(tp, dim)}
                              title={dim}
                              className={`text-[10px] px-1.5 py-0.5 rounded border transition ${
                                active
                                  ? 'bg-brand-100 border-brand-300 text-brand-800 font-semibold'
                                  : 'bg-white border-slate-200 text-slate-400 hover:text-slate-700'
                              }`}
                            >
                              {short}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="p-2 text-center">
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={tp.jp}
                        onChange={(e) => handleUpdateTp(tp.id, { jp: Math.max(1, Number(e.target.value) || 1) })}
                        className="w-16 px-2 py-1.5 rounded border border-slate-300 text-xs text-center font-bold"
                      />
                    </td>
                    <td className="p-2 text-center">
                      <select
                        value={tp.semester}
                        onChange={(e) => handleUpdateTp(tp.id, { semester: Number(e.target.value) === 2 ? 2 : 1 })}
                        className="px-2 py-1.5 rounded border border-slate-300 text-xs bg-white font-semibold"
                      >
                        <option value={1}>Sem 1</option>
                        <option value={2}>Sem 2</option>
                      </select>
                    </td>
                    <td className="p-2 text-center">
                      <button
                        onClick={() => setEditingKktpTpId(tp.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold"
                      >
                        <Target className="w-3.5 h-3.5" />
                        <span className="capitalize">{tp.kktp.model}</span>
                      </button>
                    </td>
                    <td className="p-2 text-center">
                      <button
                        onClick={() => handleDeleteTp(tp.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Editor KKTP */}
      {editingTp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50">
              <div>
                <span className="text-xs font-bold text-emerald-700 uppercase">Editor KKTP • {editingTp.kode}</span>
                <h3 className="font-bold text-slate-900 text-base mt-0.5">{editingTp.materiPokok}</h3>
                <p className="text-xs text-slate-500 mt-1">{editingTp.tujuan}</p>
              </div>
              <button
                onClick={() => setEditingKktpTpId(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
                  {(['interval', 'deskripsi', 'rubrik'] as KKTPModel[]).map((m) => (
                    <button
                      key={m}
                      onClick={() =>
                        handleUpdateTp(editingTp.id, { kktp: { ...editingTp.kktp, model: m } })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                        editingTp.kktp.model === m
                          ? 'bg-white text-brand-800 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {m === 'deskripsi' ? 'Deskripsi Kriteria' : m === 'rubrik' ? 'Rubrik 4 Skala' : 'Interval Nilai'}
                    </button>
                  ))}
                </div>
                <button
                  disabled={generatingKktp}
                  onClick={() => handleGenerateKktpAi(editingTp, editingTp.kktp.model)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-800 hover:bg-brand-700 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {generatingKktp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Generate KKTP dengan AI
                </button>
              </div>

              {editingTp.kktp.model === 'interval' && (
                <div className="space-y-2">
                  {editingTp.kktp.interval.map((iv, i) => (
                    <div key={iv.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50">
                      <input
                        className="sm:col-span-2 px-2 py-1.5 rounded border border-slate-300 text-xs font-bold bg-white"
                        value={iv.rentang}
                        onChange={(e) => {
                          const next = [...editingTp.kktp.interval];
                          next[i] = { ...next[i], rentang: e.target.value };
                          handleUpdateTp(editingTp.id, { kktp: { ...editingTp.kktp, interval: next } });
                        }}
                      />
                      <input
                        className="sm:col-span-3 px-2 py-1.5 rounded border border-slate-300 text-xs font-semibold bg-white"
                        value={iv.label}
                        onChange={(e) => {
                          const next = [...editingTp.kktp.interval];
                          next[i] = { ...next[i], label: e.target.value };
                          handleUpdateTp(editingTp.id, { kktp: { ...editingTp.kktp, interval: next } });
                        }}
                      />
                      <input
                        className="sm:col-span-7 px-2 py-1.5 rounded border border-slate-300 text-xs bg-white"
                        value={iv.tindakLanjut}
                        onChange={(e) => {
                          const next = [...editingTp.kktp.interval];
                          next[i] = { ...next[i], tindakLanjut: e.target.value };
                          handleUpdateTp(editingTp.id, { kktp: { ...editingTp.kktp, interval: next } });
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}

              {editingTp.kktp.model === 'deskripsi' && (
                <div className="space-y-2">
                  {editingTp.kktp.deskripsi.map((d, i) => (
                    <div key={d.id} className="flex items-center gap-2">
                      <input
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                        value={d.kriteria}
                        onChange={(e) => {
                          const next = [...editingTp.kktp.deskripsi];
                          next[i] = { ...next[i], kriteria: e.target.value };
                          handleUpdateTp(editingTp.id, { kktp: { ...editingTp.kktp, deskripsi: next } });
                        }}
                      />
                      <button
                        onClick={() => {
                          const next = editingTp.kktp.deskripsi.filter((_, idx) => idx !== i);
                          handleUpdateTp(editingTp.id, { kktp: { ...editingTp.kktp, deskripsi: next } });
                        }}
                        className="p-2 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() =>
                      handleUpdateTp(editingTp.id, {
                        kktp: {
                          ...editingTp.kktp,
                          deskripsi: [...editingTp.kktp.deskripsi, { id: uid('dk'), kriteria: 'Kriteria baru...', memadai: true }],
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Kriteria
                  </button>
                </div>
              )}

              {editingTp.kktp.model === 'rubrik' && (
                <div className="space-y-3">
                  {editingTp.kktp.rubrik.map((r, i) => (
                    <div key={r.id} className="p-3 rounded-xl border border-slate-200 space-y-2 bg-slate-50">
                      <input
                        className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs font-bold bg-white"
                        value={r.aspek}
                        placeholder="Aspek penilaian"
                        onChange={(e) => {
                          const next = [...editingTp.kktp.rubrik];
                          next[i] = { ...next[i], aspek: e.target.value };
                          handleUpdateTp(editingTp.id, { kktp: { ...editingTp.kktp, rubrik: next } });
                        }}
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(['perluBimbingan', 'cukup', 'baik', 'sangatBaik'] as const).map((field) => (
                          <div key={field}>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                              {field === 'perluBimbingan'
                                ? 'Perlu Bimbingan'
                                : field === 'sangatBaik'
                                ? 'Sangat Baik'
                                : field}
                            </label>
                            <textarea
                              rows={2}
                              className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                              value={r[field]}
                              onChange={(e) => {
                                const next = [...editingTp.kktp.rubrik];
                                next[i] = { ...next[i], [field]: e.target.value };
                                handleUpdateTp(editingTp.id, { kktp: { ...editingTp.kktp, rubrik: next } });
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 flex justify-end bg-slate-50">
              <button
                onClick={() => setEditingKktpTpId(null)}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
