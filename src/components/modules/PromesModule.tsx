import React, { useState } from 'react';
import { CalendarDays, Download, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { GlobalProfile, Project } from '../../types/app';
import {
  autoDistributePromes,
  countEffectiveWeeks,
  formatJpValidation,
  getAllocatedJP,
  getEffectiveJP,
  getSemesterMonths,
  getTpPromesTotal,
  promesKey,
} from '../../utils/calendar';
import { exportPromesDocx } from '../../services/docxService';

interface PromesModuleProps {
  profile: GlobalProfile;
  project: Project;
  onUpdateProject: (patch: Partial<Project>) => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const PromesModule: React.FC<PromesModuleProps> = ({
  profile,
  project,
  onUpdateProject,
  notify,
}) => {
  const [semester, setSemester] = useState<1 | 2>(1);
  const months = getSemesterMonths(project.calendar, semester);
  const tps = project.atp.filter((t) => t.semester === semester);
  const effWeeks = countEffectiveWeeks(project.calendar, semester);
  const effJP = getEffectiveJP(project, semester);
  const allocJP = getAllocatedJP(project.atp, semester);
  const validation = formatJpValidation(allocJP, effJP);

  const updateMonths = (nextMonths: typeof months) => {
    onUpdateProject({
      calendar: {
        ...project.calendar,
        [semester === 1 ? 'semester1' : 'semester2']: nextMonths,
      },
    });
  };

  const handleToggleWeek = (monthIndex: number, weekNum: number) => {
    const next = months.map((m) =>
      m.monthIndex !== monthIndex
        ? m
        : {
            ...m,
            weeks: m.weeks.map((w) =>
              w.weekNum !== weekNum ? w : { ...w, effective: !w.effective }
            ),
          }
    );
    updateMonths(next);
  };

  const handleUpdateWeekNote = (monthIndex: number, weekNum: number, note: string) => {
    const next = months.map((m) =>
      m.monthIndex !== monthIndex
        ? m
        : {
            ...m,
            weeks: m.weeks.map((w) =>
              w.weekNum !== weekNum ? w : { ...w, note }
            ),
          }
    );
    updateMonths(next);
  };

  const handleSetWeekCount = (monthIndex: number, count: 4 | 5) => {
    const next = months.map((m) => {
      if (m.monthIndex !== monthIndex) return m;
      const weeks = [...m.weeks];
      if (count === 5 && weeks.length < 5) {
        weeks.push({ weekNum: 5, effective: true, note: '' });
      } else if (count === 4 && weeks.length > 4) {
        weeks.pop();
      }
      return { ...m, weeks };
    });
    updateMonths(next);
  };

  const handleAutoDistribute = () => {
    const nextPromes = autoDistributePromes(project, semester);
    onUpdateProject({ promes: nextPromes });
    notify('success', `Distribusi JP Semester ${semester} berhasil disusun otomatis!`);
  };

  const handleCellClick = (tpId: string, monthIndex: number, weekNum: number, effective: boolean) => {
    if (!effective) return;
    const key = promesKey(tpId, monthIndex, weekNum);
    const current = project.promes[key] || 0;
    const step = Math.max(1, project.jpPerPertemuan);
    const nextVal = current === 0 ? Math.min(step, project.jpPerMinggu) : current + step > project.jpPerMinggu ? 0 : current + step;
    const nextPromes = { ...project.promes };
    if (nextVal === 0) {
      delete nextPromes[key];
    } else {
      nextPromes[key] = nextVal;
    }
    onUpdateProject({ promes: nextPromes });
  };

  const handleExport = async () => {
    try {
      await exportPromesDocx(profile, project, semester);
      notify('success', `File Promes Semester ${semester} Landscape (.docx) berhasil diunduh!`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal ekspor Promes.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">Modul 4</span>
          <h2 className="text-2xl font-bold text-slate-900">Program Semester (Promes) &amp; Kalender</h2>
          <p className="text-sm text-slate-500">
            Atur minggu efektif/tidak efektif per bulan, lalu klik sel matriks untuk penyesuaian JP manual.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleAutoDistribute}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-800 hover:bg-brand-700 text-white text-sm font-semibold"
          >
            <RefreshCw className="w-4 h-4" /> Distribusi Otomatis
          </button>
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            <Download className="w-4 h-4" /> Export Promes Landscape (.docx)
          </button>
        </div>
      </div>

      {/* Semester Toggle & Validation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-slate-200 p-1 rounded-xl shadow-sm w-fit">
          <button
            onClick={() => setSemester(1)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              semester === 1 ? 'bg-brand-800 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Semester 1 (Jul–Des)
          </button>
          <button
            onClick={() => setSemester(2)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              semester === 2 ? 'bg-brand-800 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Semester 2 (Jan–Jun)
          </button>
        </div>

        <div
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium ${
            validation.status === 'match'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : validation.status === 'over'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {validation.status === 'match' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>
            {effWeeks} mgg efektif ({effJP} JP) • {validation.message}
          </span>
        </div>
      </div>

      {/* Kalender Akademik */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-brand-700" /> Pengaturan Kalender Akademik (Klik nomor minggu untuk toggle Efektif / Tidak Efektif)
          </h3>
          <div className="flex items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5 text-slate-600 font-medium">
              JP/Minggu:
              <input
                type="number"
                min={1}
                max={20}
                value={project.jpPerMinggu}
                onChange={(e) => onUpdateProject({ jpPerMinggu: Math.max(1, Number(e.target.value) || 1) })}
                className="w-14 px-2 py-1 rounded border border-slate-300 text-center font-bold"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-600 font-medium">
              JP/Pertemuan:
              <input
                type="number"
                min={1}
                max={10}
                value={project.jpPerPertemuan}
                onChange={(e) => onUpdateProject({ jpPerPertemuan: Math.max(1, Number(e.target.value) || 1) })}
                className="w-14 px-2 py-1 rounded border border-slate-300 text-center font-bold"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {months.map((m) => (
            <div key={m.monthIndex} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 text-sm">{m.name}</span>
                <div className="flex items-center gap-1 text-[11px]">
                  {[4, 5].map((cnt) => (
                    <button
                      key={cnt}
                      onClick={() => handleSetWeekCount(m.monthIndex, cnt as 4 | 5)}
                      className={`px-2 py-0.5 rounded font-semibold ${
                        m.weeks.length === cnt
                          ? 'bg-brand-800 text-white'
                          : 'bg-white border border-slate-300 text-slate-500'
                      }`}
                    >
                      {cnt} mgg
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {m.weeks.map((w) => (
                  <button
                    key={w.weekNum}
                    onClick={() => handleToggleWeek(m.monthIndex, w.weekNum)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                      w.effective
                        ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                        : 'bg-slate-200 border-slate-300 text-slate-500 line-through'
                    }`}
                  >
                    M{w.weekNum}
                  </button>
                ))}
              </div>
              {m.weeks.some((w) => !w.effective) && (
                <div className="space-y-1 pt-1">
                  {m.weeks
                    .filter((w) => !w.effective)
                    .map((w) => (
                      <div key={w.weekNum} className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-slate-500 w-7 shrink-0">M{w.weekNum}:</span>
                        <input
                          type="text"
                          value={w.note}
                          onChange={(e) => handleUpdateWeekNote(m.monthIndex, w.weekNum, e.target.value)}
                          placeholder="Alasan (STS/SAS/Libur)..."
                          className="flex-1 px-2 py-1 rounded border border-slate-300 text-[11px] bg-white"
                        />
                      </div>
                    ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Matrix Grid */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-xs border-collapse min-w-[960px]">
            <thead>
              <tr className="bg-brand-900 text-white">
                <th rowSpan={2} className="p-2.5 border border-brand-800 w-10">No</th>
                <th rowSpan={2} className="p-2.5 border border-brand-800 text-left min-w-[200px]">TP &amp; Materi Pokok</th>
                <th rowSpan={2} className="p-2.5 border border-brand-800 w-14">Target</th>
                <th rowSpan={2} className="p-2.5 border border-brand-800 w-14">Terbagi</th>
                {months.map((m) => (
                  <th key={m.monthIndex} colSpan={m.weeks.length} className="p-2 border border-brand-800 text-center uppercase">
                    {m.name}
                  </th>
                ))}
              </tr>
              <tr className="bg-blue-100 text-brand-900">
                {months.flatMap((m) =>
                  m.weeks.map((w) => (
                    <th
                      key={`${m.monthIndex}-${w.weekNum}`}
                      title={w.effective ? 'Minggu Efektif' : w.note || 'Tidak Efektif'}
                      className={`p-1.5 border border-slate-300 w-9 text-center font-bold ${
                        w.effective ? 'bg-blue-50 text-brand-900' : 'hatch-pattern text-slate-400'
                      }`}
                    >
                      {w.weekNum}
                    </th>
                  ))
                )}
              </tr>
            </thead>
            <tbody>
              {tps.length === 0 ? (
                <tr>
                  <td colSpan={4 + months.reduce((s, m) => s + m.weeks.length, 0)} className="p-8 text-center text-slate-400">
                    Belum ada TP di Semester {semester}.
                  </td>
                </tr>
              ) : (
                tps.map((tp, idx) => {
                  const distributed = getTpPromesTotal(project.promes, tp.id, months);
                  const matched = distributed === tp.jp;
                  return (
                    <tr key={tp.id} className="hover:bg-slate-50/70">
                      <td className="p-2 border border-slate-200 text-center text-slate-500">{idx + 1}</td>
                      <td className="p-2 border border-slate-200">
                        <span className="font-bold text-brand-800">{tp.kode}</span> — {tp.materiPokok}
                      </td>
                      <td className="p-2 border border-slate-200 text-center font-bold">{tp.jp}</td>
                      <td
                        className={`p-2 border border-slate-200 text-center font-bold ${
                          matched ? 'text-emerald-700 bg-emerald-50' : 'text-amber-700 bg-amber-50'
                        }`}
                      >
                        {distributed}
                      </td>
                      {months.flatMap((m) =>
                        m.weeks.map((w) => {
                          const val = project.promes[promesKey(tp.id, m.monthIndex, w.weekNum)] || 0;
                          return (
                            <td
                              key={`${tp.id}-${m.monthIndex}-${w.weekNum}`}
                              onClick={() => handleCellClick(tp.id, m.monthIndex, w.weekNum, w.effective)}
                              title={
                                w.effective
                                  ? 'Klik untuk menambah/reset alokasi JP'
                                  : `Minggu tidak efektif: ${w.note || '-'}`
                              }
                              className={`p-1.5 border border-slate-200 text-center select-none ${
                                !w.effective
                                  ? 'hatch-pattern cursor-not-allowed'
                                  : val > 0
                                  ? 'bg-emerald-100 text-emerald-900 font-bold cursor-pointer hover:bg-emerald-200'
                                  : 'cursor-pointer hover:bg-blue-50 text-slate-300'
                              }`}
                            >
                              {w.effective ? (val > 0 ? val : '·') : ''}
                            </td>
                          );
                        })
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="p-3 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex flex-wrap gap-4">
          <span>💡 Klik sel putih/hijau untuk menambah/mengubah alokasi JP secara manual.</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-3 hatch-pattern border border-slate-300 inline-block rounded-sm" /> Minggu Tidak Efektif
          </span>
        </div>
      </section>
    </div>
  );
};
