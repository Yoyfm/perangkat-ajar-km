import React from 'react';
import { AlertTriangle, CheckCircle2, Download } from 'lucide-react';
import { GlobalProfile, Project } from '../../types/app';
import {
  countEffectiveWeeks,
  formatJpValidation,
  getAllocatedJP,
  getEffectiveJP,
} from '../../utils/calendar';
import { exportProtaDocx } from '../../services/docxService';

interface ProtaModuleProps {
  profile: GlobalProfile;
  project: Project;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const ProtaModule: React.FC<ProtaModuleProps> = ({ profile, project, notify }) => {
  const sem1Tps = project.atp.filter((t) => t.semester === 1);
  const sem2Tps = project.atp.filter((t) => t.semester === 2);

  const alloc1 = getAllocatedJP(project.atp, 1);
  const alloc2 = getAllocatedJP(project.atp, 2);
  const eff1 = getEffectiveJP(project, 1);
  const eff2 = getEffectiveJP(project, 2);

  const val1 = formatJpValidation(alloc1, eff1);
  const val2 = formatJpValidation(alloc2, eff2);

  const handleExport = async () => {
    if (!project.atp.length) {
      notify('error', 'Data ATP masih kosong, Prota belum dapat diekspor.');
      return;
    }
    try {
      await exportProtaDocx(profile, project);
      notify('success', 'File Prota (.docx) berhasil diunduh!');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal ekspor Prota.');
    }
  };

  const renderValidationBanner = (sem: 1 | 2, v: ReturnType<typeof formatJpValidation>) => {
    const ok = v.status === 'match';
    return (
      <div
        className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-xs ${
          ok
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : v.status === 'over'
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}
      >
        {ok ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${v.status === 'over' ? 'text-rose-600' : 'text-amber-600'}`} />
        )}
        <div>
          <p className="font-bold">Semester {sem} ({sem === 1 ? 'Ganjil' : 'Genap'})</p>
          <p className="mt-0.5">{v.message}</p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">Modul 3</span>
          <h2 className="text-2xl font-bold text-slate-900">Program Tahunan (Prota)</h2>
          <p className="text-sm text-slate-500">
            Rekap 100% otomatis dari data ATP &amp; divalidasi langsung terhadap Kalender Akademik.
          </p>
        </div>
        <button
          onClick={handleExport}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow"
        >
          <Download className="w-4 h-4" /> Export Prota (.docx)
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">Semester 1 (Ganjil)</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-extrabold text-brand-800">{alloc1}</span>
            <span className="text-sm text-slate-500">/ {eff1} JP efektif</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">{countEffectiveWeeks(project.calendar, 1)} minggu efektif × {project.jpPerMinggu} JP</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">Semester 2 (Genap)</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-extrabold text-brand-800">{alloc2}</span>
            <span className="text-sm text-slate-500">/ {eff2} JP efektif</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">{countEffectiveWeeks(project.calendar, 2)} minggu efektif × {project.jpPerMinggu} JP</p>
        </div>
        <div className="bg-gradient-to-br from-brand-900 to-edu-700 text-white rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-blue-100 uppercase">Total Tahunan</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-extrabold">{alloc1 + alloc2}</span>
            <span className="text-sm text-blue-100">/ {eff1 + eff2} JP efektif</span>
          </div>
          <p className="text-xs text-blue-100 mt-1">{project.atp.length} Tujuan Pembelajaran terdata</p>
        </div>
      </div>

      {/* Validations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {renderValidationBanner(1, val1)}
        {renderValidationBanner(2, val2)}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm border-collapse min-w-[680px]">
            <thead className="bg-brand-900 text-white text-xs uppercase">
              <tr>
                <th className="p-3 w-12 text-center">No</th>
                <th className="p-3 w-28 text-center">Kode TP</th>
                <th className="p-3 text-left">Tujuan Pembelajaran</th>
                <th className="p-3 text-left w-60">Lingkup Materi</th>
                <th className="p-3 w-28 text-center">Alokasi (JP)</th>
              </tr>
            </thead>
            <tbody>
              {[
                { sem: 1 as const, label: 'SEMESTER 1 (GANJIL)', list: sem1Tps, sum: alloc1 },
                { sem: 2 as const, label: 'SEMESTER 2 (GENAP)', list: sem2Tps, sum: alloc2 },
              ].map((block) => (
                <React.Fragment key={block.sem}>
                  <tr className="bg-slate-100 border-y border-slate-200">
                    <td colSpan={5} className="px-4 py-2 font-bold text-slate-800 text-xs tracking-wide">
                      {block.label}
                    </td>
                  </tr>
                  {block.list.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-slate-400 text-xs">
                        Belum ada TP di Semester {block.sem}.
                      </td>
                    </tr>
                  ) : (
                    block.list.map((tp, idx) => (
                      <tr key={tp.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-3 text-center text-slate-500">{idx + 1}</td>
                        <td className="p-3 text-center font-bold text-brand-800">{tp.kode}</td>
                        <td className="p-3 text-slate-700">{tp.tujuan}</td>
                        <td className="p-3 text-slate-600 font-medium">{tp.materiPokok}</td>
                        <td className="p-3 text-center font-bold text-slate-900">{tp.jp} JP</td>
                      </tr>
                    ))
                  )}
                  <tr className="bg-blue-50/70 border-b border-slate-200 font-bold">
                    <td colSpan={4} className="px-4 py-2.5 text-right text-xs uppercase text-brand-900">
                      Jumlah JP Semester {block.sem}
                    </td>
                    <td className="p-2.5 text-center text-brand-900">{block.sum} JP</td>
                  </tr>
                </React.Fragment>
              ))}
              <tr className="bg-emerald-700 text-white font-bold">
                <td colSpan={4} className="px-4 py-3 text-right text-xs uppercase tracking-wider">
                  Total Alokasi Waktu Tahunan
                </td>
                <td className="p-3 text-center text-base">{alloc1 + alloc2} JP</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
