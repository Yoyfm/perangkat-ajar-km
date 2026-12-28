import React, { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  ListOrdered,
  Menu,
  X,
  BarChart3,
} from 'lucide-react';
import { NavTab, Project } from '../types/app';

interface LayoutProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  activeProject: Project | null;
  schoolName: string;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  step: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', step: '0', label: 'Dashboard & Profil', shortLabel: 'Beranda', icon: LayoutDashboard },
  { id: 'cp', step: '1', label: 'Capaian Pembelajaran', shortLabel: 'CP', icon: BookOpen },
  { id: 'atp', step: '2', label: 'ATP & KKTP', shortLabel: 'ATP', icon: ListOrdered },
  { id: 'prota', step: '3', label: 'Program Tahunan', shortLabel: 'Prota', icon: BarChart3 },
  { id: 'promes', step: '4', label: 'Program Semester', shortLabel: 'Promes', icon: CalendarDays },
  { id: 'modul', step: '5', label: 'Modul Ajar & LKPD', shortLabel: 'Modul', icon: FileText },
  { id: 'asesmen', step: '6', label: 'Asesmen & Nilai', shortLabel: 'Nilai', icon: ClipboardCheck },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onChangeTab,
  activeProject,
  schoolName,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isStepDone = (id: NavTab): boolean => {
    if (!activeProject) return false;
    switch (id) {
      case 'dashboard':
        return Boolean(schoolName);
      case 'cp':
        return activeProject.cps.length > 0;
      case 'atp':
        return activeProject.atp.length > 0;
      case 'prota':
        return activeProject.atp.length > 0;
      case 'promes':
        return Object.keys(activeProject.promes).length > 0;
      case 'modul':
        return activeProject.modulAjar.length > 0;
      case 'asesmen':
        return activeProject.assessments.length > 0 || activeProject.students.length > 0;
      default:
        return false;
    }
  };

  const completedSteps = NAV_ITEMS.filter((it) => isStepDone(it.id)).length;
  const progressPct = Math.round((completedSteps / NAV_ITEMS.length) * 100);

  const handleNav = (id: NavTab) => {
    onChangeTab(id);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen flex text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-72 bg-[#081b2b]/85 backdrop-blur-xl border-r border-cyan-300/15 shrink-0 sticky top-0 h-screen shadow-[4px_0_24px_rgba(0,0,0,0.35)]">
        <div className="p-5 border-b border-cyan-300/15">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-sky-500/35 to-cyan-400/20 border border-cyan-300/40 flex items-center justify-center shadow-[0_0_16px_rgba(56,189,248,0.3)] shrink-0">
              <GraduationCap className="w-6 h-6 text-cyan-200" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base leading-tight text-white">Perangkat Ajar KM</h1>
              <p className="text-xs text-cyan-200/75 mt-0.5 truncate max-w-[180px]">
                {schoolName || 'Kurikulum Merdeka'}
              </p>
            </div>
          </div>
          {activeProject && (
            <div className="mt-4 bg-[#0d273c]/75 border border-cyan-300/20 rounded-xl p-2.5 text-xs">
              <p className="text-cyan-200/70">Proyek Aktif:</p>
              <p className="font-semibold text-white truncate">{activeProject.name}</p>
              <div className="mt-2 flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-slate-800/80 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="font-semibold text-[11px] text-cyan-200">{progressPct}%</span>
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 p-3.5 space-y-2.5 overflow-y-auto scrollbar-thin">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const done = isStepDone(item.id);
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active ? 'nav-pill-active text-white' : 'nav-pill-idle text-slate-200/90 hover:text-white'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${
                    active
                      ? 'bg-sky-500/80 text-white shadow-[0_0_10px_rgba(56,189,248,0.5)]'
                      : done
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/30'
                      : 'bg-slate-800/70 text-slate-300 border border-slate-600/40'
                  }`}
                >
                  {done && !active ? <CheckCircle2 className="w-3.5 h-3.5" /> : item.step}
                </span>
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-200' : 'text-sky-300/85'}`} />
                <span className="truncate flex-1 text-left">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-cyan-300/15 text-center text-[11px] text-cyan-100/65">
          <span className="font-semibold text-cyan-200">Create by Yoyi febra</span> • Offline &amp; PWA Ready
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[82vw] bg-[#081b2b] border-r border-cyan-300/20 h-full shadow-2xl flex flex-col z-10">
            <div className="p-4 border-b border-cyan-300/15 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="w-6 h-6 text-cyan-300" />
                <span className="font-bold text-sm">Perangkat Ajar KM</span>
              </div>
              <button onClick={() => setDrawerOpen(false)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-2 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const done = isStepDone(item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active ? 'nav-pill-active text-white' : 'nav-pill-idle text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-cyan-300" />
                    <span className="flex-1 text-left">{item.label}</span>
                    {done && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-cyan-300/15 text-center text-[11px] text-cyan-200/70">
              Create by Yoyi febra
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#081b2b]/90 backdrop-blur-lg border-b border-cyan-300/20 text-white px-4 py-3 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="p-1.5 rounded-lg hover:bg-white/10"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5 text-cyan-200" />
            </button>
            <div className="min-w-0">
              <h1 className="font-bold text-sm truncate">Perangkat Ajar KM</h1>
              <p className="text-[11px] text-cyan-200/75 truncate">
                {activeProject ? activeProject.name : schoolName}
              </p>
            </div>
          </div>
          <span className="text-[11px] bg-cyan-500/20 border border-cyan-400/35 text-cyan-200 px-2.5 py-0.5 rounded-full font-semibold shrink-0">
            {progressPct}%
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 lg:pb-10">
          {children}
          <footer className="mt-8 pt-4 border-t border-cyan-300/10 text-center text-xs text-cyan-100/50">
            Create by <span className="text-cyan-300 font-semibold">Yoyi febra</span> • Perangkat Ajar Kurikulum Merdeka
          </footer>
        </main>

        {/* Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#071928]/95 backdrop-blur-xl border-t border-cyan-300/20 flex items-center justify-around px-1 py-1.5 shadow-lg">
          {NAV_ITEMS.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`flex flex-col items-center justify-center px-2 py-1 rounded-lg text-[10px] font-medium ${
                  active ? 'text-cyan-200 bg-sky-500/25 border border-cyan-400/30' : 'text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            onClick={() => setDrawerOpen(true)}
            className={`flex flex-col items-center justify-center px-2 py-1 rounded-lg text-[10px] font-medium ${
              activeTab === 'modul' || activeTab === 'asesmen'
                ? 'text-cyan-200 bg-sky-500/25 border border-cyan-400/30'
                : 'text-slate-400'
            }`}
          >
            <Menu className="w-4 h-4 mb-0.5" />
            <span>Lainnya</span>
          </button>
        </nav>
      </div>
    </div>
  );
};
