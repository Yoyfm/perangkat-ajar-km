import React, { useCallback, useEffect, useState } from 'react';
import { AppState, GlobalProfile, NavTab, Project } from './types/app';
import {
  createBlankProject,
  exportStateJson,
  loadState,
  parseImportedState,
  saveState,
  uid,
} from './utils/storage';
import { buildDemoState } from './data/demoData';
import { Layout } from './components/Layout';
import { ToastContainer, ToastMessage } from './components/Toast';
import { DashboardModule } from './components/modules/DashboardModule';
import { CpModule } from './components/modules/CpModule';
import { AtpKktpModule } from './components/modules/AtpKktpModule';
import { ProtaModule } from './components/modules/ProtaModule';
import { PromesModule } from './components/modules/PromesModule';
import { ModulAjarModule } from './components/modules/ModulAjarModule';
import { AsesmenModule } from './components/modules/AsesmenModule';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const activeProject =
    state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0] || null;

  const updateProfile = (patch: Partial<GlobalProfile>) => {
    setState((prev) => ({
      ...prev,
      globalProfile: { ...prev.globalProfile, ...patch },
    }));
  };

  const updateActiveProject = (patch: Partial<Project>) => {
    if (!activeProject) return;
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
      ),
    }));
  };

  const handleCreateProject = (data: {
    name: string;
    mapel: string;
    kelas: string;
    fase: string;
    tahunAjaran: string;
    jpPerMinggu: number;
    jpPerPertemuan: number;
  }) => {
    const proj = createBlankProject(data);
    setState((prev) => ({
      ...prev,
      projects: [proj, ...prev.projects],
      activeProjectId: proj.id,
    }));
    notify('success', `Proyek "${proj.name}" berhasil dibuat!`);
  };

  const handleDuplicateProject = (id: string) => {
    const src = state.projects.find((p) => p.id === id);
    if (!src) return;
    const copy: Project = {
      ...JSON.parse(JSON.stringify(src)),
      id: uid('proj'),
      name: `${src.name} (Salinan)`,
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      projects: [copy, ...prev.projects],
      activeProjectId: copy.id,
    }));
    notify('success', `Proyek berhasil diduplikasi.`);
  };

  const handleDeleteProject = (id: string) => {
    const remaining = state.projects.filter((p) => p.id !== id);
    setState((prev) => ({
      ...prev,
      projects: remaining,
      activeProjectId: prev.activeProjectId === id ? remaining[0]?.id || null : prev.activeProjectId,
    }));
    notify('info', 'Proyek dihapus.');
  };

  const handleLoadDemo = () => {
    const demoState = buildDemoState(state);
    setState(demoState);
    notify('success', 'Data Demo lengkap (IPAS Kelas 5 — SD Negeri 172/III Pesisir Bukit) berhasil dimuat!');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const imported = parseImportedState(text);
      setState(imported);
      notify('success', 'Backup data JSON berhasil dipulihkan!');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal membaca file backup JSON.');
    }
  };

  const renderMissingProjectPrompt = () => (
    <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 p-10 text-center space-y-3">
      <h3 className="font-bold text-lg text-slate-800">Belum Ada Proyek Aktif</h3>
      <p className="text-sm text-slate-500 max-w-md mx-auto">
        Silakan buat proyek perangkat ajar baru atau muat data contoh (Demo) terlebih dahulu di halaman Dashboard.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <button
          onClick={() => setActiveTab('dashboard')}
          className="px-4 py-2 rounded-xl bg-brand-800 text-white text-sm font-semibold"
        >
          Ke Dashboard
        </button>
        <button
          onClick={() => {
            handleLoadDemo();
            setActiveTab('cp');
          }}
          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
        >
          Muat Data Demo
        </button>
      </div>
    </div>
  );

  return (
    <Layout
      activeTab={activeTab}
      onChangeTab={setActiveTab}
      activeProject={activeProject}
      schoolName={state.globalProfile.schoolName}
    >
      {activeTab === 'dashboard' && (
        <DashboardModule
          profile={state.globalProfile}
          projects={state.projects}
          activeProject={activeProject}
          onUpdateProfile={updateProfile}
          onCreateProject={handleCreateProject}
          onSelectProject={(id) => setState((prev) => ({ ...prev, activeProjectId: id }))}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onLoadDemo={handleLoadDemo}
          onExportJson={() => {
            exportStateJson(state);
            notify('success', 'File backup JSON berhasil diunduh.');
          }}
          onImportJson={handleImportJson}
          onNavigate={setActiveTab}
          notify={notify}
        />
      )}

      {activeTab === 'cp' &&
        (activeProject ? (
          <CpModule
            profile={state.globalProfile}
            project={activeProject}
            onUpdateProject={updateActiveProject}
            onNavigate={setActiveTab}
            notify={notify}
          />
        ) : (
          renderMissingProjectPrompt()
        ))}

      {activeTab === 'atp' &&
        (activeProject ? (
          <AtpKktpModule
            profile={state.globalProfile}
            project={activeProject}
            onUpdateProject={updateActiveProject}
            notify={notify}
          />
        ) : (
          renderMissingProjectPrompt()
        ))}

      {activeTab === 'prota' &&
        (activeProject ? (
          <ProtaModule
            profile={state.globalProfile}
            project={activeProject}
            notify={notify}
          />
        ) : (
          renderMissingProjectPrompt()
        ))}

      {activeTab === 'promes' &&
        (activeProject ? (
          <PromesModule
            profile={state.globalProfile}
            project={activeProject}
            onUpdateProject={updateActiveProject}
            notify={notify}
          />
        ) : (
          renderMissingProjectPrompt()
        ))}

      {activeTab === 'modul' &&
        (activeProject ? (
          <ModulAjarModule
            profile={state.globalProfile}
            project={activeProject}
            onUpdateProject={updateActiveProject}
            notify={notify}
          />
        ) : (
          renderMissingProjectPrompt()
        ))}

      {activeTab === 'asesmen' &&
        (activeProject ? (
          <AsesmenModule
            profile={state.globalProfile}
            project={activeProject}
            onUpdateProject={updateActiveProject}
            notify={notify}
          />
        ) : (
          renderMissingProjectPrompt()
        ))}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </Layout>
  );
}
