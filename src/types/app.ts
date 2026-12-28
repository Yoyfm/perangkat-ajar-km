export type PaperSize = 'A4' | 'F4';

export type NavTab =
  | 'dashboard'
  | 'cp'
  | 'atp'
  | 'prota'
  | 'promes'
  | 'modul'
  | 'asesmen';

export type KKTPModel = 'deskripsi' | 'rubrik' | 'interval';

export interface KKTPDeskripsiItem {
  id: string;
  kriteria: string;
  memadai: boolean;
}

export interface KKTPRubrikItem {
  id: string;
  aspek: string;
  perluBimbingan: string;
  cukup: string;
  baik: string;
  sangatBaik: string;
}

export interface KKTPIntervalItem {
  id: string;
  rentang: string; // e.g., "0–40%"
  min: number;
  max: number;
  label: string;
  tindakLanjut: string;
}

export interface KKTP {
  model: KKTPModel;
  deskripsi: KKTPDeskripsiItem[];
  rubrik: KKTPRubrikItem[];
  interval: KKTPIntervalItem[];
}

export type AIProvider = 'gemini' | 'openai';

export interface GlobalProfile {
  schoolName: string;
  schoolAddress: string;
  regency: string;
  logoBase64: string;
  principalName: string;
  principalNip: string;
  teacherName: string;
  teacherNip: string;
  defaultPaperSize: PaperSize;
  aiProvider: AIProvider;
  geminiApiKey: string;
  geminiModel: string;
  customGeminiModel: string;
  customApiBaseUrl: string;
  customApiKey: string;
  customApiModel: string;
}

export interface CPItem {
  id: string;
  elemen: string;
  teksCP: string;
}

export interface TPItem {
  id: string;
  kode: string;
  cpId: string;
  tujuan: string;
  materiPokok: string;
  dimensiP3: string[];
  jp: number;
  semester: 1 | 2;
  kktp: KKTP;
}

export interface CalendarWeek {
  weekNum: number; // 1..5
  effective: boolean;
  note: string;
}

export interface CalendarMonth {
  monthIndex: number; // 7..12 for sem 1, 1..6 for sem 2
  name: string;
  weeks: CalendarWeek[];
}

export interface AcademicCalendar {
  semester1: CalendarMonth[];
  semester2: CalendarMonth[];
}

// Key format: `${tpId}__${monthIndex}__${weekNum}` -> JP allocated
export type PromesDistribution = Record<string, number>;

export interface ModulKegiatanPertemuan {
  pertemuanKe: number;
  alokasiMenit: string;
  pendahuluan: string;
  inti: string;
  penutup: string;
}

export interface ModulAjar {
  id: string;
  tpId: string;
  judul: string;
  modelPembelajaran: string;
  saranaMedia: string;
  jumlahPertemuan: number;
  infoUmum: {
    kompetensiAwal: string;
    profilPelajarPancasila: string;
    targetPesertaDidik: string;
    saranaPrasarana: string;
    modelPembelajaran: string;
  };
  komponenInti: {
    tujuanPembelajaran: string;
    pemahamanBermakna: string;
    pertanyaanPemantik: string;
  };
  kegiatan: ModulKegiatanPertemuan[];
  asesmenSingkat: {
    diagnostik: string;
    formatif: string;
    sumatif: string;
  };
  ringkasanMateri: string;
  lkpd: {
    judul: string;
    petunjuk: string;
    aktivitas: string;
  };
  updatedAt: string;
}

export interface KisiKisiItem {
  id: string;
  no: number;
  tpKode: string;
  indikatorSoal: string;
  levelKognitif: string;
  bentukSoal: string;
  nomorSoal: string;
}

export interface SoalItem {
  id: string;
  nomor: number;
  bentuk: 'Pilihan Ganda' | 'Isian Singkat' | 'Uraian';
  pertanyaan: string;
  pilihan?: string[]; // A, B, C, D
  kunciJawaban: string;
  skorMaks: number;
}

export interface Assessment {
  id: string;
  tpId: string;
  judul: string;
  jenis: 'formatif' | 'sumatif';
  lingkupMateri: string;
  kisiKisi: KisiKisiItem[];
  soal: SoalItem[];
  pedomanPenskoran: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  nama: string;
  nisn: string;
}

// Key format: `${studentId}__${tpId}` -> numeric score 0-100
export type StudentScoreMap = Record<string, number>;

export interface Project {
  id: string;
  name: string;
  mapel: string;
  kelas: string;
  fase: string;
  tahunAjaran: string;
  jpPerMinggu: number;
  jpPerPertemuan: number;
  cps: CPItem[];
  atp: TPItem[];
  calendar: AcademicCalendar;
  promes: PromesDistribution;
  modulAjar: ModulAjar[];
  assessments: Assessment[];
  students: Student[];
  scores: StudentScoreMap;
  updatedAt: string;
}

export interface AppState {
  version: number;
  globalProfile: GlobalProfile;
  projects: Project[];
  activeProjectId: string | null;
}
