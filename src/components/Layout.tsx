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
    <div className="min-h-screen flex bg-slate-50 text-slate-800">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-72 bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        <div className="p-5 border-b border-slate-200 bg-gradient-to-br from-brand-900 to-edu-700 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight">Perangkat Ajar KM</h1>
              <p className="text-xs text-blue-100 mt-0.5 truncate max-w-[180px]">
                {schoolName || 'Kurikulum Merdeka'}
              </p>
            </div>
          </div>
          {activeProject && (
            <div className="mt-4 bg-white/10 rounded-lg p-2.5 text-xs">
              <p className="text-blue-100">Proyek Aktif:</p>
              <p className="font-semibold text-white truncate">{activeProject.name}</p>
              <div className="mt-2 flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-white/20 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-300 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="font-semibold text-[11px]">{progressPct}%</span>
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto scrollbar-thin">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const done = isStepDone(item.id);
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-brand-50 text-brand-800 border border-brand-200 shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                    active
                      ? 'bg-brand-800 text-white'
                      : done
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {done && !active ? <CheckCircle2 className="w-3.5 h-3.5" /> : item.step}
                </span>
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate flex-1 text-left">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 text-center text-[11px] text-slate-400">
          Create by : Yfm • Offline &amp; PWA Ready
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[82vw] bg-white h-full shadow-2xl flex flex-col z-10">
            <div className="p-4 bg-brand-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="w-6 h-6" />
                <span className="font-bold text-sm">Perangkat Ajar KM</span>
              </div>
              <button onClick={() => setDrawerOpen(false)} className="p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const done = isStepDone(item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active ? 'bg-brand-50 text-brand-800 border border-brand-200' : 'text-slate-700'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="flex-1 text-left">{item.label}</span>
                    {done && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-brand-900 text-white px-4 py-3 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="p-1.5 rounded-lg hover:bg-white/10"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-bold text-sm truncate">Perangkat Ajar KM</h1>
              <p className="text-[11px] text-blue-200 truncate">
                {activeProject ? activeProject.name : schoolName}
              </p>
            </div>
          </div>
          <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded-full font-semibold shrink-0">
            {progressPct}%
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 lg:pb-10">
          {children}
        </main>

        {/* Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-slate-200 flex items-center justify-around px-1 py-1.5 shadow-lg">
          {NAV_ITEMS.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`flex flex-col items-center justify-center px-2 py-1 rounded-lg text-[10px] font-medium ${
                  active ? 'text-brand-800 bg-brand-50' : 'text-slate-500'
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
                ? 'text-brand-800 bg-brand-50'
                : 'text-slate-500'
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
