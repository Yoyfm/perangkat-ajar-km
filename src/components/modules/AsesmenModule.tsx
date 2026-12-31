import React, { useState } from 'react';
import {
  ClipboardCheck,
  Download,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { Assessment, GlobalProfile, Project, Student } from '../../types/app';
import { getIntervalStatus } from '../../data/constants';
import { scoreKey } from '../../utils/calendar';
import { uid } from '../../utils/storage';
import { generateAssessmentWithAi } from '../../services/geminiService';
import { exportAssessmentDocx, exportRekapNilaiDocx } from '../../services/docxService';

interface AsesmenModuleProps {
  profile: GlobalProfile;
  project: Project;
  onUpdateProject: (patch: Partial<Project>) => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const AsesmenModule: React.FC<AsesmenModuleProps> = ({
  profile,
  project,
  onUpdateProject,
  notify,
}) => {
  const [subTab, setSubTab] = useState<'soal' | 'nilai'>('soal');
  const [selectedTpId, setSelectedTpId] = useState(project.atp[0]?.id || '');
  const [jenis, setJenis] = useState<'formatif' | 'sumatif'>('formatif');
  const [jumlahPG, setJumlahPG] = useState(5);
  const [jumlahIsian, setJumlahIsian] = useState(2);
  const [jumlahUraian, setJumlahUraian] = useState(2);
  const [generating, setGenerating] = useState(false);
  const [activeAsmId, setActiveAsmId] = useState<string | null>(project.assessments[0]?.id || null);

  const [newNama, setNewNama] = useState('');
  const [newNisn, setNewNisn] = useState('');

  const activeAsm = project.assessments.find((a) => a.id === activeAsmId) || project.assessments[0] || null;

  const handleGenerateAsm = async () => {
    const tp = project.atp.find((t) => t.id === selectedTpId);
    if (!tp) {
      notify('error', 'Pilih TP terlebih dahulu.');
      return;
    }
    setGenerating(true);
    try {
      const asm = await generateAssessmentWithAi(profile, project, tp, {
        jenis,
        jumlahPG,
        jumlahIsian,
        jumlahUraian,
      });
      onUpdateProject({ assessments: [asm, ...project.assessments] });
      setActiveAsmId(asm.id);
      notify('success', `Paket Asesmen "${asm.judul}" berhasil dibuat!`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal membuat asesmen AI.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateManualAsm = () => {
    const tp = project.atp.find((t) => t.id === selectedTpId) || project.atp[0];
    const asm: Assessment = {
      id: uid('asm'),
      tpId: tp?.id || '',
      judul: tp
        ? `Asesmen ${jenis === 'formatif' ? 'Formatif' : 'Sumatif'}: ${tp.materiPokok}`
        : `Asesmen ${project.mapel} Baru`,
      jenis,
      lingkupMateri: tp?.materiPokok || 'Lingkup Materi',
      kisiKisi: [
        {
          id: uid('kk'),
          no: 1,
          tpKode: tp?.kode || 'TP 1',
          indikatorSoal: 'Peserta didik mampu menjelaskan konsep utama materi.',
          levelKognitif: 'C2 (Memahami)',
          bentukSoal: 'Pilihan Ganda',
          nomorSoal: '1',
        },
      ],
      soal: [
        {
          id: uid('sl'),
          nomor: 1,
          bentuk: 'Pilihan Ganda',
          pertanyaan: 'Tuliskan pertanyaan soal nomor 1 di sini...',
          pilihan: ['A. Pilihan A', 'B. Pilihan B', 'C. Pilihan C', 'D. Pilihan D'],
          kunciJawaban: 'A. Pilihan A',
          skorMaks: 20,
        },
      ],
      pedomanPenskoran: 'Nilai Akhir = (Total Skor Perolehan / Skor Maksimal) × 100',
      updatedAt: new Date().toISOString(),
    };
    onUpdateProject({ assessments: [asm, ...project.assessments] });
    setActiveAsmId(asm.id);
    notify('success', 'Template Paket Asesmen manual berhasil dibuat!');
  };

  const handleDeleteAsm = (id: string) => {
    const next = project.assessments.filter((a) => a.id !== id);
    onUpdateProject({ assessments: next });
    setActiveAsmId(next[0]?.id || null);
    notify('info', 'Paket asesmen dihapus.');
  };

  const handleExportAsm = async (asm: Assessment) => {
    try {
      await exportAssessmentDocx(profile, project, asm);
      notify('success', 'Paket Asesmen (.docx) berhasil diunduh!');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal ekspor asesmen.');
    }
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNama.trim()) return;
    const stu: Student = { id: uid('stu'), nama: newNama.trim(), nisn: newNisn.trim() };
    onUpdateProject({ students: [...project.students, stu] });
    setNewNama('');
    setNewNisn('');
    notify('success', `Siswa "${stu.nama}" ditambahkan.`);
  };

  const handleDeleteStudent = (id: string) => {
    onUpdateProject({ students: project.students.filter((s) => s.id !== id) });
    notify('info', 'Siswa dihapus.');
  };

  const handleScoreChange = (studentId: string, tpId: string, rawVal: string) => {
    const nextScores = { ...project.scores };
    const k = scoreKey(studentId, tpId);
    if (rawVal === '') {
      delete nextScores[k];
    } else {
      const num = Math.max(0, Math.min(100, Number(rawVal) || 0));
      nextScores[k] = num;
    }
    onUpdateProject({ scores: nextScores });
  };

  const handleExportRekap = async () => {
    if (!project.students.length) {
      notify('error', 'Tambahkan minimal 1 siswa terlebih dahulu.');
      return;
    }
    try {
      await exportRekapNilaiDocx(profile, project);
      notify('success', 'Rekap Nilai Landscape (.docx) berhasil diunduh!');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal ekspor rekap nilai.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">Modul 6</span>
          <h2 className="text-2xl font-bold text-slate-900">Asesmen &amp; Buku Nilai KKTP</h2>
          <p className="text-sm text-slate-500">
            Susun kisi-kisi, bank soal formatif/sumatif, serta rekap nilai otomatis berbasis interval KKTP.
          </p>
        </div>
        <div className="inline-flex bg-white border border-slate-200 p-1 rounded-xl shadow-sm w-fit">
          <button
            onClick={() => setSubTab('soal')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              subTab === 'soal' ? 'bg-brand-800 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Kisi-Kisi &amp; Soal
          </button>
          <button
            onClick={() => setSubTab('nilai')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              subTab === 'nilai' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Buku Nilai &amp; KKTP
          </button>
        </div>
      </div>

      {subTab === 'soal' ? (
        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">TP / Lingkup Materi</label>
              <select
                value={selectedTpId}
                onChange={(e) => setSelectedTpId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {project.atp.length === 0 && <option value="">-- Belum ada TP --</option>}
                {project.atp.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {tp.kode} — {tp.materiPokok}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Jenis</label>
              <select
                value={jenis}
                onChange={(e) => setJenis(e.target.value as 'formatif' | 'sumatif')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="formatif">Formatif</option>
                <option value="sumatif">Sumatif</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Jml PG</label>
              <input
                type="number"
                min={0}
                max={20}
                value={jumlahPG}
                onChange={(e) => setJumlahPG(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Isian / Uraian</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={10}
                  title="Isian Singkat"
                  value={jumlahIsian}
                  onChange={(e) => setJumlahIsian(Number(e.target.value) || 0)}
                  className="w-1/2 px-2 py-2 rounded-lg border border-slate-300 text-sm text-center"
                />
                <input
                  type="number"
                  min={0}
                  max={10}
                  title="Uraian"
                  value={jumlahUraian}
                  onChange={(e) => setJumlahUraian(Number(e.target.value) || 0)}
                  className="w-1/2 px-2 py-2 rounded-lg border border-slate-300 text-sm text-center"
                />
              </div>
            </div>
            <div className="flex items-end gap-1.5">
              <button
                onClick={handleGenerateAsm}
                disabled={generating || !project.atp.length}
                className="btn-glow-teal flex-1 inline-flex items-center justify-center gap-1 py-2.5 px-2.5 rounded-xl text-white text-xs font-bold disabled:opacity-50"
              >
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                AI
              </button>
              <button
                type="button"
                onClick={handleCreateManualAsm}
                title="Buat template Asesmen manual tanpa API Key"
                className="inline-flex items-center justify-center gap-1 py-2.5 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-300/30 text-cyan-100 text-xs font-bold shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Manual
              </button>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase text-slate-500 px-1">Paket Asesmen ({project.assessments.length})</h3>
              {project.assessments.map((a) => (
                <div
                  key={a.id}
                  onClick={() => setActiveAsmId(a.id)}
                  className={`cursor-pointer p-3.5 rounded-xl border transition ${
                    activeAsm?.id === a.id ? 'bg-brand-50 border-brand-400' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-xs text-slate-900">{a.judul}</p>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteAsm(a.id);
                      }}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 capitalize">
                    {a.jenis} • {a.soal.length} soal
                  </p>
                </div>
              ))}
            </div>

            <div className="lg:col-span-3">
              {!activeAsm ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                  <ClipboardCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">Pilih atau generate paket asesmen terlebih dahulu.</p>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                    <div>
                      <h3 className="font-bold text-lg text-slate-900">{activeAsm.judul}</h3>
                      <p className="text-xs text-slate-500 capitalize">
                        Jenis: {activeAsm.jenis} • Materi: {activeAsm.lingkupMateri}
                      </p>
                    </div>
                    <button
                      onClick={() => handleExportAsm(activeAsm)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      <Download className="w-4 h-4" /> Export Asesmen (.docx)
                    </button>
                  </div>

                  {/* Kisi-kisi */}
                  <div>
                    <h4 className="font-bold text-xs uppercase text-brand-900 mb-2">1. Kisi-Kisi Soal</h4>
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-100 text-slate-700">
                          <tr>
                            <th className="p-2 w-10">No</th>
                            <th className="p-2 w-20">TP</th>
                            <th className="p-2 text-left">Indikator Soal</th>
                            <th className="p-2 w-28">Level</th>
                            <th className="p-2 w-28">Bentuk</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {activeAsm.kisiKisi.map((k, i) => (
                            <tr key={k.id}>
                              <td className="p-2 text-center">{k.no || i + 1}</td>
                              <td className="p-2 text-center font-bold text-brand-800">{k.tpKode}</td>
                              <td className="p-2">{k.indikatorSoal}</td>
                              <td className="p-2 text-center">{k.levelKognitif}</td>
                              <td className="p-2 text-center">{k.bentukSoal}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Naskah Soal */}
                  <div className="space-y-3">
                    <h4 className="font-bold text-xs uppercase text-brand-900">2. Butir Soal &amp; Kunci Jawaban</h4>
                    {activeAsm.soal.map((s) => (
                      <div key={s.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-brand-800">
                            Soal {s.nomor} ({s.bentuk})
                          </span>
                          <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">
                            Skor maks: {s.skorMaks}
                          </span>
                        </div>
                        <p className="text-slate-800 font-medium">{s.pertanyaan}</p>
                        {s.pilihan && s.pilihan.length > 0 && (
                          <ul className="pl-4 space-y-0.5 text-slate-600">
                            {s.pilihan.map((opt, idx) => (
                              <li key={idx}>{opt}</li>
                            ))}
                          </ul>
                        )}
                        <p className="pt-1 text-emerald-700 font-semibold">Kunci: {s.kunciJawaban}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <form onSubmit={handleAddStudent} className="flex flex-wrap gap-2 flex-1">
              <input
                type="text"
                required
                value={newNama}
                onChange={(e) => setNewNama(e.target.value)}
                placeholder="Nama lengkap siswa..."
                className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="text"
                value={newNisn}
                onChange={(e) => setNewNisn(e.target.value)}
                placeholder="NISN (opsional)"
                className="w-40 px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-800 hover:bg-brand-700 text-white text-sm font-semibold"
              >
                <UserPlus className="w-4 h-4" /> Tambah Siswa
              </button>
            </form>
            <button
              onClick={handleExportRekap}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shrink-0"
            >
              <Download className="w-4 h-4" /> Export Rekap Nilai Landscape (.docx)
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-xs border-collapse min-w-[760px]">
                <thead className="bg-brand-900 text-white">
                  <tr>
                    <th className="p-3 w-10">No</th>
                    <th className="p-3 w-28">NISN</th>
                    <th className="p-3 text-left min-w-[180px]">Nama Siswa</th>
                    {project.atp.map((tp) => (
                      <th key={tp.id} className="p-3 w-20 text-center" title={tp.materiPokok}>
                        {tp.kode}
                      </th>
                    ))}
                    <th className="p-3 w-24 text-center bg-emerald-800">Rata-Rata</th>
                    <th className="p-3 w-36 text-center bg-emerald-800">Status KKTP</th>
                    <th className="p-3 w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {project.students.length === 0 ? (
                    <tr>
                      <td colSpan={6 + project.atp.length} className="p-8 text-center text-slate-400">
                        Belum ada daftar siswa. Tambahkan di atas untuk mulai mengisi nilai.
                      </td>
                    </tr>
                  ) : (
                    project.students.map((stu, idx) => {
                      const vals: number[] = [];
                      project.atp.forEach((tp) => {
                        const v = project.scores[scoreKey(stu.id, tp.id)];
                        if (typeof v === 'number' && !Number.isNaN(v)) vals.push(v);
                      });
                      const avg = vals.length
                        ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10
                        : null;
                      const status = avg !== null ? getIntervalStatus(avg) : null;

                      return (
                        <tr key={stu.id} className="hover:bg-slate-50">
                          <td className="p-2.5 text-center text-slate-500">{idx + 1}</td>
                          <td className="p-2.5 text-center text-slate-500 font-mono">{stu.nisn || '-'}</td>
                          <td className="p-2.5 font-semibold text-slate-900">{stu.nama}</td>
                          {project.atp.map((tp) => {
                            const val = project.scores[scoreKey(stu.id, tp.id)];
                            return (
                              <td key={tp.id} className="p-1.5 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={val ?? ''}
                                  onChange={(e) => handleScoreChange(stu.id, tp.id, e.target.value)}
                                  className="w-14 px-1.5 py-1 rounded border border-slate-300 text-center font-semibold focus:border-brand-500 outline-none"
                                  placeholder="-"
                                />
                              </td>
                            );
                          })}
                          <td className="p-2.5 text-center font-extrabold text-sm bg-emerald-50/50">
                            {avg !== null ? avg : '-'}
                          </td>
                          <td className="p-2.5 text-center">
                            {status ? (
                              <span className={`inline-block px-2.5 py-1 rounded-full border text-[11px] font-bold ${status.badgeClass}`}>
                                {status.label}
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="p-2 text-center">
                            <button
                              onClick={() => handleDeleteStudent(stu.id)}
                              className="p-1 rounded text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">
            <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-semibold">0–40: Perlu Bimbingan</span>
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">41–65: Cukup</span>
            <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-semibold">66–85: Baik</span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold">86–100: Sangat Baik</span>
          </div>
        </div>
      )}
    </div>
  );
};
