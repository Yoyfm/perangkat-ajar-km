import { AcademicCalendar, KKTP, PaperSize } from '../types/app';

export const STORAGE_KEY = 'perangkat_ajar_km_state_v1';

export const GEMINI_MODELS = [
  { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Cepat & Disarankan)' },
  { value: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (Stabil)' },
  { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Hemat & Ringan)' },
  { value: 'gemini-4-argon', label: 'Gemini 4 Argon (Analisis Mendalam)' },
  { value: 'custom', label: 'Model Kustom (Input Manual)...' },
];

export const FASE_OPTIONS = [
  { value: 'A', label: 'Fase A (Kelas 1–2 SD)' },
  { value: 'B', label: 'Fase B (Kelas 3–4 SD)' },
  { value: 'C', label: 'Fase C (Kelas 5–6 SD)' },
  { value: 'D', label: 'Fase D (Kelas 7–9 SMP)' },
  { value: 'E', label: 'Fase E (Kelas 10 SMA/SMK)' },
  { value: 'F', label: 'Fase F (Kelas 11–12 SMA/SMK)' },
];

export const DIMENSI_P3 = [
  'Beriman, Bertakwa kepada Tuhan YME, dan Berakhlak Mulia',
  'Berkebinekaan Global',
  'Bergotong Royong',
  'Mandiri',
  'Bernalar Kritis',
  'Kreatif',
];

export const MODEL_PEMBELAJARAN_OPTIONS = [
  'Problem Based Learning (PBL)',
  'Project Based Learning (PjBL)',
  'Discovery Learning',
  'Inquiry Learning',
  'Cooperative Learning',
  'Contextual Teaching and Learning (CTL)',
  'Direct Instruction (Pembelajaran Langsung)',
];

export const PAPER_SIZES_TWIPS: Record<PaperSize, { width: number; height: number; label: string }> = {
  A4: { width: 11906, height: 16838, label: 'A4 (210 × 297 mm)' },
  F4: { width: 12191, height: 18709, label: 'F4 / Folio (215 × 330 mm)' },
};

export const SEMESTER_1_MONTHS = [
  { monthIndex: 7, name: 'Juli', defaultWeeks: 4 },
  { monthIndex: 8, name: 'Agustus', defaultWeeks: 4 },
  { monthIndex: 9, name: 'September', defaultWeeks: 4 },
  { monthIndex: 10, name: 'Oktober', defaultWeeks: 5 },
  { monthIndex: 11, name: 'November', defaultWeeks: 4 },
  { monthIndex: 12, name: 'Desember', defaultWeeks: 4 },
];

export const SEMESTER_2_MONTHS = [
  { monthIndex: 1, name: 'Januari', defaultWeeks: 4 },
  { monthIndex: 2, name: 'Februari', defaultWeeks: 4 },
  { monthIndex: 3, name: 'Maret', defaultWeeks: 4 },
  { monthIndex: 4, name: 'April', defaultWeeks: 4 },
  { monthIndex: 5, name: 'Mei', defaultWeeks: 5 },
  { monthIndex: 6, name: 'Juni', defaultWeeks: 4 },
];

export function createDefaultCalendar(): AcademicCalendar {
  return {
    semester1: SEMESTER_1_MONTHS.map((m) => ({
      monthIndex: m.monthIndex,
      name: m.name,
      weeks: Array.from({ length: m.defaultWeeks }, (_, i) => {
        const weekNum = i + 1;
        let effective = true;
        let note = '';
        if (m.monthIndex === 7 && weekNum === 1) {
          effective = false;
          note = 'Libur Semester Genap / MPLS';
        } else if (m.monthIndex === 9 && weekNum === 4) {
          effective = false;
          note = 'STS (Sumatif Tengah Semester)';
        } else if (m.monthIndex === 12 && weekNum >= 2) {
          effective = false;
          note = weekNum === 2 ? 'SAS (Sumatif Akhir Semester)' : 'Libur Semester Ganjil';
        }
        return { weekNum, effective, note };
      }),
    })),
    semester2: SEMESTER_2_MONTHS.map((m) => ({
      monthIndex: m.monthIndex,
      name: m.name,
      weeks: Array.from({ length: m.defaultWeeks }, (_, i) => {
        const weekNum = i + 1;
        let effective = true;
        let note = '';
        if (m.monthIndex === 3 && weekNum === 4) {
          effective = false;
          note = 'STS / Perkiraan Libur Ramadan';
        } else if (m.monthIndex === 6 && weekNum >= 2) {
          effective = false;
          note = weekNum === 2 ? 'SAS / UKK' : 'Libur Kenaikan Kelas';
        }
        return { weekNum, effective, note };
      }),
    })),
  };
}

export function createDefaultKKTP(): KKTP {
  return {
    model: 'interval',
    deskripsi: [
      { id: 'd1', kriteria: 'Peserta didik mampu menjelaskan konsep utama dengan tepat.', memadai: true },
      { id: 'd2', kriteria: 'Peserta didik mampu menerapkan konsep dalam konteks kehidupan sehari-hari.', memadai: true },
    ],
    rubrik: [
      {
        id: 'r1',
        aspek: 'Pemahaman Konsep',
        perluBimbingan: 'Belum mampu menyebutkan konsep dasar meski dengan bantuan.',
        cukup: 'Mampu menyebutkan sebagian konsep dasar dengan bantuan guru.',
        baik: 'Mampu menjelaskan konsep utama secara runtut dan tepat.',
        sangatBaik: 'Mampu menjelaskan dan mengaitkan konsep dengan contoh kontekstual.',
      },
    ],
    interval: [
      { id: 'i1', rentang: '0–40%', min: 0, max: 40, label: 'Perlu Bimbingan', tindakLanjut: 'Remedial di seluruh bagian' },
      { id: 'i2', rentang: '41–65%', min: 41, max: 65, label: 'Cukup', tindakLanjut: 'Remedial pada bagian yang diperlukan' },
      { id: 'i3', rentang: '66–85%', min: 66, max: 85, label: 'Baik', tindakLanjut: 'Sudah mencapai ketuntasan, tidak perlu remedial' },
      { id: 'i4', rentang: '86–100%', min: 86, max: 100, label: 'Sangat Baik', tindakLanjut: 'Perlu pengayaan atau tantangan lebih' },
    ],
  };
}

export function getIntervalStatus(score: number, kktp?: KKTP): { label: string; colorClass: string; badgeClass: string } {
  const intervals = kktp?.interval?.length ? kktp.interval : createDefaultKKTP().interval;
  const matched = intervals.find((it) => score >= it.min && score <= it.max);
  const label = matched?.label || (score >= 86 ? 'Sangat Baik' : score >= 66 ? 'Baik' : score >= 41 ? 'Cukup' : 'Perlu Bimbingan');

  if (score >= 86) {
    return { label, colorClass: 'text-emerald-700', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  }
  if (score >= 66) {
    return { label, colorClass: 'text-blue-700', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200' };
  }
  if (score >= 41) {
    return { label, colorClass: 'text-amber-700', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' };
  }
  return { label, colorClass: 'text-rose-700', badgeClass: 'bg-rose-100 text-rose-800 border-rose-200' };
}
