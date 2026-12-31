import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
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

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };

const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
};

const KOP_BOTTOM_BORDERS = {
  top: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  bottom: { style: BorderStyle.DOUBLE, size: 12, color: '0F172A' },
};

interface PageLayoutMetrics {
  pageProps: {
    size: {
      width: number;
      height: number;
      orientation: (typeof PageOrientation)[keyof typeof PageOrientation];
    };
    margin: {
      top: number;
      bottom: number;
      left: number;
      right: number;
    };
  };
  contentWidth: number;
}

function getPageMetrics(paperSize: PaperSize, landscape = false): PageLayoutMetrics {
  const dim = PAPER_SIZES_TWIPS[paperSize] || PAPER_SIZES_TWIPS.A4;
  // Standard Indonesian school margins:
  // Portrait: Left 2.0cm (1134 twips for binding), Top/Right/Bottom 1.5cm (850 twips)
  // Landscape: 1.2cm (680 twips) all around so wide tables fit cleanly
  const margin = landscape
    ? { top: 680, bottom: 680, left: 680, right: 680 }
    : { top: 850, bottom: 850, left: 1134, right: 850 };

  // IMPORTANT: docx v8 swaps width & height internally when orientation === LANDSCAPE.
  // Always pass portrait width & height here so <w:pgSz> emits true landscape dimensions!
  const effectiveWidth = landscape ? dim.height : dim.width;
  const contentWidth = effectiveWidth - margin.left - margin.right;

  return {
    pageProps: {
      size: {
        width: dim.width,
        height: dim.height,
        orientation: landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
      },
      margin,
    },
    contentWidth,
  };
}

function computeColWidths(totalWidth: number, ratios: number[]): number[] {
  const sum = ratios.reduce((a, b) => a + b, 0);
  const widths = ratios.map((r) => Math.floor((r / sum) * totalWidth));
  const diff = totalWidth - widths.reduce((a, b) => a + b, 0);
  if (widths.length > 0 && diff !== 0) {
    // Give any rounding remainder to the widest column
    let maxIdx = 0;
    for (let i = 1; i < widths.length; i += 1) {
      if (widths[i] > widths[maxIdx]) maxIdx = i;
    }
    widths[maxIdx] += diff;
  }
  return widths;
}

function base64ToUint8Array(dataUrl: string): Uint8Array | null {
  try {
    if (!dataUrl || !dataUrl.includes('base64,')) return null;
    // Only allow raster formats supported cleanly by Microsoft Word (PNG, JPEG, GIF)
    const mimeMatch = dataUrl.match(/^data:image\/(png|jpe?g|gif);base64,/i);
    if (!mimeMatch) return null;
    const raw = dataUrl.split(',')[1];
    const binary = atob(raw);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.length > 0 ? bytes : null;
  } catch {
    return null;
  }
}

function cleanLine(raw: string): string {
  return raw
    .replace(/\r/g, '')
    .replace(/^#{1,6}\s+/, '')
    .replace(/^\s*[-*]\s+/, '• ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

/**
 * Converts inline **bold** markdown syntax into real Word TextRuns
 * so raw asterisks never appear in the exported .docx.
 */
function parseRichRuns(
  text: string,
  opts?: {
    bold?: boolean;
    italic?: boolean;
    size?: number;
    color?: string;
  }
): TextRun[] {
  const cleaned = cleanLine(text || '');
  const parts = cleaned.split(/(\*\*[^*]+\*\*)/g).filter((part) => part.length > 0);
  if (parts.length === 0) {
    return [
      new TextRun({
        text: '',
        font: FONT,
        size: opts?.size ?? 20,
        bold: opts?.bold ?? false,
        italics: opts?.italic ?? false,
        color: opts?.color ?? '0F172A',
      }),
    ];
  }
  return parts.map((part) => {
    const isBoldToken = part.startsWith('**') && part.endsWith('**') && part.length > 4;
    const content = isBoldToken ? part.slice(2, -2) : part;
    return new TextRun({
      text: content,
      font: FONT,
      size: opts?.size ?? 20,
      bold: isBoldToken ? true : opts?.bold ?? false,
      italics: opts?.italic ?? false,
      color: opts?.color ?? '0F172A',
    });
  });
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
    keepNext?: boolean;
    keepLines?: boolean;
    pageBreakBefore?: boolean;
    indentLeft?: number;
  }
): Paragraph {
  return new Paragraph({
    alignment: opts?.align ?? AlignmentType.LEFT,
    keepNext: opts?.keepNext,
    keepLines: opts?.keepLines,
    pageBreakBefore: opts?.pageBreakBefore,
    indent: opts?.indentLeft ? { left: opts.indentLeft } : undefined,
    spacing: {
      before: opts?.spaceBefore ?? 40,
      after: opts?.spaceAfter ?? 40,
      line: 276, // 1.15x comfortable print line spacing
    },
    children: parseRichRuns(text, {
      bold: opts?.bold,
      italic: opts?.italic,
      size: opts?.size,
      color: opts?.color,
    }),
  });
}

function multilineParagraphs(text: string, size = 20, indentLeft = 0): Paragraph[] {
  const lines = (text || '-').replace(/\r\n/g, '\n').split('\n');
  return lines.map((line) =>
    p(line.trim() === '' ? ' ' : line, {
      size,
      spaceBefore: 24,
      spaceAfter: 24,
      indentLeft,
    })
  );
}

function cell(
  content: string | Paragraph[],
  opts?: {
    widthDxa?: number;
    fill?: string;
    bold?: boolean;
    italic?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    size?: number;
    color?: string;
    colSpan?: number;
    rowSpan?: number;
    vAlign?: (typeof VerticalAlign)[keyof typeof VerticalAlign];
    borders?: typeof CELL_BORDERS;
    margins?: { top: number; bottom: number; left: number; right: number };
  }
): TableCell {
  const finalChildren =
    typeof content === 'string'
      ? content
          .replace(/\r\n/g, '\n')
          .split('\n')
          .map((line) =>
            p(line, {
              bold: opts?.bold,
              italic: opts?.italic,
              align: opts?.align,
              size: opts?.size ?? 18,
              color: opts?.color,
              spaceBefore: 20,
              spaceAfter: 20,
            })
          )
      : content;

  return new TableCell({
    width: opts?.widthDxa ? { size: opts.widthDxa, type: WidthType.DXA } : undefined,
    columnSpan: opts?.colSpan,
    rowSpan: opts?.rowSpan,
    verticalAlign: opts?.vAlign ?? VerticalAlign.CENTER,
    borders: opts?.borders ?? CELL_BORDERS,
    shading: opts?.fill
      ? { type: ShadingType.CLEAR, fill: opts.fill, color: 'auto' }
      : undefined,
    margins: opts?.margins ?? { top: 65, bottom: 65, left: 90, right: 90 },
    children: finalChildren,
  });
}

function buildFooter(profile: GlobalProfile, docLabel: string): Footer {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { before: 40, after: 0 },
        border: {
          top: { style: BorderStyle.SINGLE, size: 2, color: 'CBD5E1' },
        },
        children: [
          new TextRun({
            text: `${docLabel}  •  ${profile.schoolName || 'Kurikulum Merdeka'}  |  Halaman `,
            font: FONT,
            size: 16,
            color: '64748B',
          }),
          new TextRun({
            children: [PageNumber.CURRENT],
            font: FONT,
            size: 16,
            bold: true,
            color: '334155',
          }),
          new TextRun({
            text: ' dari ',
            font: FONT,
            size: 16,
            color: '64748B',
          }),
          new TextRun({
            children: [PageNumber.TOTAL_PAGES],
            font: FONT,
            size: 16,
            bold: true,
            color: '334155',
          }),
        ],
      }),
    ],
  });
}

function buildKopSekolah(profile: GlobalProfile, contentWidth: number): (Paragraph | Table)[] {
  const logoBytes = profile.logoBase64 ? base64ToUint8Array(profile.logoBase64) : null;

  const textCol = [
    p((profile.regency || 'PEMERINTAH KABUPATEN / KOTA').toUpperCase(), {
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
      spaceAfter: 40,
    }),
  ];

  // When logo is present, use 3 balanced columns (14% | 72% | 14%) so title stays dead-center!
  const colWidths = logoBytes
    ? computeColWidths(contentWidth, [14, 72, 14])
    : [contentWidth];

  const cells: TableCell[] = [];
  if (logoBytes) {
    cells.push(
      new TableCell({
        width: { size: colWidths[0], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        borders: KOP_BOTTOM_BORDERS,
        margins: { top: 20, bottom: 80, left: 20, right: 20 },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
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
    cells.push(
      new TableCell({
        width: { size: colWidths[1], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        borders: KOP_BOTTOM_BORDERS,
        margins: { top: 20, bottom: 80, left: 40, right: 40 },
        children: textCol,
      })
    );
    cells.push(
      new TableCell({
        width: { size: colWidths[2], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        borders: KOP_BOTTOM_BORDERS,
        margins: { top: 20, bottom: 80, left: 20, right: 20 },
        children: [p('', { size: 12, spaceBefore: 0, spaceAfter: 0 })],
      })
    );
  } else {
    cells.push(
      new TableCell({
        width: { size: colWidths[0], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        borders: KOP_BOTTOM_BORDERS,
        margins: { top: 20, bottom: 80, left: 40, right: 40 },
        children: textCol,
      })
    );
  }

  const kopTable = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: colWidths,
    layout: TableLayoutType.FIXED,
    rows: [new TableRow({ cantSplit: true, children: cells })],
  });

  return [kopTable, p('', { size: 10, spaceBefore: 20, spaceAfter: 60 })];
}

function buildMetaTable(rows: Array<[string, string]>, contentWidth: number): Table {
  const colWidths = computeColWidths(contentWidth, [26, 3, 71]);
  return new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: colWidths,
    layout: TableLayoutType.FIXED,
    rows: rows.map(
      ([label, value]) =>
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: colWidths[0], type: WidthType.DXA },
              borders: NO_BORDERS,
              margins: { top: 25, bottom: 25, left: 20, right: 20 },
              children: [p(label, { bold: true, size: 19, spaceBefore: 0, spaceAfter: 0 })],
            }),
            new TableCell({
              width: { size: colWidths[1], type: WidthType.DXA },
              borders: NO_BORDERS,
              margins: { top: 25, bottom: 25, left: 10, right: 10 },
              children: [p(':', { bold: true, size: 19, spaceBefore: 0, spaceAfter: 0, align: AlignmentType.CENTER })],
            }),
            new TableCell({
              width: { size: colWidths[2], type: WidthType.DXA },
              borders: NO_BORDERS,
              margins: { top: 25, bottom: 25, left: 20, right: 20 },
              children: [p(value || '-', { size: 19, spaceBefore: 0, spaceAfter: 0 })],
            }),
          ],
        })
    ),
  });
}

function buildSignatureBlock(profile: GlobalProfile, contentWidth: number): (Paragraph | Table)[] {
  const dateStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const colWidths = computeColWidths(contentWidth, [50, 50]);

  const sigTable = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: colWidths,
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: colWidths[0], type: WidthType.DXA },
            borders: NO_BORDERS,
            margins: { top: 40, bottom: 40, left: 60, right: 60 },
            children: [
              p('Mengetahui,', { align: AlignmentType.CENTER, size: 19, keepLines: true, spaceAfter: 10 }),
              p('Kepala Sekolah', { align: AlignmentType.CENTER, bold: true, size: 19, keepLines: true, spaceBefore: 0 }),
              p(' ', { spaceBefore: 480, spaceAfter: 240, keepLines: true }),
              p(profile.principalName || '(........................................)', {
                align: AlignmentType.CENTER,
                bold: true,
                size: 19,
                keepLines: true,
                spaceAfter: 10,
              }),
              p(`NIP. ${profile.principalNip || '-'}`, {
                align: AlignmentType.CENTER,
                size: 18,
                color: '334155',
                keepLines: true,
                spaceBefore: 0,
              }),
            ],
          }),
          new TableCell({
            width: { size: colWidths[1], type: WidthType.DXA },
            borders: NO_BORDERS,
            margins: { top: 40, bottom: 40, left: 60, right: 60 },
            children: [
              p(`${profile.regency || '....................'}, ${dateStr}`, {
                align: AlignmentType.CENTER,
                size: 19,
                keepLines: true,
                spaceAfter: 10,
              }),
              p('Guru Kelas / Mata Pelajaran', { align: AlignmentType.CENTER, bold: true, size: 19, keepLines: true, spaceBefore: 0 }),
              p(' ', { spaceBefore: 480, spaceAfter: 240, keepLines: true }),
              p(profile.teacherName || '(........................................)', {
                align: AlignmentType.CENTER,
                bold: true,
                size: 19,
                keepLines: true,
                spaceAfter: 10,
              }),
              p(`NIP. ${profile.teacherNip || '-'}`, {
                align: AlignmentType.CENTER,
                size: 18,
                color: '334155',
                keepLines: true,
                spaceBefore: 0,
              }),
            ],
          }),
        ],
      }),
    ],
  });

  return [p('', { spaceBefore: 200, spaceAfter: 60, keepNext: true }), sigTable];
}

function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/_+/g, '_').slice(0, 80);
}

async function saveDoc(doc: Document, filename: string): Promise<void> {
  const blob = await Packer.toBlob(doc);
  saveAs(blob, filename);
}

export function buildAtpDocument(profile: GlobalProfile, project: Project): Document {
  const { pageProps, contentWidth } = getPageMetrics(profile.defaultPaperSize, true);
  const colWidths = computeColWidths(contentWidth, [4, 8, 13, 25, 14, 12, 8, 16]);

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      cell('No', { widthDxa: colWidths[0], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('Kode', { widthDxa: colWidths[1], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('Elemen CP', { widthDxa: colWidths[2], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('Tujuan Pembelajaran', { widthDxa: colWidths[3], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('Materi Pokok', { widthDxa: colWidths[4], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('Profil Pelajar Pancasila', { widthDxa: colWidths[5], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('JP / Sem', { widthDxa: colWidths[6], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
      cell('KKTP (Ringkas)', { widthDxa: colWidths[7], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
    ],
  });

  const dataRows = project.atp.map((tp, idx) => {
    const cp = project.cps.find((c) => c.id === tp.cpId);
    const kktpSummary =
      tp.kktp.model === 'deskripsi'
        ? tp.kktp.deskripsi.map((d) => `• ${d.kriteria}`).join('\n')
        : tp.kktp.model === 'rubrik'
        ? tp.kktp.rubrik.map((r) => `Aspek: ${r.aspek}\nBaik: ${r.baik}`).join('\n')
        : tp.kktp.interval.map((i) => `${i.rentang}: ${i.label}`).join('\n');
    const rowFill = idx % 2 === 1 ? 'F8FAFC' : undefined;

    return new TableRow({
      cantSplit: true,
      children: [
        cell(String(idx + 1), { widthDxa: colWidths[0], fill: rowFill, align: AlignmentType.CENTER, size: 16 }),
        cell(tp.kode, { widthDxa: colWidths[1], fill: rowFill, bold: true, align: AlignmentType.CENTER, size: 16 }),
        cell(cp?.elemen || '-', { widthDxa: colWidths[2], fill: rowFill, size: 16 }),
        cell(tp.tujuan, { widthDxa: colWidths[3], fill: rowFill, size: 16 }),
        cell(tp.materiPokok, { widthDxa: colWidths[4], fill: rowFill, size: 16 }),
        cell(tp.dimensiP3.join(', '), { widthDxa: colWidths[5], fill: rowFill, size: 15 }),
        cell(`${tp.jp} JP\n(Sem ${tp.semester})`, { widthDxa: colWidths[6], fill: rowFill, align: AlignmentType.CENTER, size: 16 }),
        cell(kktpSummary || '-', { widthDxa: colWidths[7], fill: rowFill, size: 15 }),
      ],
    });
  });

  return new Document({
    sections: [
      {
        properties: { page: pageProps },
        footers: { default: buildFooter(profile, `ATP & KKTP ${project.mapel} Kelas ${project.kelas}`) },
        children: [
          ...buildKopSekolah(profile, contentWidth),
          p('ALUR TUJUAN PEMBELAJARAN (ATP) & KKTP', {
            bold: true,
            size: 24,
            align: AlignmentType.CENTER,
            spaceAfter: 100,
            keepNext: true,
          }),
          buildMetaTable(
            [
              ['Mata Pelajaran', project.mapel],
              ['Kelas / Fase', `Kelas ${project.kelas} / Fase ${project.fase}`],
              ['Tahun Ajaran', project.tahunAjaran],
              ['Alokasi JP / Minggu', `${project.jpPerMinggu} JP`],
            ],
            contentWidth
          ),
          p('', { size: 10, spaceAfter: 60 }),
          new Table({
            width: { size: contentWidth, type: WidthType.DXA },
            columnWidths: colWidths,
            layout: TableLayoutType.FIXED,
            rows: [headerRow, ...dataRows],
          }),
          ...buildSignatureBlock(profile, contentWidth),
        ],
      },
    ],
  });
}

export async function exportAtpDocx(profile: GlobalProfile, project: Project): Promise<void> {
  const doc = buildAtpDocument(profile, project);
  await saveDoc(doc, `ATP_KKTP_${safeFileName(project.mapel)}_Kelas${project.kelas}.docx`);
}

export function buildProtaDocument(profile: GlobalProfile, project: Project): Document {
  const { pageProps, contentWidth } = getPageMetrics(profile.defaultPaperSize, false);
  const colWidths = computeColWidths(contentWidth, [6, 12, 44, 26, 12]);
  const span4Width = colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3];

  const buildSemRows = (semester: 1 | 2) => {
    const tps = project.atp.filter((t) => t.semester === semester);
    const total = getAllocatedJP(project.atp, semester);
    const rows: TableRow[] = [
      new TableRow({
        cantSplit: true,
        children: [
          cell(`SEMESTER ${semester} (${semester === 1 ? 'GANJIL' : 'GENAP'})`, {
            widthDxa: contentWidth,
            colSpan: 5,
            fill: 'E2E8F0',
            bold: true,
            size: 18,
          }),
        ],
      }),
    ];
    tps.forEach((tp, idx) => {
      const rowFill = idx % 2 === 1 ? 'F8FAFC' : undefined;
      rows.push(
        new TableRow({
          cantSplit: true,
          children: [
            cell(String(idx + 1), { widthDxa: colWidths[0], fill: rowFill, align: AlignmentType.CENTER, size: 18 }),
            cell(tp.kode, { widthDxa: colWidths[1], fill: rowFill, bold: true, align: AlignmentType.CENTER, size: 18 }),
            cell(tp.tujuan, { widthDxa: colWidths[2], fill: rowFill, size: 18 }),
            cell(tp.materiPokok, { widthDxa: colWidths[3], fill: rowFill, size: 18 }),
            cell(`${tp.jp} JP`, { widthDxa: colWidths[4], fill: rowFill, align: AlignmentType.CENTER, bold: true, size: 18 }),
          ],
        })
      );
    });
    rows.push(
      new TableRow({
        cantSplit: true,
        children: [
          cell(`Jumlah JP Semester ${semester}`, {
            widthDxa: span4Width,
            colSpan: 4,
            align: AlignmentType.RIGHT,
            bold: true,
            fill: 'F1F5F9',
            size: 18,
          }),
          cell(`${total} JP`, {
            widthDxa: colWidths[4],
            align: AlignmentType.CENTER,
            bold: true,
            fill: 'DBEAFE',
            size: 18,
          }),
        ],
      })
    );
    return rows;
  };

  const grandTotal = getAllocatedJP(project.atp, 1) + getAllocatedJP(project.atp, 2);

  return new Document({
    sections: [
      {
        properties: { page: pageProps },
        footers: { default: buildFooter(profile, `Program Tahunan ${project.mapel} Kelas ${project.kelas}`) },
        children: [
          ...buildKopSekolah(profile, contentWidth),
          p('PROGRAM TAHUNAN (PROTA)', {
            bold: true,
            size: 24,
            align: AlignmentType.CENTER,
            spaceAfter: 100,
            keepNext: true,
          }),
          buildMetaTable(
            [
              ['Mata Pelajaran', project.mapel],
              ['Kelas / Fase', `Kelas ${project.kelas} / Fase ${project.fase}`],
              ['Tahun Ajaran', project.tahunAjaran],
              ['Alokasi Waktu / Minggu', `${project.jpPerMinggu} JP`],
            ],
            contentWidth
          ),
          p('', { size: 10, spaceAfter: 60 }),
          new Table({
            width: { size: contentWidth, type: WidthType.DXA },
            columnWidths: colWidths,
            layout: TableLayoutType.FIXED,
            rows: [
              new TableRow({
                tableHeader: true,
                cantSplit: true,
                children: [
                  cell('No', { widthDxa: colWidths[0], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 18 }),
                  cell('Kode TP', { widthDxa: colWidths[1], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 18 }),
                  cell('Tujuan Pembelajaran', { widthDxa: colWidths[2], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 18 }),
                  cell('Lingkup Materi', { widthDxa: colWidths[3], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 18 }),
                  cell('Alokasi (JP)', { widthDxa: colWidths[4], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 18 }),
                ],
              }),
              ...buildSemRows(1),
              ...buildSemRows(2),
              new TableRow({
                cantSplit: true,
                children: [
                  cell('TOTAL ALOKASI WAKTU TAHUNAN', {
                    widthDxa: span4Width,
                    colSpan: 4,
                    align: AlignmentType.RIGHT,
                    bold: true,
                    fill: '1E3A8A',
                    color: 'FFFFFF',
                    size: 18,
                  }),
                  cell(`${grandTotal} JP`, {
                    widthDxa: colWidths[4],
                    align: AlignmentType.CENTER,
                    bold: true,
                    fill: '047857',
                    color: 'FFFFFF',
                    size: 18,
                  }),
                ],
              }),
            ],
          }),
          ...buildSignatureBlock(profile, contentWidth),
        ],
      },
    ],
  });
}

export async function exportProtaDocx(profile: GlobalProfile, project: Project): Promise<void> {
  const doc = buildProtaDocument(profile, project);
  await saveDoc(doc, `PROTA_${safeFileName(project.mapel)}_Kelas${project.kelas}.docx`);
}

export function buildPromesDocument(
  profile: GlobalProfile,
  project: Project,
  semester: 1 | 2
): Document {
  const { pageProps, contentWidth } = getPageMetrics(profile.defaultPaperSize, true);
  const months = getSemesterMonths(project.calendar, semester);
  const tps = project.atp.filter((t) => t.semester === semester);
  const totalWeeks = months.reduce((sum, m) => sum + m.weeks.length, 0);

  // Exact pixel-perfect Landscape matrix column widths (in DXA twips)
  const noW = 460;
  const jpW = 540;
  const tpW = Math.round(contentWidth * 0.27);
  const remainingW = contentWidth - noW - tpW - jpW;
  const weekWidths = computeColWidths(remainingW, Array(totalWeeks).fill(1));
  const colWidths = [noW, tpW, jpW, ...weekWidths];

  const compactMargins = { top: 45, bottom: 45, left: 30, right: 30 };

  let weekCursor = 0;
  const monthCells = months.map((m) => {
    const spanW = weekWidths
      .slice(weekCursor, weekCursor + m.weeks.length)
      .reduce((a, b) => a + b, 0);
    weekCursor += m.weeks.length;
    return cell(m.name.toUpperCase(), {
      widthDxa: spanW,
      colSpan: m.weeks.length,
      fill: '1E3A8A',
      color: 'FFFFFF',
      bold: true,
      align: AlignmentType.CENTER,
      size: 14,
      margins: compactMargins,
    });
  });

  const monthHeaderRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      cell('No', { widthDxa: noW, rowSpan: 2, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 15, margins: compactMargins }),
      cell('TP & Materi Pokok', { widthDxa: tpW, rowSpan: 2, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 15 }),
      cell('JP', { widthDxa: jpW, rowSpan: 2, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 15, margins: compactMargins }),
      ...monthCells,
    ],
  });

  let wIdx = 0;
  const weekHeaderRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: months.flatMap((m) =>
      m.weeks.map((w) => {
        const wDxa = weekWidths[wIdx];
        wIdx += 1;
        return cell(String(w.weekNum), {
          widthDxa: wDxa,
          fill: w.effective ? 'DBEAFE' : 'CBD5E1',
          color: w.effective ? '1E3A8A' : '475569',
          bold: true,
          align: AlignmentType.CENTER,
          size: 13,
          margins: compactMargins,
        });
      })
    ),
  });

  const tpRows = tps.map((tp, idx) => {
    let cellWIdx = 0;
    return new TableRow({
      cantSplit: true,
      children: [
        cell(String(idx + 1), { widthDxa: noW, align: AlignmentType.CENTER, size: 14, margins: compactMargins }),
        cell(`${tp.kode} — ${tp.materiPokok}`, { widthDxa: tpW, size: 14 }),
        cell(String(tp.jp), { widthDxa: jpW, align: AlignmentType.CENTER, bold: true, size: 14, margins: compactMargins }),
        ...months.flatMap((m) =>
          m.weeks.map((w) => {
            const wDxa = weekWidths[cellWIdx];
            cellWIdx += 1;
            const val = project.promes[promesKey(tp.id, m.monthIndex, w.weekNum)] || 0;
            return cell(w.effective ? (val > 0 ? String(val) : '') : '', {
              widthDxa: wDxa,
              fill: w.effective ? (val > 0 ? 'D1FAE5' : undefined) : 'CBD5E1',
              align: AlignmentType.CENTER,
              bold: val > 0,
              size: 13,
              margins: compactMargins,
            });
          })
        ),
      ],
    });
  });

  const notes = months.flatMap((m) =>
    m.weeks
      .filter((w) => !w.effective && w.note)
      .map((w) => `${m.name} Minggu ${w.weekNum}: ${w.note}`)
  );

  const noteRow = new TableRow({
    cantSplit: true,
    children: [
      cell(
        `Keterangan Minggu Tidak Efektif (${totalWeeks} total minggu):\n` +
          (notes.length ? notes.join('  |  ') : 'Semua minggu efektif.'),
        { widthDxa: contentWidth, colSpan: 3 + totalWeeks, fill: 'F1F5F9', size: 14 }
      ),
    ],
  });

  return new Document({
    sections: [
      {
        properties: { page: pageProps },
        footers: { default: buildFooter(profile, `Promes Sem ${semester} ${project.mapel} Kelas ${project.kelas}`) },
        children: [
          ...buildKopSekolah(profile, contentWidth),
          p(`PROGRAM SEMESTER (PROMES) — SEMESTER ${semester} (${semester === 1 ? 'GANJIL' : 'GENAP'})`, {
            bold: true,
            size: 22,
            align: AlignmentType.CENTER,
            spaceAfter: 90,
            keepNext: true,
          }),
          buildMetaTable(
            [
              ['Mata Pelajaran', project.mapel],
              ['Kelas / Fase', `Kelas ${project.kelas} / Fase ${project.fase}`],
              ['Tahun Ajaran', project.tahunAjaran],
              ['JP per Minggu / Pertemuan', `${project.jpPerMinggu} JP / ${project.jpPerPertemuan} JP`],
            ],
            contentWidth
          ),
          p('', { size: 10, spaceAfter: 60 }),
          new Table({
            width: { size: contentWidth, type: WidthType.DXA },
            columnWidths: colWidths,
            layout: TableLayoutType.FIXED,
            rows: [monthHeaderRow, weekHeaderRow, ...tpRows, noteRow],
          }),
          ...buildSignatureBlock(profile, contentWidth),
        ],
      },
    ],
  });
}

export async function exportPromesDocx(
  profile: GlobalProfile,
  project: Project,
  semester: 1 | 2
): Promise<void> {
  const doc = buildPromesDocument(profile, project, semester);
  await saveDoc(doc, `PROMES_Sem${semester}_${safeFileName(project.mapel)}_Kelas${project.kelas}.docx`);
}

export function buildModulAjarDocument(
  profile: GlobalProfile,
  project: Project,
  modul: ModulAjar
): Document {
  const { pageProps, contentWidth } = getPageMetrics(profile.defaultPaperSize, false);
  const tp = project.atp.find((t) => t.id === modul.tpId);
  const twoColWidths = computeColWidths(contentWidth, [23, 77]);

  const sectionTitle = (title: string, pageBreakBefore = false) =>
    new Paragraph({
      pageBreakBefore,
      keepNext: true,
      spacing: { before: pageBreakBefore ? 0 : 180, after: 80 },
      shading: { type: ShadingType.CLEAR, fill: 'DBEAFE', color: 'auto' },
      border: {
        left: { style: BorderStyle.SINGLE, size: 18, color: '1E3A8A' },
      },
      indent: { left: 80 },
      children: [new TextRun({ text: `  ${title}`, font: FONT, bold: true, size: 22, color: '1E3A8A' })],
    });

  const kegiatanChildren = modul.kegiatan.flatMap((k) => [
    p(`Pertemuan Ke-${k.pertemuanKe} (${k.alokasiMenit})`, {
      bold: true,
      size: 20,
      spaceBefore: 110,
      spaceAfter: 50,
      keepNext: true,
    }),
    new Table({
      width: { size: contentWidth, type: WidthType.DXA },
      columnWidths: twoColWidths,
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            cell('Pendahuluan', { widthDxa: twoColWidths[0], fill: 'F1F5F9', bold: true, size: 18 }),
            cell(k.pendahuluan, { widthDxa: twoColWidths[1], size: 18 }),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            cell('Kegiatan Inti', { widthDxa: twoColWidths[0], fill: 'F1F5F9', bold: true, size: 18 }),
            cell(k.inti, { widthDxa: twoColWidths[1], size: 18 }),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            cell('Penutup', { widthDxa: twoColWidths[0], fill: 'F1F5F9', bold: true, size: 18 }),
            cell(k.penutup, { widthDxa: twoColWidths[1], size: 18 }),
          ],
        }),
      ],
    }),
  ]);

  const lkpdHeaderWidths = computeColWidths(contentWidth, [50, 50]);

  return new Document({
    sections: [
      {
        properties: { page: pageProps },
        footers: { default: buildFooter(profile, `Modul Ajar ${tp?.kode || project.mapel}`) },
        children: [
          ...buildKopSekolah(profile, contentWidth),
          p('MODUL AJAR KURIKULUM MERDEKA', { bold: true, size: 24, align: AlignmentType.CENTER, keepNext: true }),
          p(modul.judul, { bold: true, size: 21, align: AlignmentType.CENTER, color: '047857', spaceAfter: 120, keepNext: true }),

          sectionTitle('A. INFORMASI UMUM'),
          buildMetaTable(
            [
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
            ],
            contentWidth
          ),

          sectionTitle('B. KOMPONEN INTI'),
          p('1. Tujuan Pembelajaran', { bold: true, size: 20, keepNext: true }),
          ...multilineParagraphs(modul.komponenInti.tujuanPembelajaran, 19, 180),
          p('2. Pemahaman Bermakna', { bold: true, size: 20, spaceBefore: 80, keepNext: true }),
          ...multilineParagraphs(modul.komponenInti.pemahamanBermakna, 19, 180),
          p('3. Pertanyaan Pemantik', { bold: true, size: 20, spaceBefore: 80, keepNext: true }),
          ...multilineParagraphs(modul.komponenInti.pertanyaanPemantik, 19, 180),

          sectionTitle('C. KEGIATAN PEMBELAJARAN'),
          ...kegiatanChildren,

          sectionTitle('D. ASESMEN'),
          new Table({
            width: { size: contentWidth, type: WidthType.DXA },
            columnWidths: twoColWidths,
            layout: TableLayoutType.FIXED,
            rows: [
              new TableRow({
                cantSplit: true,
                children: [
                  cell('Diagnostik', { widthDxa: twoColWidths[0], fill: 'F1F5F9', bold: true, size: 18 }),
                  cell(modul.asesmenSingkat.diagnostik, { widthDxa: twoColWidths[1], size: 18 }),
                ],
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  cell('Formatif', { widthDxa: twoColWidths[0], fill: 'F1F5F9', bold: true, size: 18 }),
                  cell(modul.asesmenSingkat.formatif, { widthDxa: twoColWidths[1], size: 18 }),
                ],
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  cell('Sumatif', { widthDxa: twoColWidths[0], fill: 'F1F5F9', bold: true, size: 18 }),
                  cell(modul.asesmenSingkat.sumatif, { widthDxa: twoColWidths[1], size: 18 }),
                ],
              }),
            ],
          }),

          ...buildSignatureBlock(profile, contentWidth),

          // Lampiran Materi & LKPD dipisah halaman baru biar langsung siap fotokopi!
          sectionTitle('E. LAMPIRAN — RINGKASAN MATERI', true),
          ...multilineParagraphs(modul.ringkasanMateri, 19, 100),

          sectionTitle(`F. LAMPIRAN — ${modul.lkpd.judul || 'LEMBAR KERJA PESERTA DIDIK (LKPD)'}`, true),
          new Table({
            width: { size: contentWidth, type: WidthType.DXA },
            columnWidths: lkpdHeaderWidths,
            layout: TableLayoutType.FIXED,
            rows: [
              new TableRow({
                cantSplit: true,
                children: [
                  cell('Nama Siswa / Kelompok : ......................................', { widthDxa: lkpdHeaderWidths[0], fill: 'F8FAFC', size: 18 }),
                  cell(`Kelas / Tanggal : ${project.kelas} / ......................`, { widthDxa: lkpdHeaderWidths[1], fill: 'F8FAFC', size: 18 }),
                ],
              }),
            ],
          }),
          p('Petunjuk Pengerjaan:', { bold: true, size: 19, spaceBefore: 100, keepNext: true }),
          ...multilineParagraphs(modul.lkpd.petunjuk, 19, 140),
          p('Aktivitas / Soal LKPD:', { bold: true, size: 19, spaceBefore: 90, keepNext: true }),
          ...multilineParagraphs(modul.lkpd.aktivitas, 19, 140),
        ],
      },
    ],
  });
}

export async function exportModulAjarDocx(
  profile: GlobalProfile,
  project: Project,
  modul: ModulAjar
): Promise<void> {
  const tp = project.atp.find((t) => t.id === modul.tpId);
  const doc = buildModulAjarDocument(profile, project, modul);
  await saveDoc(doc, `MODUL_AJAR_${safeFileName(tp?.kode || modul.judul)}.docx`);
}

export function buildAssessmentDocument(
  profile: GlobalProfile,
  project: Project,
  assessment: Assessment
): Document {
  const { pageProps, contentWidth } = getPageMetrics(profile.defaultPaperSize, false);
  const kisiWidths = computeColWidths(contentWidth, [6, 12, 42, 16, 15, 9]);
  const kunciWidths = computeColWidths(contentWidth, [8, 20, 57, 15]);
  const studentBoxWidths = computeColWidths(contentWidth, [55, 45]);

  const kisiRows = assessment.kisiKisi.map((k, i) => {
    const rowFill = i % 2 === 1 ? 'F8FAFC' : undefined;
    return new TableRow({
      cantSplit: true,
      children: [
        cell(String(k.no || i + 1), { widthDxa: kisiWidths[0], fill: rowFill, align: AlignmentType.CENTER, size: 17 }),
        cell(k.tpKode, { widthDxa: kisiWidths[1], fill: rowFill, bold: true, align: AlignmentType.CENTER, size: 17 }),
        cell(k.indikatorSoal, { widthDxa: kisiWidths[2], fill: rowFill, size: 17 }),
        cell(k.levelKognitif, { widthDxa: kisiWidths[3], fill: rowFill, align: AlignmentType.CENTER, size: 17 }),
        cell(k.bentukSoal, { widthDxa: kisiWidths[4], fill: rowFill, align: AlignmentType.CENTER, size: 17 }),
        cell(k.nomorSoal, { widthDxa: kisiWidths[5], fill: rowFill, align: AlignmentType.CENTER, size: 17 }),
      ],
    });
  });

  const soalParagraphs = assessment.soal.flatMap((s) => {
    const list = [
      p(`${s.nomor}. ${s.pertanyaan}`, {
        bold: true,
        size: 19,
        spaceBefore: 100,
        spaceAfter: 30,
        keepNext: Boolean(s.pilihan && s.pilihan.length > 0),
      }),
    ];
    if (s.pilihan && s.pilihan.length) {
      s.pilihan.forEach((opt) =>
        list.push(p(opt, { size: 19, spaceBefore: 12, spaceAfter: 12, indentLeft: 360 }))
      );
    } else if (s.bentuk === 'Isian Singkat') {
      list.push(p('Jawaban: ....................................................................................', { size: 18, color: '475569', indentLeft: 360, spaceAfter: 60 }));
    } else {
      list.push(p('Jawaban:', { size: 18, color: '475569', indentLeft: 360, spaceAfter: 10 }));
      list.push(p('...................................................................................................................................', { size: 18, color: '94A3B8', indentLeft: 360, spaceAfter: 20 }));
      list.push(p('...................................................................................................................................', { size: 18, color: '94A3B8', indentLeft: 360, spaceAfter: 60 }));
    }
    return list;
  });

  const kunciRows = assessment.soal.map((s, i) => {
    const rowFill = i % 2 === 1 ? 'F8FAFC' : undefined;
    return new TableRow({
      cantSplit: true,
      children: [
        cell(String(s.nomor), { widthDxa: kunciWidths[0], fill: rowFill, align: AlignmentType.CENTER, size: 17 }),
        cell(s.bentuk, { widthDxa: kunciWidths[1], fill: rowFill, align: AlignmentType.CENTER, size: 17 }),
        cell(s.kunciJawaban, { widthDxa: kunciWidths[2], fill: rowFill, size: 17 }),
        cell(String(s.skorMaks), { widthDxa: kunciWidths[3], fill: rowFill, align: AlignmentType.CENTER, bold: true, size: 17 }),
      ],
    });
  });

  return new Document({
    sections: [
      {
        properties: { page: pageProps },
        footers: { default: buildFooter(profile, `Paket Asesmen ${project.mapel} Kelas ${project.kelas}`) },
        children: [
          ...buildKopSekolah(profile, contentWidth),
          p('KISI-KISI PENULISAN SOAL', { bold: true, size: 23, align: AlignmentType.CENTER, keepNext: true }),
          p(assessment.judul, { bold: true, size: 20, align: AlignmentType.CENTER, color: '047857', spaceAfter: 100, keepNext: true }),
          buildMetaTable(
            [
              ['Mata Pelajaran', project.mapel],
              ['Kelas / Fase', `Kelas ${project.kelas} / Fase ${project.fase}`],
              ['Jenis Asesmen', assessment.jenis === 'formatif' ? 'Formatif' : 'Sumatif'],
              ['Lingkup Materi', assessment.lingkupMateri],
            ],
            contentWidth
          ),
          p('1. Kisi-Kisi Soal', { bold: true, size: 21, spaceBefore: 140, keepNext: true }),
          new Table({
            width: { size: contentWidth, type: WidthType.DXA },
            columnWidths: kisiWidths,
            layout: TableLayoutType.FIXED,
            rows: [
              new TableRow({
                tableHeader: true,
                cantSplit: true,
                children: [
                  cell('No', { widthDxa: kisiWidths[0], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Kode TP', { widthDxa: kisiWidths[1], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Indikator Soal', { widthDxa: kisiWidths[2], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Level', { widthDxa: kisiWidths[3], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Bentuk', { widthDxa: kisiWidths[4], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('No. Soal', { widthDxa: kisiWidths[5], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                ],
              }),
              ...kisiRows,
            ],
          }),

          // Halaman baru khusus Naskah Soal Siswa biar langsung siap fotokopi!
          p('LEMBAR SOAL PESERTA DIDIK', {
            bold: true,
            size: 22,
            align: AlignmentType.CENTER,
            pageBreakBefore: true,
            keepNext: true,
          }),
          p(`${assessment.judul} — ${project.mapel} Kelas ${project.kelas}`, {
            bold: true,
            size: 19,
            align: AlignmentType.CENTER,
            color: '1E3A8A',
            spaceAfter: 90,
            keepNext: true,
          }),
          new Table({
            width: { size: contentWidth, type: WidthType.DXA },
            columnWidths: studentBoxWidths,
            layout: TableLayoutType.FIXED,
            rows: [
              new TableRow({
                cantSplit: true,
                children: [
                  cell('Nama Siswa : ...................................................', { widthDxa: studentBoxWidths[0], fill: 'F8FAFC', size: 18 }),
                  cell(`Kelas / Tanggal : ${project.kelas} / ......................`, { widthDxa: studentBoxWidths[1], fill: 'F8FAFC', size: 18 }),
                ],
              }),
            ],
          }),
          p('Petunjuk: Bacalah setiap soal dengan teliti, lalu kerjakan dengan jujur dan rapi!', {
            italic: true,
            size: 18,
            color: '334155',
            spaceBefore: 80,
            spaceAfter: 60,
          }),
          ...soalParagraphs,

          // Halaman baru khusus Kunci Jawaban & Pedoman Penskoran (pegangan guru)
          p('KUNCI JAWABAN & PEDOMAN PENSKORAN (PEGANGAN GURU)', {
            bold: true,
            size: 21,
            align: AlignmentType.CENTER,
            color: '047857',
            pageBreakBefore: true,
            spaceAfter: 100,
            keepNext: true,
          }),
          new Table({
            width: { size: contentWidth, type: WidthType.DXA },
            columnWidths: kunciWidths,
            layout: TableLayoutType.FIXED,
            rows: [
              new TableRow({
                tableHeader: true,
                cantSplit: true,
                children: [
                  cell('No', { widthDxa: kunciWidths[0], fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Bentuk', { widthDxa: kunciWidths[1], fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Kunci Jawaban', { widthDxa: kunciWidths[2], fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                  cell('Skor Maks', { widthDxa: kunciWidths[3], fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 17 }),
                ],
              }),
              ...kunciRows,
            ],
          }),
          p('Pedoman Penskoran:', { bold: true, size: 20, spaceBefore: 140, keepNext: true }),
          ...multilineParagraphs(assessment.pedomanPenskoran, 18, 120),
          ...buildSignatureBlock(profile, contentWidth),
        ],
      },
    ],
  });
}

export async function exportAssessmentDocx(
  profile: GlobalProfile,
  project: Project,
  assessment: Assessment
): Promise<void> {
  const doc = buildAssessmentDocument(profile, project, assessment);
  await saveDoc(doc, `ASESMEN_${safeFileName(assessment.judul)}.docx`);
}

export function buildRekapNilaiDocument(profile: GlobalProfile, project: Project): Document {
  const { pageProps, contentWidth } = getPageMetrics(profile.defaultPaperSize, true);
  const tps = project.atp;

  const noW = 480;
  const nisnW = 1350;
  const namaW = 3000;
  const avgW = 1100;
  const statusW = 1800;
  const remainingW = Math.max(1200, contentWidth - noW - nisnW - namaW - avgW - statusW);
  const tpWidths = tps.length > 0 ? computeColWidths(remainingW, Array(tps.length).fill(1)) : [];
  const colWidths = [noW, nisnW, namaW, ...tpWidths, avgW, statusW];

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      cell('No', { widthDxa: noW, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 16 }),
      cell('NISN', { widthDxa: nisnW, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 16 }),
      cell('Nama Siswa', { widthDxa: namaW, fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 16 }),
      ...tps.map((tp, idx) =>
        cell(tp.kode, { widthDxa: tpWidths[idx], fill: '1E3A8A', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 15 })
      ),
      cell('Rata-Rata', { widthDxa: avgW, fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 16 }),
      cell('Status KKTP', { widthDxa: statusW, fill: '047857', color: 'FFFFFF', bold: true, align: AlignmentType.CENTER, size: 16 }),
    ],
  });

  const rows = project.students.map((stu, idx) => {
    const vals: number[] = [];
    const rowFill = idx % 2 === 1 ? 'F8FAFC' : undefined;
    const tpCells = tps.map((tp, tIdx) => {
      const val = project.scores[scoreKey(stu.id, tp.id)];
      if (typeof val === 'number' && !Number.isNaN(val)) {
        vals.push(val);
        return cell(String(val), { widthDxa: tpWidths[tIdx], fill: rowFill, align: AlignmentType.CENTER, size: 16 });
      }
      return cell('-', { widthDxa: tpWidths[tIdx], fill: rowFill, align: AlignmentType.CENTER, size: 16, color: '94A3B8' });
    });

    const avg = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : 0;
    const status = vals.length ? getIntervalStatus(avg).label : '-';

    return new TableRow({
      cantSplit: true,
      children: [
        cell(String(idx + 1), { widthDxa: noW, fill: rowFill, align: AlignmentType.CENTER, size: 16 }),
        cell(stu.nisn || '-', { widthDxa: nisnW, fill: rowFill, align: AlignmentType.CENTER, size: 16 }),
        cell(stu.nama, { widthDxa: namaW, fill: rowFill, size: 16 }),
        ...tpCells,
        cell(vals.length ? String(avg) : '-', { widthDxa: avgW, align: AlignmentType.CENTER, bold: true, fill: 'ECFDF5', size: 16 }),
        cell(status, { widthDxa: statusW, align: AlignmentType.CENTER, bold: true, fill: rowFill, size: 15 }),
      ],
    });
  });

  return new Document({
    sections: [
      {
        properties: { page: pageProps },
        footers: { default: buildFooter(profile, `Rekap Nilai ${project.mapel} Kelas ${project.kelas}`) },
        children: [
          ...buildKopSekolah(profile, contentWidth),
          p('REKAPITULASI NILAI & KETERCAPAIAN KKTP', {
            bold: true,
            size: 23,
            align: AlignmentType.CENTER,
            spaceAfter: 100,
            keepNext: true,
          }),
          buildMetaTable(
            [
              ['Mata Pelajaran', project.mapel],
              ['Kelas / Fase', `Kelas ${project.kelas} / Fase ${project.fase}`],
              ['Tahun Ajaran', project.tahunAjaran],
              ['Jumlah Siswa', `${project.students.length} siswa`],
            ],
            contentWidth
          ),
          p('', { size: 10, spaceAfter: 60 }),
          new Table({
            width: { size: contentWidth, type: WidthType.DXA },
            columnWidths: colWidths,
            layout: TableLayoutType.FIXED,
            rows: [headerRow, ...rows],
          }),
          ...buildSignatureBlock(profile, contentWidth),
        ],
      },
    ],
  });
}

export async function exportRekapNilaiDocx(profile: GlobalProfile, project: Project): Promise<void> {
  const doc = buildRekapNilaiDocument(profile, project);
  await saveDoc(doc, `REKAP_NILAI_${safeFileName(project.mapel)}_Kelas${project.kelas}.docx`);
}
