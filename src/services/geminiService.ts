import {
  Assessment,
  CPItem,
  GlobalProfile,
  KKTP,
  KKTPModel,
  ModulAjar,
  Project,
  TPItem,
} from '../types/app';
import { createDefaultKKTP } from '../data/constants';
import { uid } from '../utils/storage';
import { autoDistributePromes, getEffectiveJP } from '../utils/calendar';

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url: string, init: RequestInit, maxRetries = 2): Promise<Response> {
  let attempt = 0;
  while (true) {
    const res = await fetch(url, init);
    if ((res.status === 429 || res.status === 503) && attempt < maxRetries) {
      attempt += 1;
      await sleep(2000 * attempt);
      continue;
    }
    return res;
  }
}

function getActiveModel(profile: GlobalProfile): string {
  if (profile.geminiModel === 'custom') {
    const m = profile.customGeminiModel.trim();
    return m || 'gemini-3.8-flash';
  }
  return profile.geminiModel || 'gemini-3.8-flash';
}

export async function listAvailableModels(profile: GlobalProfile): Promise<string[]> {
  if (profile.aiProvider === 'openai') {
    const apiKey = (profile.customApiKey || '').trim();
    const baseUrl = (profile.customApiBaseUrl || 'https://nbytes.id/v1').trim().replace(/\/+$/, '');
    if (!apiKey) {
      throw new Error('Isi API Key Custom / nbytes.id terlebih dahulu.');
    }
    const res = await fetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      throw new Error(`Gagal memuat daftar model (${res.status}).`);
    }
    const data = await res.json();
    const list: string[] = Array.isArray(data?.data)
      ? data.data.map((m: { id?: string }) => String(m?.id || '')).filter(Boolean)
      : [];
    return list;
  }

  const apiKey = profile.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error('Isi API Key Gemini terlebih dahulu.');
  }
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
  );
  if (!res.ok) {
    throw new Error(`Gagal memuat daftar model Gemini (${res.status}).`);
  }
  const data = await res.json();
  const models: Array<{ name?: string; supportedGenerationMethods?: string[] }> = Array.isArray(data?.models)
    ? data.models
    : [];
  return models
    .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
    .map((m) => String(m.name || '').replace(/^models\//, ''))
    .filter(Boolean);
}

function stripCodeFences(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

function safeJsonParse<T>(rawText: string): T {
  const cleaned = stripCodeFences(rawText);
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // Attempt extracting the outermost JSON object or array
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      return JSON.parse(cleaned.slice(firstBracket, lastBracket + 1)) as T;
    }
    throw new Error('Output AI tidak berformat JSON yang valid. Silakan coba lagi.');
  }
}

async function callOpenAICompatible(profile: GlobalProfile, prompt: string, expectJson = true): Promise<string> {
  const apiKey = (profile.customApiKey || '').trim();
  const baseUrl = (profile.customApiBaseUrl || 'https://nbytes.id/v1').trim().replace(/\/+$/, '');
  const model = (profile.customApiModel || 'deepseek-v4.1-flash-hemat').trim();

  if (!apiKey) {
    throw new Error('API Key Custom / nbytes.id belum diisi. Silakan masukkan API Key di menu Dashboard & Pengaturan.');
  }
  if (!baseUrl) {
    throw new Error('URL Endpoint API belum diisi.');
  }

  const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
  const systemMsg = expectJson
    ? 'Anda adalah asisten Kurikulum Merdeka. Balas HANYA dengan JSON murni yang valid tanpa teks pembuka/penutup atau markdown code fence.'
    : 'Anda adalah asisten Kurikulum Merdeka yang membantu menyusun perangkat ajar.';

  let res: Response;
  try {
    res = await fetchWithRetry(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        messages: [
          { role: 'system', content: systemMsg },
          { role: 'user', content: prompt },
        ],
      }),
    });
  } catch {
    throw new Error(`Gagal terhubung ke endpoint ${endpoint}. Periksa koneksi internet atau dukungan CORS server API.`);
  }

  if (!res.ok) {
    let errDetail = '';
    try {
      const errData = await res.json();
      errDetail = errData?.error?.message || errData?.message || '';
    } catch {
      errDetail = '';
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error(`API Key tidak valid atau ditolak (${res.status}). ${errDetail}`.trim());
    }
    if (res.status === 404) {
      throw new Error(`Endpoint atau model "${model}" tidak ditemukan (404). ${errDetail}`.trim());
    }
    if (res.status === 429) {
      throw new Error('Kuota / rate limit API tercapai (429). Tunggu sebentar lalu coba lagi.');
    }
    throw new Error(`API mengembalikan error (${res.status}). ${errDetail}`.trim());
  }

  const data = await res.json();
  const text: string | undefined = data?.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('Server API tidak mengembalikan konten teks.');
  }
  return text;
}

async function callGemini(profile: GlobalProfile, prompt: string, expectJson = true): Promise<string> {
  if (profile.aiProvider === 'openai') {
    return callOpenAICompatible(profile, prompt, expectJson);
  }

  const apiKey = profile.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error('Gemini API Key belum diisi. Silakan masukkan API Key di menu Dashboard & Pengaturan.');
  }

  const model = getActiveModel(profile);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.4,
      ...(expectJson ? { responseMimeType: 'application/json' } : {}),
    },
  };

  let res: Response;
  try {
    res = await fetchWithRetry(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Gagal terhubung ke server Gemini API. Periksa koneksi internet Anda.');
  }

  if (!res.ok) {
    let errDetail = '';
    try {
      const errData = await res.json();
      errDetail = errData?.error?.message || '';
    } catch {
      errDetail = '';
    }
    if (res.status === 400 || res.status === 403) {
      throw new Error(`API Key tidak valid atau tidak memiliki izin (${res.status}). ${errDetail}`.trim());
    }
    if (res.status === 404) {
      throw new Error(`Model "${model}" tidak ditemukan (404). Coba pilih model lain di Pengaturan.`);
    }
    if (res.status === 429) {
      throw new Error('Kuota Gemini API sedang penuh / rate limit tercapai (429). Tunggu sebentar lalu coba lagi.');
    }
    throw new Error(`Gemini API mengembalikan error (${res.status}). ${errDetail}`.trim());
  }

  const data = await res.json();
  const text: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini API tidak mengembalikan konten teks.');
  }
  return text;
}

export async function testGeminiConnection(profile: GlobalProfile): Promise<string> {
  const isCustom = profile.aiProvider === 'openai';
  const model = isCustom ? (profile.customApiModel || 'deepseek-v4.1-flash-hemat').trim() : getActiveModel(profile);
  const text = await callGemini(profile, 'Balas hanya dengan JSON: {"status":"ok","pesan":"Koneksi berhasil"}', true);
  const parsed = safeJsonParse<{ status?: string; pesan?: string }>(text);
  const providerLabel = isCustom ? 'OpenAI-Compatible' : 'Gemini';
  return `${parsed.pesan || 'Koneksi berhasil'} (${providerLabel} • Model: ${model})`;
}

export async function generateAtpFromCp(
  profile: GlobalProfile,
  project: Project,
  cps: CPItem[],
  targetSem1JP: number,
  targetSem2JP: number
): Promise<TPItem[]> {
  if (!cps.length) {
    throw new Error('Tambahkan minimal 1 Elemen CP resmi terlebih dahulu.');
  }

  const cpBlock = cps
    .map((c, idx) => `CP ${idx + 1} | id: "${c.id}" | Elemen: "${c.elemen}"\nTeks CP: ${c.teksCP}`)
    .join('\n\n');

  const prompt = `Anda adalah pakar Kurikulum Merdeka Indonesia.
Tugas Anda: pecah HANYA dari teks CP resmi berikut (JANGAN mengarang CP baru!) menjadi daftar Alur Tujuan Pembelajaran (ATP) lengkap dengan KKTP untuk:
- Mata Pelajaran: ${project.mapel}
- Kelas: ${project.kelas} (Fase ${project.fase})
- JP per Minggu: ${project.jpPerMinggu}
- Target Total JP Semester 1: sekitar ${targetSem1JP} JP
- Target Total JP Semester 2: sekitar ${targetSem2JP} JP

DAFTAR CP RESMI (GROUNDING WAJIB):
${cpBlock}

Keluarkan output HANYA berupa JSON murni dengan skema:
{
  "atp": [
    {
      "kode": "TP ${project.kelas}.1",
      "cpId": "<salin persis id CP asal dari daftar di atas>",
      "tujuan": "Tujuan pembelajaran terukur dengan KKO...",
      "materiPokok": "Judul materi pokok ringkas",
      "dimensiP3": ["Bernalar Kritis", "Mandiri"],
      "jp": 16,
      "semester": 1,
      "kktpDeskripsi": ["Kriteria 1", "Kriteria 2"],
      "kktpRubrikAspek": "Aspek utama yang dinilai",
      "kktpRubrikPerluBimbingan": "...",
      "kktpRubrikCukup": "...",
      "kktpRubrikBaik": "...",
      "kktpRubrikSangatBaik": "..."
    }
  ]
}
Buat 6 hingga 8 TP yang terdistribusi merata antara semester 1 dan 2.`;

  const raw = await callGemini(profile, prompt, true);
  const parsed = safeJsonParse<{
    atp: Array<{
      kode?: string;
      cpId?: string;
      tujuan?: string;
      materiPokok?: string;
      dimensiP3?: string[];
      jp?: number;
      semester?: number;
      kktpDeskripsi?: string[];
      kktpRubrikAspek?: string;
      kktpRubrikPerluBimbingan?: string;
      kktpRubrikCukup?: string;
      kktpRubrikBaik?: string;
      kktpRubrikSangatBaik?: string;
    }>;
  }>(raw);

  if (!Array.isArray(parsed.atp) || !parsed.atp.length) {
    throw new Error('AI tidak menghasilkan daftar ATP. Silakan coba lagi.');
  }

  return parsed.atp.map((item, idx) => {
    const validCp = cps.find((c) => c.id === item.cpId) || cps[0];
    const baseKktp = createDefaultKKTP();
    const kktp: KKTP = {
      model: 'interval',
      deskripsi: Array.isArray(item.kktpDeskripsi) && item.kktpDeskripsi.length
        ? item.kktpDeskripsi.map((k) => ({ id: uid('dk'), kriteria: String(k), memadai: true }))
        : baseKktp.deskripsi,
      rubrik: [
        {
          id: uid('rb'),
          aspek: item.kktpRubrikAspek || 'Pemahaman & Penerapan Konsep',
          perluBimbingan: item.kktpRubrikPerluBimbingan || baseKktp.rubrik[0].perluBimbingan,
          cukup: item.kktpRubrikCukup || baseKktp.rubrik[0].cukup,
          baik: item.kktpRubrikBaik || baseKktp.rubrik[0].baik,
          sangatBaik: item.kktpRubrikSangatBaik || baseKktp.rubrik[0].sangatBaik,
        },
      ],
      interval: baseKktp.interval,
    };

    return {
      id: uid('tp'),
      kode: item.kode || `TP ${project.kelas}.${idx + 1}`,
      cpId: validCp.id,
      tujuan: item.tujuan || 'Tujuan Pembelajaran',
      materiPokok: item.materiPokok || 'Materi Pokok',
      dimensiP3: Array.isArray(item.dimensiP3) && item.dimensiP3.length ? item.dimensiP3 : ['Bernalar Kritis'],
      jp: Math.max(2, Number(item.jp) || project.jpPerMinggu * 2),
      semester: item.semester === 2 ? 2 : 1,
      kktp,
    };
  });
}

export async function generateKktpWithAi(
  profile: GlobalProfile,
  project: Project,
  tp: TPItem,
  model: KKTPModel
): Promise<KKTP> {
  const prompt = `Anda adalah pakar asesmen Kurikulum Merdeka Indonesia.
Buatkan KKTP (Kriteria Ketercapaian Tujuan Pembelajaran) lengkap untuk:
- Mapel: ${project.mapel} Kelas ${project.kelas} (Fase ${project.fase})
- Kode TP: ${tp.kode}
- Tujuan Pembelajaran: ${tp.tujuan}
- Materi Pokok: ${tp.materiPokok}

Keluarkan output HANYA JSON murni:
{
  "deskripsi": ["Kriteria 1 yang teramati", "Kriteria 2", "Kriteria 3"],
  "rubrik": [
    {
      "aspek": "Aspek Penilaian 1",
      "perluBimbingan": "Deskripsi level 1",
      "cukup": "Deskripsi level 2",
      "baik": "Deskripsi level 3",
      "sangatBaik": "Deskripsi level 4"
    },
    {
      "aspek": "Aspek Penilaian 2",
      "perluBimbingan": "Deskripsi level 1",
      "cukup": "Deskripsi level 2",
      "baik": "Deskripsi level 3",
      "sangatBaik": "Deskripsi level 4"
    }
  ],
  "interval": [
    {"rentang": "0–40%", "min": 0, "max": 40, "label": "Perlu Bimbingan", "tindakLanjut": "..."},
    {"rentang": "41–65%", "min": 41, "max": 65, "label": "Cukup", "tindakLanjut": "..."},
    {"rentang": "66–85%", "min": 66, "max": 85, "label": "Baik", "tindakLanjut": "..."},
    {"rentang": "86–100%", "min": 86, "max": 100, "label": "Sangat Baik", "tindakLanjut": "..."}
  ]
}`;

  const raw = await callGemini(profile, prompt, true);
  const parsed = safeJsonParse<{
    deskripsi?: string[];
    rubrik?: Array<{
      aspek: string;
      perluBimbingan: string;
      cukup: string;
      baik: string;
      sangatBaik: string;
    }>;
    interval?: Array<{
      rentang: string;
      min: number;
      max: number;
      label: string;
      tindakLanjut: string;
    }>;
  }>(raw);

  const fallback = createDefaultKKTP();
  return {
    model,
    deskripsi: Array.isArray(parsed.deskripsi) && parsed.deskripsi.length
      ? parsed.deskripsi.map((d) => ({ id: uid('dk'), kriteria: String(d), memadai: true }))
      : fallback.deskripsi,
    rubrik: Array.isArray(parsed.rubrik) && parsed.rubrik.length
      ? parsed.rubrik.map((r) => ({ id: uid('rb'), ...r }))
      : fallback.rubrik,
    interval: Array.isArray(parsed.interval) && parsed.interval.length
      ? parsed.interval.map((it) => ({ id: uid('iv'), ...it }))
      : fallback.interval,
  };
}

export async function generateModulAjarWithAi(
  profile: GlobalProfile,
  project: Project,
  tp: TPItem,
  cp: CPItem | undefined,
  options: { modelPembelajaran: string; saranaMedia: string; jumlahPertemuan: number }
): Promise<ModulAjar> {
  const prompt = `Anda adalah penyusun Modul Ajar Kurikulum Merdeka yang profesional dan ramah guru.
Susun Modul Ajar lengkap berdasarkan data grounding berikut:
- Sekolah: ${profile.schoolName}
- Mapel / Kelas / Fase: ${project.mapel} / Kelas ${project.kelas} / Fase ${project.fase}
- Elemen CP: ${cp?.elemen || '-'}
- Teks CP: ${cp?.teksCP || '-'}
- Kode TP: ${tp.kode}
- Tujuan Pembelajaran: ${tp.tujuan}
- Materi Pokok: ${tp.materiPokok}
- Alokasi Waktu TP: ${tp.jp} JP
- Profil Pelajar Pancasila: ${tp.dimensiP3.join(', ')}
- Model Pembelajaran: ${options.modelPembelajaran}
- Sarana / Media Lokal: ${options.saranaMedia || 'Menyesuaikan lingkungan sekolah'}
- Jumlah Pertemuan: ${options.jumlahPertemuan}

Keluarkan output HANYA JSON murni sesuai skema:
{
  "judul": "Judul Modul Ajar menarik",
  "infoUmum": {
    "kompetensiAwal": "...",
    "profilPelajarPancasila": "...",
    "targetPesertaDidik": "...",
    "saranaPrasarana": "...",
    "modelPembelajaran": "${options.modelPembelajaran}"
  },
  "komponenInti": {
    "tujuanPembelajaran": "...",
    "pemahamanBermakna": "...",
    "pertanyaanPemantik": "..."
  },
  "kegiatan": [
    {
      "pertemuanKe": 1,
      "alokasiMenit": "${project.jpPerPertemuan} JP",
      "pendahuluan": "...",
      "inti": "Susun langkah inti sesuai sintaks ${options.modelPembelajaran}...",
      "penutup": "..."
    }
  ],
  "asesmenSingkat": {
    "diagnostik": "...",
    "formatif": "...",
    "sumatif": "..."
  },
  "ringkasanMateri": "Ringkasan materi siap dibaca peserta didik...",
  "lkpd": {
    "judul": "Judul LKPD",
    "petunjuk": "Langkah pengerjaan LKPD...",
    "aktivitas": "Aktivitas/soal LKPD siap cetak..."
  }
}
Pastikan array "kegiatan" berisi tepat ${options.jumlahPertemuan} pertemuan.`;

  const raw = await callGemini(profile, prompt, true);
  const parsed = safeJsonParse<Partial<ModulAjar>>(raw);

  return {
    id: uid('mod'),
    tpId: tp.id,
    judul: parsed.judul || `Modul Ajar ${project.mapel}: ${tp.materiPokok}`,
    modelPembelajaran: options.modelPembelajaran,
    saranaMedia: options.saranaMedia,
    jumlahPertemuan: options.jumlahPertemuan,
    infoUmum: {
      kompetensiAwal: parsed.infoUmum?.kompetensiAwal || 'Peserta didik memahami konsep dasar sebelumnya.',
      profilPelajarPancasila: parsed.infoUmum?.profilPelajarPancasila || tp.dimensiP3.join(', '),
      targetPesertaDidik: parsed.infoUmum?.targetPesertaDidik || 'Peserta didik reguler.',
      saranaPrasarana: parsed.infoUmum?.saranaPrasarana || options.saranaMedia || 'Buku teks, papan tulis, LKPD.',
      modelPembelajaran: parsed.infoUmum?.modelPembelajaran || options.modelPembelajaran,
    },
    komponenInti: {
      tujuanPembelajaran: parsed.komponenInti?.tujuanPembelajaran || tp.tujuan,
      pemahamanBermakna: parsed.komponenInti?.pemahamanBermakna || '',
      pertanyaanPemantik: parsed.komponenInti?.pertanyaanPemantik || '',
    },
    kegiatan: Array.isArray(parsed.kegiatan) && parsed.kegiatan.length
      ? parsed.kegiatan
      : [
          {
            pertemuanKe: 1,
            alokasiMenit: `${project.jpPerPertemuan} JP`,
            pendahuluan: 'Salam, doa, apersepsi, penyampaian tujuan.',
            inti: `Kegiatan inti dengan model ${options.modelPembelajaran}.`,
            penutup: 'Refleksi, simpulan, doa penutup.',
          },
        ],
    asesmenSingkat: {
      diagnostik: parsed.asesmenSingkat?.diagnostik || '',
      formatif: parsed.asesmenSingkat?.formatif || '',
      sumatif: parsed.asesmenSingkat?.sumatif || '',
    },
    ringkasanMateri: parsed.ringkasanMateri || '',
    lkpd: {
      judul: parsed.lkpd?.judul || `LKPD: ${tp.materiPokok}`,
      petunjuk: parsed.lkpd?.petunjuk || '',
      aktivitas: parsed.lkpd?.aktivitas || '',
    },
    updatedAt: new Date().toISOString(),
  };
}

export async function generateAssessmentWithAi(
  profile: GlobalProfile,
  project: Project,
  tp: TPItem,
  options: { jenis: 'formatif' | 'sumatif'; jumlahPG: number; jumlahIsian: number; jumlahUraian: number }
): Promise<Assessment> {
  const prompt = `Anda adalah pakar asesmen Kurikulum Merdeka.
Susun Kisi-Kisi, Paket Soal, Kunci Jawaban, dan Pedoman Penskoran untuk:
- Mapel / Kelas / Fase: ${project.mapel} / Kelas ${project.kelas} / Fase ${project.fase}
- Jenis Asesmen: ${options.jenis === 'formatif' ? 'Formatif' : 'Sumatif'}
- Kode TP: ${tp.kode}
- Tujuan Pembelajaran: ${tp.tujuan}
- Materi Pokok: ${tp.materiPokok}
- Komposisi Soal: ${options.jumlahPG} Pilihan Ganda (4 opsi A-D), ${options.jumlahIsian} Isian Singkat, ${options.jumlahUraian} Uraian.

Keluarkan output HANYA JSON murni:
{
  "judul": "Judul Asesmen",
  "kisiKisi": [
    {
      "no": 1,
      "tpKode": "${tp.kode}",
      "indikatorSoal": "...",
      "levelKognitif": "C2 (Memahami)",
      "bentukSoal": "Pilihan Ganda",
      "nomorSoal": "1"
    }
  ],
  "soal": [
    {
      "nomor": 1,
      "bentuk": "Pilihan Ganda",
      "pertanyaan": "...",
      "pilihan": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "kunciJawaban": "A. ...",
      "skorMaks": 10
    }
  ],
  "pedomanPenskoran": "Penjelasan perhitungan nilai akhir skala 0-100"
}`;

  const raw = await callGemini(profile, prompt, true);
  const parsed = safeJsonParse<Partial<Assessment>>(raw);

  return {
    id: uid('asm'),
    tpId: tp.id,
    judul: parsed.judul || `Asesmen ${options.jenis === 'formatif' ? 'Formatif' : 'Sumatif'}: ${tp.materiPokok}`,
    jenis: options.jenis,
    lingkupMateri: tp.materiPokok,
    kisiKisi: Array.isArray(parsed.kisiKisi)
      ? parsed.kisiKisi.map((k, idx) => ({
          id: uid('kk'),
          no: k.no || idx + 1,
          tpKode: k.tpKode || tp.kode,
          indikatorSoal: k.indikatorSoal || '',
          levelKognitif: k.levelKognitif || 'C2',
          bentukSoal: k.bentukSoal || 'Pilihan Ganda',
          nomorSoal: String(k.nomorSoal || idx + 1),
        }))
      : [],
    soal: Array.isArray(parsed.soal)
      ? parsed.soal.map((s, idx) => ({
          id: uid('sl'),
          nomor: s.nomor || idx + 1,
          bentuk:
            s.bentuk === 'Isian Singkat' || s.bentuk === 'Uraian'
              ? s.bentuk
              : 'Pilihan Ganda',
          pertanyaan: s.pertanyaan || '',
          pilihan: s.pilihan,
          kunciJawaban: s.kunciJawaban || '',
          skorMaks: Number(s.skorMaks) || 10,
        }))
      : [],
    pedomanPenskoran: parsed.pedomanPenskoran || 'Nilai Akhir = (Skor Perolehan / Skor Maksimal) × 100',
    updatedAt: new Date().toISOString(),
  };
}

export type PipelineScope = 'all' | 'sem1' | 'first1';

export interface FullPipelineOptions {
  scope: PipelineScope;
  modelPembelajaran: string;
  jumlahPertemuan: number;
  saranaMedia: string;
  includeAssessment: boolean;
  jenisAsesmen: 'formatif' | 'sumatif';
  reuseExistingAtp?: boolean;
}

export interface PipelineProgress {
  percent: number;
  stage: string;
  detail: string;
  log?: string;
}

export interface FullPipelineResult {
  stopped: boolean;
  atpCount: number;
  modulCount: number;
  asesmenCount: number;
  errors: string[];
}

export async function runFullPipelineGeneration(
  profile: GlobalProfile,
  project: Project,
  options: FullPipelineOptions,
  callbacks: {
    onProgress: (p: PipelineProgress) => void;
    onProjectPatch: (patch: Partial<Project>) => void;
    shouldStop: () => boolean;
  }
): Promise<FullPipelineResult> {
  const errors: string[] = [];
  let currentAtp = project.atp;
  let currentModuls = [...project.modulAjar];
  let currentAssessments = [...project.assessments];

  // Stage 1: ATP & KKTP
  if (!options.reuseExistingAtp || currentAtp.length === 0) {
    callbacks.onProgress({
      percent: 8,
      stage: 'Tahap 1/4: Menyusun ATP & KKTP',
      detail: `Menganalisis ${project.cps.length} Elemen CP resmi menjadi TP & KKTP...`,
      log: '⏳ Tahap 1/4: Menyusun ATP & KKTP dari CP resmi...',
    });

    const targetSem1 = getEffectiveJP(project, 1);
    const targetSem2 = getEffectiveJP(project, 2);
    currentAtp = await generateAtpFromCp(profile, project, project.cps, targetSem1, targetSem2);

    // Stage 2: Prota & Promes (automatic)
    const tempProj = { ...project, atp: currentAtp };
    const promes1 = autoDistributePromes(tempProj, 1);
    const promes2 = autoDistributePromes({ ...tempProj, promes: promes1 }, 2);

    // Replace old modul/asesmen tied to old TP IDs only if regenerating ATP from scratch
    currentModuls = [];
    currentAssessments = [];

    callbacks.onProjectPatch({
      atp: currentAtp,
      promes: promes2,
      modulAjar: currentModuls,
      assessments: currentAssessments,
    });

    callbacks.onProgress({
      percent: 25,
      stage: 'Tahap 2/4: Prota & Promes Otomatis',
      detail: `${currentAtp.length} TP berhasil disusun. Prota & Promes Semester 1–2 otomatis terdistribusi!`,
      log: `✓ ATP & KKTP (${currentAtp.length} TP) + Prota + Promes selesai disusun.`,
    });
  } else {
    const tempProj = { ...project, atp: currentAtp };
    const promes1 = autoDistributePromes(tempProj, 1);
    const promes2 = autoDistributePromes({ ...tempProj, promes: promes1 }, 2);
    callbacks.onProjectPatch({ promes: promes2 });
    callbacks.onProgress({
      percent: 25,
      stage: 'Tahap 2/4: Menggunakan ATP & Promes Aktif',
      detail: `Menggunakan ${currentAtp.length} TP yang sudah ada & memperbarui Promes otomatis.`,
      log: `✓ Menggunakan ${currentAtp.length} TP aktif + Promes diperbarui.`,
    });
  }

  if (callbacks.shouldStop()) {
    return {
      stopped: true,
      atpCount: currentAtp.length,
      modulCount: currentModuls.length,
      asesmenCount: currentAssessments.length,
      errors,
    };
  }

  const targetTps =
    options.scope === 'first1'
      ? currentAtp.slice(0, 1)
      : options.scope === 'sem1'
      ? currentAtp.filter((t) => t.semester === 1)
      : currentAtp;

  const totalWorkUnits = targetTps.length * (options.includeAssessment ? 2 : 1);
  let completedUnits = 0;

  const workingProject: Project = { ...project, atp: currentAtp };

  // Stage 3: Modul Ajar & LKPD
  for (let i = 0; i < targetTps.length; i += 1) {
    if (callbacks.shouldStop()) {
      return {
        stopped: true,
        atpCount: currentAtp.length,
        modulCount: currentModuls.length,
        asesmenCount: currentAssessments.length,
        errors,
      };
    }

    const tp = targetTps[i];
    const cp = project.cps.find((c) => c.id === tp.cpId);
    const pct = 25 + Math.round((completedUnits / Math.max(1, totalWorkUnits)) * 75);

    callbacks.onProgress({
      percent: Math.min(95, pct),
      stage: `Tahap 3/4: Menyusun Modul Ajar (${i + 1}/${targetTps.length})`,
      detail: `Membuat Modul Ajar & LKPD untuk ${tp.kode} — ${tp.materiPokok}...`,
      log: `⏳ Menyusun Modul Ajar ${tp.kode} (${tp.materiPokok})...`,
    });

    try {
      const modul = await generateModulAjarWithAi(profile, workingProject, tp, cp, {
        modelPembelajaran: options.modelPembelajaran,
        saranaMedia: options.saranaMedia,
        jumlahPertemuan: options.jumlahPertemuan,
      });
      currentModuls = [...currentModuls, modul];
      callbacks.onProjectPatch({ modulAjar: currentModuls });
      callbacks.onProgress({
        percent: Math.min(95, 25 + Math.round(((completedUnits + 1) / Math.max(1, totalWorkUnits)) * 75)),
        stage: `Tahap 3/4: Modul Ajar (${i + 1}/${targetTps.length}) Selesai`,
        detail: `Modul Ajar ${tp.kode} tersimpan otomatis.`,
        log: `✓ Modul Ajar ${tp.kode} selesai.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyusun Modul Ajar';
      errors.push(`Modul Ajar ${tp.kode}: ${msg}`);
      callbacks.onProgress({
        percent: Math.min(95, pct),
        stage: `Tahap 3/4: Modul Ajar ${tp.kode} dilewati`,
        detail: msg,
        log: `⚠ Modul Ajar ${tp.kode} gagal: ${msg}`,
      });
    }

    completedUnits += 1;
    if (i < targetTps.length - 1 || options.includeAssessment) {
      await sleep(1100);
    }
  }

  // Stage 4: Asesmen (Kisi-kisi & Bank Soal)
  if (options.includeAssessment) {
    for (let i = 0; i < targetTps.length; i += 1) {
      if (callbacks.shouldStop()) {
        return {
          stopped: true,
          atpCount: currentAtp.length,
          modulCount: currentModuls.length,
          asesmenCount: currentAssessments.length,
          errors,
        };
      }

      const tp = targetTps[i];
      const pct = 25 + Math.round((completedUnits / Math.max(1, totalWorkUnits)) * 75);

      callbacks.onProgress({
        percent: Math.min(98, pct),
        stage: `Tahap 4/4: Menyusun Asesmen & Soal (${i + 1}/${targetTps.length})`,
        detail: `Membuat kisi-kisi, soal & kunci jawaban untuk ${tp.kode}...`,
        log: `⏳ Menyusun Asesmen ${tp.kode} (${tp.materiPokok})...`,
      });

      try {
        const asm = await generateAssessmentWithAi(profile, workingProject, tp, {
          jenis: options.jenisAsesmen,
          jumlahPG: 5,
          jumlahIsian: 2,
          jumlahUraian: 2,
        });
        currentAssessments = [...currentAssessments, asm];
        callbacks.onProjectPatch({ assessments: currentAssessments });
        callbacks.onProgress({
          percent: Math.min(99, 25 + Math.round(((completedUnits + 1) / Math.max(1, totalWorkUnits)) * 75)),
          stage: `Tahap 4/4: Asesmen (${i + 1}/${targetTps.length}) Selesai`,
          detail: `Paket Asesmen ${tp.kode} tersimpan otomatis.`,
          log: `✓ Asesmen ${tp.kode} selesai (${asm.soal.length} soal).`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menyusun Asesmen';
        errors.push(`Asesmen ${tp.kode}: ${msg}`);
        callbacks.onProgress({
          percent: Math.min(98, pct),
          stage: `Tahap 4/4: Asesmen ${tp.kode} dilewati`,
          detail: msg,
          log: `⚠ Asesmen ${tp.kode} gagal: ${msg}`,
        });
      }

      completedUnits += 1;
      if (i < targetTps.length - 1) {
        await sleep(1100);
      }
    }
  }

  callbacks.onProgress({
    percent: 100,
    stage: 'Selesai! Seluruh Perangkat Ajar Siap Dipakai',
    detail: `${currentAtp.length} TP/ATP/KKTP, Prota, Promes, ${currentModuls.length} Modul Ajar, dan ${currentAssessments.length} Paket Asesmen siap cetak!`,
    log: '🎉 Semua tahap selesai!',
  });

  return {
    stopped: false,
    atpCount: currentAtp.length,
    modulCount: currentModuls.length,
    asesmenCount: currentAssessments.length,
    errors,
  };
}
