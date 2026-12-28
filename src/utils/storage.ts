import { AppState, GlobalProfile, Project } from '../types/app';
import { createDefaultCalendar, STORAGE_KEY } from '../data/constants';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createEmptyProfile(): GlobalProfile {
  return {
    schoolName: 'SD Negeri 172/III Pesisir Bukit',
    schoolAddress: 'Jl. Pendidikan No. 12, Pesisir Bukit',
    regency: 'Kota Sungai Penuh',
    logoBase64: '',
    principalName: '',
    principalNip: '',
    teacherName: '',
    teacherNip: '',
    defaultPaperSize: 'A4',
    aiProvider: 'gemini',
    geminiApiKey: '',
    geminiModel: 'gemini-3.8-flash',
    customGeminiModel: '',
    customApiBaseUrl: 'https://nbytes.id/v1',
    customApiKey: '',
    customApiModel: 'deepseek-v4.1-flash-hemat',
  };
}

export function createBlankProject(overrides?: Partial<Project>): Project {
  const now = new Date().toISOString();
  return {
    id: uid('proj'),
    name: overrides?.name || 'Proyek Perangkat Ajar Baru',
    mapel: overrides?.mapel || 'IPAS',
    kelas: overrides?.kelas || '5',
    fase: overrides?.fase || 'C',
    tahunAjaran: overrides?.tahunAjaran || '2026/2027',
    jpPerMinggu: overrides?.jpPerMinggu || 4,
    jpPerPertemuan: overrides?.jpPerPertemuan || 2,
    cps: overrides?.cps || [],
    atp: overrides?.atp || [],
    calendar: overrides?.calendar || createDefaultCalendar(),
    promes: overrides?.promes || {},
    modulAjar: overrides?.modulAjar || [],
    assessments: overrides?.assessments || [],
    students: overrides?.students || [],
    scores: overrides?.scores || {},
    updatedAt: now,
  };
}

export function createInitialState(): AppState {
  return {
    version: 1,
    globalProfile: createEmptyProfile(),
    projects: [],
    activeProjectId: null,
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object') return createInitialState();
    const mergedProfile = { ...createEmptyProfile(), ...(parsed.globalProfile || {}) };
    if (mergedProfile.customApiModel === 'deepseek-v4.1-flash-1017-hemat') {
      mergedProfile.customApiModel = 'deepseek-v4.1-flash-hemat';
    }
    if (mergedProfile.geminiModel === 'gemini-2.5-flash' || mergedProfile.geminiModel === 'gemini-2.0-flash') {
      mergedProfile.geminiModel = 'gemini-3.8-flash';
    }
    return {
      version: parsed.version || 1,
      globalProfile: mergedProfile,
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      activeProjectId: parsed.activeProjectId ?? (parsed.projects?.[0]?.id || null),
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Gagal menyimpan ke localStorage:', err);
  }
}

export function exportStateJson(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `backup-perangkat-ajar-km-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedState(text: string): AppState {
  const parsed = JSON.parse(text) as Partial<AppState>;
  if (!parsed || !parsed.globalProfile || !Array.isArray(parsed.projects)) {
    throw new Error('Format file backup JSON tidak valid.');
  }
  return {
    version: parsed.version || 1,
    globalProfile: { ...createEmptyProfile(), ...parsed.globalProfile },
    projects: parsed.projects,
    activeProjectId: parsed.activeProjectId || parsed.projects[0]?.id || null,
  };
}
