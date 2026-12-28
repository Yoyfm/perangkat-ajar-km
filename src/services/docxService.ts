import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { saveAs } from 'file-saver';
import {
  Assessment,
  GlobalProfile,
  ModulAjar,
  PaperSize,
  Project,
} from '../types/app';
import { getIntervalStatus, PAPER_SIZES_TWIPS } from '../data/constants';
import { getAllocatedJP, getSemesterMonths, promesKey, scoreKey } from '../utils/calendar';

const FONT = 'Calibri';

const BORDER_THIN = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: '334155',
};

const CELL_BORDERS = {
  top: BORDER_THIN,
  bottom: BORDER_THIN,
  left: BORDER_THIN,
  right: BORDER_THIN,
};

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

function base64ToUint8Array(dataUrl: string): Uint8Array | null {
  try {
    const parts = dataUrl.split(',');
    const raw = parts.length > 1 ? parts[1] : parts[0];
    const binary = atob(raw);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function p(
  text: string,
  opts?: {
    bold?: boolean;
    italic?: boolean;
    size?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    color?: string;
    spaceBefore?: number;
    spaceAfter?: number;
  }
): Paragraph {
  return new Paragraph({
    alignment: opts?.align ?? AlignmentType.LEFT,
    spacing: { before: opts?.spaceBefore ?? 40, after: opts?.spaceAfter ?? 40 },
    children: [
      new TextRun({
        text: text || '',
        font: FONT,
        size: opts?.size ?? 20, // 10pt
        bold: opts?.bold ?? false,
        italics: opts?.italic ?? false,
        color: opts?.color ?? '0F172A',
      }),
    ],
  });
}

function multilineParagraphs(text: string, size = 20): Paragraph[] {
  const lines = (text || '-').split('\n');
  return lines.map((line) => p(line, { size, spaceBefore: 20, spaceAfter: 20 }));
}

function cell(
  content: string | Paragraph[],
  opts?: {
    widthPct?: number;
    fill?: string;
    bold?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    size?: number;
    color?: string;
    colSpan?: number;
    rowSpan?: number;
    vAlign?: (typeof VerticalAlign)[keyof typeof VerticalAlign];
  }
): TableCell {
  const children =
    typeof content === 'string'
      ? multilineParagraphs(content, opts?.size ?? 18).map((par) => {
          if (opts?.bold || opts?.align || opts?.color) {
            return p(
              (par as unknown as { root?: unknown }) ? content : content,
              {
                bold: opts.bold,
                align: opts.align,
                size: opts.size ?? 18,
                color: opts.color,
              }
            );
          }
          return par;
        })
      : content;

  // Avoid duplicating lines when bold/align/color is passed on multiline strings
  const finalChildren =
    typeof content === 'string'
      ? content.split('\n').map((line) =>
          p(line, {
            bold: opts?.bold,
            align: opts?.align,
            size: opts?.size ?? 18,
            color: opts?.color,
            spaceBefore: 25,
            spaceAfter: 25,
          })
        )
      : children;

  return new TableCell({
    width: opts?.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    columnSpan: opts?.colSpan,
    rowSpan: opts?.rowSpan,
    verticalAlign: opts?.vAlign ?? VerticalAlign.CENTER,
    borders: CELL_BORDERS,
    shading: opts?.fill
      ? { type: ShadingType.CLEAR, fill: opts.fill, color: 'auto' }
      : undefined,
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    children: finalChildren,
  });
}

function buildKopSekolah(profile: GlobalProfile): (Paragraph | Table)[] {
  const logoBytes = profile.logoBase64 ? base64ToUint8Array(profile.logoBase64) : null;

  const textCol = [
    p((profile.regency || 'KABUPATEN / KOTA').toUpperCase(), {
      bold: true,
      size: 22,
      align: AlignmentType.CENTER,
      spaceBefore: 0,
      spaceAfter: 20,
    }),
    p((profile.schoolName || 'NAMA SEKOLAH').toUpperCase(), {
      bold: true,
      size: 28,
      align: AlignmentType.CENTER,
      color: '1E3A8A',
      spaceBefore: 0,
      spaceAfter: 20,
    }),
    p(profile.schoolAddress || 'Alamat Sekolah', {
      italic: true,
      size: 18,
      align: AlignmentType.CENTER,
      color: '334155',
      spaceBefore: 0,
      spaceAfter: 0,
    }),
  ];

  const rows: TableCell[] = [];
  if (logoBytes) {
    rows.push(
      new TableCell({
        width: { size: 14, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.CENTER,
        borders: NO_BORDERS,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new ImageRun({
                data: logoBytes,
                transformation: { width: 58, height: 58 },
              }),
            ],
          }),
        ],
      })
    );
  }
  rows.push(
    new TableCell({
      width: { size: logoBytes ? 86 : 100, type: WidthType.PERCENTAGE },
      verticalAlign: VerticalAlign.CENTER,
      borders: NO_BORDERS,
      children: textCol,
    })
  );

  const kopTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      ...NO_BORDERS,
      bottom: { style: BorderStyle.DOUBLE, size: 12, color: '0F172A' },
    },
    rows: [new TableRow({ children: rows })],
  });

  return [kopTable, p('', { size: 12, spaceBefore: 40, spaceAfter: 60 })];
}

function buildMetaTable(rows: Array<[string, string]>): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map(
      ([label, value]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 28, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              margins: { top: 20, bottom: 20, left: 20, right: 20 },
              children: [p(label, { bold: true, size: 19, spaceBefore: 0, spaceAfter: 0 })],
            }),
            new TableCell({
              width: { size: 3, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              children: [p(':', { bold: true, size: 19, spaceBefore: 0, spaceAfter: 0 })],
            }),
            new TableCell({
              width: { size: 69, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              margins: { top: 20, bottom: 20, left: 20, right: 20 },
              children: [p(value || '-', { size: 19, spaceBefore: 0, spaceAfter: 0 })],
            }),
          ],
        })
    ),
  });
}

function buildSignatureBlock(profile: GlobalProfile): (Paragraph | Table)[] {
  const dateStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const sigTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [
              p('Mengetahui,', { align: AlignmentType.CENTER, size: 19 }),
              p('Kepala Sekolah', { align: AlignmentType.CENTER, bold: true, size: 19 }),
              p('', { spaceBefore: 500, spaceAfter: 200 }),
              p(profile.principalName || '(........................................)', {
                align: AlignmentType.CENTER,
                bold: true,
                size: 19,
              }),
              p(`NIP. ${profile.principalNip || '-'}`, {
                align: AlignmentType.CENTER,
                size: 18,
                color: '334155',
              }),
            ],
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [
              p(`${profile.regency || '........'}, ${dateStr}`, {
                align: AlignmentType.CENTER,
                size: 19,
              }),
              p('Guru Kelas / Mata Pelajaran', { align: AlignmentType.CENTER, bold: true, size: 19 }),
              p('', { spaceBefore: 500, spaceAfter: 200 }),
              p(profile.teacherName || '(........................................)', {
                align: AlignmentType.CENTER,
                bold: true,
                size: 19,
              }),
              p(`NIP. ${profile.teacherNip || '-'}`, {
                align: AlignmentType.CENTER,
                size: 18,
                color: '334155',
              }),
            ],
          }),
        ],
      }),
    ],
  });

  return [p('', { spaceBefore: 240, spaceAfter: 80 }), sigTable];
}

function getPageProps(paperSize: PaperSize, landscape = false) {
  const dim = PAPER_SIZES_TWIPS[paperSize] || PAPER_SIZES_TWIPS.A4;
  return {
    size: {
      width: landscape ? dim.height : dim.width,
      height: landscape ? dim.width : dim.height,
      orientation: landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
    },
    margin: {
      top: 720,
      bottom: 720,
      left: 720,
      right: 720,
    },
  };
}

function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/_+/g, '_').slice(0, 80);
}

async function saveDoc(doc: Document, filename: string): Promise<void> {
  const blob = await Packer.toBlob(doc);
  saveAs(blob, filename);
}

export async function exportAtpDocx(profile: GlobalProfile, project: Project): Promise<void> {
  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      cell('No', { widthPct: 5, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('Kode', { widthPct: 9, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('Elemen CP', { widthPct: 14, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('Tujuan Pembelajaran', { widthPct: 24, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('Materi Pokok', { widthPct: 14, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('Profil Pelajar Pancasila', { widthPct: 12, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('JP / Sem', { widthPct: 8, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('KKTP (Ringkas)', { widthPct: 14, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
    ],
  });

  const dataRows = project.atp.map((tp, idx) => {
    const cp = project.cps.find((c) => c.id === tp.cpId);
    const kktpSummary =
      tp.kktp.model === 'deskripsi'
        ? tp.kktp.deskripsi.map((d) => `• ${d.kriteria}`).join('\n')
        : tp.kktp.model === 'rubrik'
        ? tp.kktp.rubrik.map((r) => `Aspek: ${r.aspek}\n(Baik: ${r.baik})`).join('\n')
        : tp.kktp.interval.map((i) => `${i.rentang}: ${i.label}`).join('\n');

    return new TableRow({
      children: [
        cell(String(idx + 1), { align: AlignmentType.CENTER, size: 16 }),
        cell(tp.kode, { bold: true, align: AlignmentType.CENTER, size: 16 }),
        cell(cp?.elemen || '-', { size: 16 }),
        cell(tp.tujuan, { size: 16 }),
        cell(tp.materiPokok, { size: 16 }),
        cell(tp.dimensiP3.join(', '), { size: 16 }),
        cell(`${tp.jp} JP\n(Sem ${tp.semester})`, { align: AlignmentType.CENTER, size: 16 }),
        cell(kktpSummary || '-', { size: 15 }),
      ],
    });
  });

  const doc = new Document({
    sections: [
      {
        properties: { page: getPageProps(profile.defaultPaperSize, true) },
        children: [
          ...buildKopSekolah(profile),
          p('ALUR TUJUAN PEMBELAJARAN (ATP) & KKTP', {
            bold: true,
            size: 24,
            align: AlignmentType.CENTER,
            spaceAfter: 120,
          }),
          buildMetaTable([
            ['Mata Pelajaran', project.mapel],
            ['Kelas / Fase', `Kelas ${project.kelas} / Fase ${project.fase}`],
            ['Tahun Ajaran', project.tahunAjaran],
            ['Alokasi JP / Minggu', `${project.jpPerMinggu} JP`],
          ]),
          p('', { spaceAfter: 80 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [headerRow, ...dataRows],
          }),
          ...buildSignatureBlock(profile),
        ],
      },
    ],
  });

  await saveDoc(doc, `ATP_KKTP_${safeFileName(project.mapel)}_Kelas${project.kelas}.docx`);
}

export async function exportProtaDocx(profile: GlobalProfile, project: Project): Promise<void> {
  const buildSemRows = (semester: 1 | 2) => {
    const tps = project.atp.filter((t) => t.semester === semester);
    const total = getAllocatedJP(project.atp, semester);
    const rows: TableRow[] = [
      new TableRow({
        children: [
          cell(`SEMESTER ${semester} (${semester === 1 ? 'GANJIL' : 'GENAP'})`, {
            colSpan: 5,
            fill: 'E2E8F0',
            bold: true,
            size: 18,
          }),
        ],
      }),
    ];
    tps.forEach((tp, idx) => {
      rows.push(
        new TableRow({
          children: [
            cell(String(idx + 1), { widthPct: 6, align: AlignmentType.CENTER, size: 18 }),
            cell(tp.kode, { widthPct: 12, bold: true, align: AlignmentType.CENTER, size: 18 }),
            cell(tp.tujuan, { widthPct: 44, size: 18 }),
            cell(tp.materiPokok, { widthPct: 26, size: 18 }),
            cell(`${tp.jp} JP`, { widthPct: 12, align: AlignmentType.CENTER, bold: true, size: 18 }),
          ],
        })
      );
    });
    rows.push(
      new TableRow({
        children: [
          cell(`Jumlah JP Semester ${semester}`, { colSpan: 4, align: AlignmentType.RIGHT, bold: true, fill: 'F8FAFC', size: 18 }),
          cell(`${total} JP`, { align: AlignmentType.CENTER, bold: true, fill: 'DBEAFE', size: 18 }),
        ],
      })
    );
    return rows;
  };

  const grandTotal = getAllocatedJP(project.atp, 1) + getAllocatedJP(project.atp, 2);

  const doc = new Document({
    sections: [
      {
        properties: { page: getPageProps(profile.defaultPaperSize, false) },
        children: [
          ...buildKopSekolah(profile),
          p('PROGRAM TAHUNAN (PROTA)', {
            bold: true,
            size: 24,
            align: AlignmentType.CENTER,
            spaceAfter: 120,
          }),
          buildMetaTable([
            ['Mata Pelajaran', project.mapel],
            ['Kelas / Fase', `Kelas ${project.kelas} / Fase ${project.fase}`],
            ['Tahun Ajaran', project.tahunAjaran],
            ['Alokasi Waktu / Minggu', `${project.jpPerMinggu} JP`],
          ]),
          p('', { spaceAfter: 80 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  cell('No', { widthPct: 6, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 18 }),
                  cell('Kode TP', { widthPct: 12, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 18 }),
                  cell('Tujuan Pembelajaran', { widthPct: 44, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 18 }),
                  cell('Lingkup Materi', { widthPct: 26, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 18 }),
                  cell('Alokasi (JP)', { widthPct: 12, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 18 }),
                ],
              }),
              ...buildSemRows(1),
              ...buildSemRows(2),
              new TableRow({
                children: [
                  cell('TOTAL ALOKASI WAKTU TAHUNAN', { colSpan: 4, align: AlignmentType.RIGHT, bold: true, fill: '1E3A8A', color: 'FFFFFF', size: 18 }),
                  cell(`${grandTotal} JP`, { align: AlignmentType.CENTER, bold: true, fill: '047857', color: 'FFFFFF', size: 18 }),
                ],
              }),
            ],
          }),
          ...buildSignatureBlock(profile),
        ],
      },
    ],
  });

  await saveDoc(doc, `PROTA_${safeFileName(project.mapel)}_Kelas${project.kelas}.docx`);
}

export async function exportPromesDocx(
  profile: GlobalProfile,
  project: Project,
  semester: 1 | 2
): Promise<void> {
  const months = getSemesterMonths(project.calendar, semester);
  const tps = project.atp.filter((t) => t.semester === semester);
  const totalWeeks = months.reduce((sum, m) => sum + m.weeks.length, 0);

  const monthHeaderRow = new TableRow({
    tableHeader: true,
    children: [
      cell('No', { rowSpan: 2, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 15 }),
      cell('TP & Materi Pokok', { rowSpan: 2, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 15 }),
      cell('JP', { rowSpan: 2, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 15 }),
      ...months.map((m) =>
        cell(m.name.toUpperCase(), {
          colSpan: m.weeks.length,
          fill: '1E3A8A',
          color: 'FFFFFF',
          bold: true,
          align: AlignmentType.CENTER,
          size: 14,
        })
      ),
    ],
  });

  const weekHeaderRow = new TableRow({
    tableHeader: true,
    children: months.flatMap((m) =>
      m.weeks.map((w) =>
        cell(String(w.weekNum), {
          fill: w.effective ? 'DBEAFE' : 'CBD5E1',
          color: w.effective ? '1E3A8A' : '475569',
          bold: true,
          align: AlignmentType.CENTER,
          size: 13,
        })
      )
    ),
  });

  const tpRows = tps.map(
    (tp, idx) =>
      new TableRow({
        children: [
          cell(String(idx + 1), { align: AlignmentType.CENTER, size: 14 }),
          cell(`${tp.kode} — ${tp.materiPokok}`, { size: 14 }),
          cell(String(tp.jp), { align: AlignmentType.CENTER, bold: true, size: 14 }),
          ...months.flatMap((m) =>
            m.weeks.map((w) => {
              const val = project.promes[promesKey(tp.id, m.monthIndex, w.weekNum)] || 0;
              return cell(w.effective ? (val > 0 ? String(val) : '') : '', {
                fill: w.effective ? (val > 0 ? 'ECFDF5' : undefined) : 'CBD5E1',
                align: AlignmentType.CENTER,
                bold: val > 0,
                size: 13,
              });
            })
          ),
        ],
      })
  );

  // Notes row for ineffective weeks
  const notes = months.flatMap((m) =>
    m.weeks
      .filter((w) => !w.effective && w.note)
      .map((w) => `${m.name} Minggu ${w.weekNum}: ${w.note}`)
  );

  const noteRow = new TableRow({
    children: [
      cell(
        `Keterangan Minggu Tidak Efektif (${totalWeeks} total minggu):\n` +
          (notes.length ? notes.join(' | ') : 'Semua minggu efektif.'),
        { colSpan: 3 + totalWeeks, fill: 'F1F5F9', size: 14 }
      ),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: { page: getPageProps(profile.defaultPaperSize, true) },
        children: [
          ...buildKopSekolah(profile),
          p(`PROGRAM SEMESTER (PROMES) — SEMESTER ${semester} (${semester === 1 ? 'GANJIL' : 'GENAP'})`, {
            bold: true,
            size: 22,
            align: AlignmentType.CENTER,
            spaceAfter: 100,
          }),
          buildMetaTable([
            ['Mata Pelajaran', project.mapel],
            ['Kelas / Fase', `Kelas ${project.kelas} / Fase ${project.fase}`],
            ['Tahun Ajaran', project.tahunAjaran],
            ['JP per Minggu / Pertemuan', `${project.jpPerMinggu} JP / ${project.jpPerPertemuan} JP`],
          ]),
          p('', { spaceAfter: 80 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [monthHeaderRow, weekHeaderRow, ...tpRows, noteRow],
          }),
          ...buildSignatureBlock(profile),
        ],
      },
    ],
  });

  await saveDoc(doc, `PROMES_Sem${semester}_${safeFileName(project.mapel)}_Kelas${project.kelas}.docx`);
}

export async function exportModulAjarDocx(
  profile: GlobalProfile,
  project: Project,
  modul: ModulAjar
): Promise<void> {
  const tp = project.atp.find((t) => t.id === modul.tpId);

  const sectionTitle = (title: string) =>
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 180, after: 60 },
      shading: { type: ShadingType.CLEAR, fill: 'DBEAFE', color: 'auto' },
      children: [new TextRun({ text: `  ${title}`, font: FONT, bold: true, size: 22, color: '1E3A8A' })],
    });

  const kegiatanChildren = modul.kegiatan.flatMap((k) => [
    p(`Pertemuan Ke-${k.pertemuanKe} (${k.alokasiMenit})`, { bold: true, size: 20, spaceBefore: 100 }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            cell('Pendahuluan', { widthPct: 22, fill: 'F1F5F9', bold: true, size: 18 }),
            cell(k.pendahuluan, { widthPct: 78, size: 18 }),
          ],
        }),
        new TableRow({
          children: [
            cell('Kegiatan Inti', { widthPct: 22, fill: 'F1F5F9', bold: true, size: 18 }),
            cell(k.inti, { widthPct: 78, size: 18 }),
          ],
        }),
        new TableRow({
          children: [
            cell('Penutup', { widthPct: 22, fill: 'F1F5F9', bold: true, size: 18 }),
            cell(k.penutup, { widthPct: 78, size: 18 }),
          ],
        }),
      ],
    }),
  ]);

  const doc = new Document({
    sections: [
      {
        properties: { page: getPageProps(profile.defaultPaperSize, false) },
        children: [
          ...buildKopSekolah(profile),
          p('MODUL AJAR KURIKULUM MERDEKA', { bold: true, size: 24, align: AlignmentType.CENTER }),
          p(modul.judul, { bold: true, size: 21, align: AlignmentType.CENTER, color: '047857', spaceAfter: 120 }),

          sectionTitle('A. INFORMASI UMUM'),
          buildMetaTable([
            ['Satuan Pendidikan', profile.schoolName],
            ['Mata Pelajaran', project.mapel],
            ['Kelas / Fase', `Kelas ${project.kelas} / Fase ${project.fase}`],
            ['Tahun Ajaran', project.tahunAjaran],
            ['Kode TP / Alokasi', `${tp?.kode || '-'} / ${tp?.jp || '-'} JP (${modul.jumlahPertemuan} Pertemuan)`],
            ['Kompetensi Awal', modul.infoUmum.kompetensiAwal],
            ['Profil Pelajar Pancasila', modul.infoUmum.profilPelajarPancasila],
            ['Target Peserta Didik', modul.infoUmum.targetPesertaDidik],
            ['Sarana dan Prasarana', modul.infoUmum.saranaPrasarana],
            ['Model Pembelajaran', modul.infoUmum.modelPembelajaran],
          ]),

          sectionTitle('B. KOMPONEN INTI'),
          p('1. Tujuan Pembelajaran', { bold: true, size: 20 }),
          ...multilineParagraphs(modul.komponenInti.tujuanPembelajaran, 19),
          p('2. Pemahaman Bermakna', { bold: true, size: 20, spaceBefore: 80 }),
          ...multilineParagraphs(modul.komponenInti.pemahamanBermakna, 19),
          p('3. Pertanyaan Pemantik', { bold: true, size: 20, spaceBefore: 80 }),
          ...multilineParagraphs(modul.komponenInti.pertanyaanPemantik, 19),

          sectionTitle('C. KEGIATAN PEMBELAJARAN'),
          ...kegiatanChildren,

          sectionTitle('D. ASESMEN'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  cell('Diagnostik', { widthPct: 22, fill: 'F1F5F9', bold: true, size: 18 }),
                  cell(modul.asesmenSingkat.diagnostik, { widthPct: 78, size: 18 }),
                ],
              }),
              new TableRow({
                children: [
                  cell('Formatif', { widthPct: 22, fill: 'F1F5F9', bold: true, size: 18 }),
                  cell(modul.asesmenSingkat.formatif, { widthPct: 78, size: 18 }),
                ],
              }),
              new TableRow({
                children: [
                  cell('Sumatif', { widthPct: 22, fill: 'F1F5F9', bold: true, size: 18 }),
                  cell(modul.asesmenSingkat.sumatif, { widthPct: 78, size: 18 }),
                ],
              }),
            ],
          }),

          sectionTitle('E. LAMPIRAN — RINGKASAN MATERI'),
          ...multilineParagraphs(modul.ringkasanMateri, 19),

          sectionTitle(`F. LAMPIRAN — ${modul.lkpd.judul || 'LKPD'}`),
          p('Petunjuk Pengerjaan:', { bold: true, size: 19 }),
          ...multilineParagraphs(modul.lkpd.petunjuk, 19),
          p('Aktivitas / Soal LKPD:', { bold: true, size: 19, spaceBefore: 60 }),
          ...multilineParagraphs(modul.lkpd.aktivitas, 19),

          ...buildSignatureBlock(profile),
        ],
      },
    ],
  });

  await saveDoc(doc, `MODUL_AJAR_${safeFileName(tp?.kode || modul.judul)}.docx`);
}

export async function exportAssessmentDocx(
  profile: GlobalProfile,
  project: Project,
  assessment: Assessment
): Promise<void> {
  const kisiRows = assessment.kisiKisi.map(
    (k, i) =>
      new TableRow({
        children: [
          cell(String(k.no || i + 1), { widthPct: 6, align: AlignmentType.CENTER, size: 17 }),
          cell(k.tpKode, { widthPct: 12, bold: true, align: AlignmentType.CENTER, size: 17 }),
          cell(k.indikatorSoal, { widthPct: 40, size: 17 }),
          cell(k.levelKognitif, { widthPct: 16, align: AlignmentType.CENTER, size: 17 }),
          cell(k.bentukSoal, { widthPct: 16, align: AlignmentType.CENTER, size: 17 }),
          cell(k.nomorSoal, { widthPct: 10, align: AlignmentType.CENTER, size: 17 }),
        ],
      })
  );

  const soalParagraphs = assessment.soal.flatMap((s) => {
    const list = [
      p(`${s.nomor}. [${s.bentuk} | Skor maks: ${s.skorMaks}] ${s.pertanyaan}`, { bold: true, size: 19, spaceBefore: 80 }),
    ];
    if (s.pilihan && s.pilihan.length) {
      s.pilihan.forEach((opt) => list.push(p(`    ${opt}`, { size: 19, spaceBefore: 10, spaceAfter: 10 })));
    }
    return list;
  });

  const kunciRows = assessment.soal.map(
    (s) =>
      new TableRow({
        children: [
          cell(String(s.nomor), { widthPct: 10, align: AlignmentType.CENTER, size: 17 }),
          cell(s.bentuk, { widthPct: 20, align: AlignmentType.CENTER, size: 17 }),
          cell(s.kunciJawaban, { widthPct: 55, size: 17 }),
          cell(String(s.skorMaks), { widthPct: 15, align: AlignmentType.CENTER, bold: true, size: 17 }),
        ],
      })
  );

  const doc = new Document({
    sections: [
      {
        properties: { page: getPageProps(profile.defaultPaperSize, false) },
        children: [
          ...buildKopSekolah(profile),
          p('PAKET ASESMEN, KISI-KISI & KUNCI JAWABAN', { bold: true, size: 23, align: AlignmentType.CENTER }),
          p(assessment.judul, { bold: true, size: 20, align: AlignmentType.CENTER, color: '047857', spaceAfter: 100 }),
          buildMetaTable([
            ['Mata Pelajaran', project.mapel],
            ['Kelas / Fase', `Kelas ${project.kelas} / Fase ${project.fase}`],
            ['Jenis Asesmen', assessment.jenis === 'formatif' ? 'Formatif' : 'Sumatif'],
            ['Lingkup Materi', assessment.lingkupMateri],
          ]),
          p('1. Kisi-Kisi Soal', { bold: true, size: 21, spaceBefore: 140 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  cell('No', { fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Kode TP', { fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Indikator Soal', { fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Level', { fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Bentuk', { fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('No. Soal', { fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                ],
              }),
              ...kisiRows,
            ],
          }),
          p('2. Naskah Soal', { bold: true, size: 21, spaceBefore: 160 }),
          ...soalParagraphs,
          p('3. Kunci Jawaban & Skor', { bold: true, size: 21, spaceBefore: 160 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  cell('No', { fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Bentuk', { fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Kunci Jawaban', { fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Skor Maks', { fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                ],
              }),
              ...kunciRows,
            ],
          }),
          p('4. Pedoman Penskoran', { bold: true, size: 21, spaceBefore: 140 }),
          ...multilineParagraphs(assessment.pedomanPenskoran, 18),
          ...buildSignatureBlock(profile),
        ],
      },
    ],
  });

  await saveDoc(doc, `ASESMEN_${safeFileName(assessment.judul)}.docx`);
}

export async function exportRekapNilaiDocx(profile: GlobalProfile, project: Project): Promise<void> {
  const tps = project.atp;

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      cell('No', { fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 16 }),
      cell('NISN', { fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 16 }),
      cell('Nama Siswa', { fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 16 }),
      ...tps.map((tp) =>
        cell(tp.kode, { fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 15 })
      ),
      cell('Rata-Rata', { fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 16 }),
      cell('Status KKTP', { fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 16 }),
    ],
  });

  const rows = project.students.map((stu, idx) => {
    const vals: number[] = [];
    const tpCells = tps.map((tp) => {
      const val = project.scores[scoreKey(stu.id, tp.id)];
      if (typeof val === 'number' && !Number.isNaN(val)) {
        vals.push(val);
        return cell(String(val), { align: AlignmentType.CENTER, size: 16 });
      }
      return cell('-', { align: AlignmentType.CENTER, size: 16, color: '94A3B8' });
    });

    const avg = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : 0;
    const status = vals.length ? getIntervalStatus(avg).label : '-';

    return new TableRow({
      children: [
        cell(String(idx + 1), { align: AlignmentType.CENTER, size: 16 }),
        cell(stu.nisn || '-', { align: AlignmentType.CENTER, size: 16 }),
        cell(stu.nama, { size: 16 }),
        ...tpCells,
        cell(vals.length ? String(avg) : '-', { align: AlignmentType.CENTER, bold: true, fill: 'F0FDF4', size: 16 }),
        cell(status, { align: AlignmentType.CENTER, bold: true, size: 15 }),
      ],
    });
  });

  const doc = new Document({
    sections: [
      {
        properties: { page: getPageProps(profile.defaultPaperSize, true) },
        children: [
          ...buildKopSekolah(profile),
          p('REKAPITULASI NILAI & KETERCAPAIAN KKTP', { bold: true, size: 23, align: AlignmentType.CENTER, spaceAfter: 100 }),
          buildMetaTable([
            ['Mata Pelajaran', project.mapel],
            ['Kelas / Fase', `Kelas ${project.kelas} / Fase ${project.fase}`],
            ['Tahun Ajaran', project.tahunAjaran],
            ['Jumlah Siswa', `${project.students.length} siswa`],
          ]),
          p('', { spaceAfter: 80 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [headerRow, ...rows],
          }),
          ...buildSignatureBlock(profile),
        ],
      },
    ],
  });

  await saveDoc(doc, `REKAP_NILAI_${safeFileName(project.mapel)}_Kelas${project.kelas}.docx`);
}
