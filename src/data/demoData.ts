import { AppState, Project } from '../types/app';
import { createDefaultCalendar, createDefaultKKTP } from './constants';
import { autoDistributePromes, scoreKey } from '../utils/calendar';

export function buildDemoProject(): Project {
  const cp1Id = 'cp_demo_1';
  const cp2Id = 'cp_demo_2';

  const tp1Id = 'tp_demo_1';
  const tp2Id = 'tp_demo_2';
  const tp3Id = 'tp_demo_3';
  const tp4Id = 'tp_demo_4';
  const tp5Id = 'tp_demo_5';
  const tp6Id = 'tp_demo_6';

  const baseProject: Project = {
    id: 'proj_demo_ipas_5',
    name: 'IPAS - Kelas 5 (Demo)',
    mapel: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
    kelas: '5',
    fase: 'C',
    tahunAjaran: '2026/2027',
    jpPerMinggu: 4,
    jpPerPertemuan: 2,
    cps: [
      {
        id: cp1Id,
        elemen: 'Pemahaman IPAS (Sains dan Sosial)',
        teksCP:
          'Peserta didik memahami sistem organ tubuh manusia yang dikaitkan dengan cara menjaga kesehatan tubuhnya; hubungan antar komponen biotik dan abiotik serta pengaruhnya terhadap ekosistem; siklus air dan kaitannya dengan upaya menjaga ketersediaan air; fenomena gelombang bunyi dan cahaya dalam kehidupan sehari-hari; upaya penghematan energi serta pemanfaatan sumber energi alternatif dari sumber daya yang ada di sekitarnya sebagai upaya mitigasi perubahan iklim.',
      },
      {
        id: cp2Id,
        elemen: 'Keterampilan Proses',
        teksCP:
          'Peserta didik mengamati fenomena dan peristiwa secara sederhana dengan menggunakan pancaindra, mencatat hasil pengamatannya, serta mencari persamaan dan perbedaannya. Peserta didik mempertanyakan dan memprediksi, merencanakan serta melakukan penyelidikan sederhana, memproses dan menganalisis data, mengevaluasi serta merefleksi, dan mengomunikasikan hasil penyelidikan secara lisan maupun tertulis.',
      },
    ],
    atp: [
      {
        id: tp1Id,
        kode: 'TP 5.1',
        cpId: cp1Id,
        tujuan: 'Peserta didik dapat menjelaskan sifat-sifat cahaya dan bunyi serta penerapannya dalam kehidupan sehari-hari.',
        materiPokok: 'Melihat karena Cahaya & Mendengar karena Bunyi',
        dimensiP3: ['Bernalar Kritis', 'Kreatif'],
        jp: 20,
        semester: 1,
        kktp: {
          model: 'interval',
          deskripsi: [
            { id: 'd1', kriteria: 'Menjelaskan minimal 3 sifat cahaya melalui percobaan sederhana.', memadai: true },
            { id: 'd2', kriteria: 'Menjelaskan proses perambatan bunyi pada medium padat, cair, dan gas.', memadai: true },
          ],
          rubrik: [
            {
              id: 'r1',
              aspek: 'Pemahaman Sifat Cahaya & Bunyi',
              perluBimbingan: 'Belum mampu menyebutkan sifat cahaya maupun bunyi dengan tepat.',
              cukup: 'Mampu menyebutkan 2 sifat cahaya atau bunyi namun belum disertai contoh.',
              baik: 'Mampu menjelaskan sifat cahaya dan bunyi beserta contoh sehari-hari.',
              sangatBaik: 'Mampu menjelaskan, membuktikan lewat percobaan, dan menyimpulkan secara mandiri.',
            },
          ],
          interval: createDefaultKKTP().interval,
        },
      },
      {
        id: tp2Id,
        kode: 'TP 5.2',
        cpId: cp1Id,
        tujuan: 'Peserta didik dapat menganalisis hubungan antar komponen biotik dan abiotik serta rantai makanan dalam suatu ekosistem.',
        materiPokok: 'Harmoni dalam Ekosistem',
        dimensiP3: ['Bergotong Royong', 'Bernalar Kritis'],
        jp: 24,
        semester: 1,
        kktp: {
          model: 'rubrik',
          deskripsi: [
            { id: 'd1', kriteria: 'Mengidentifikasi peran produsen, konsumen, dan pengurai.', memadai: true },
            { id: 'd2', kriteria: 'Membuat bagan rantai makanan di lingkungan sekitar.', memadai: true },
          ],
          rubrik: [
            {
              id: 'r1',
              aspek: 'Analisis Rantai Makanan',
              perluBimbingan: 'Belum dapat membedakan peran produsen, konsumen, dan pengurai.',
              cukup: 'Dapat membedakan peran makhluk hidup namun urutan rantai makanan masih keliru.',
              baik: 'Dapat menyusun rantai makanan sederhana dengan urutan yang tepat.',
              sangatBaik: 'Dapat menganalisis dampak perubahan satu populasi terhadap keseimbangan ekosistem.',
            },
          ],
          interval: createDefaultKKTP().interval,
        },
      },
      {
        id: tp3Id,
        kode: 'TP 5.3',
        cpId: cp2Id,
        tujuan: 'Peserta didik dapat melakukan penyelidikan sederhana tentang sifat magnet, listrik, dan pemanfaatan teknologi ramah lingkungan.',
        materiPokok: 'Magnet, Listrik, dan Teknologi untuk Kehidupan',
        dimensiP3: ['Kreatif', 'Mandiri'],
        jp: 28,
        semester: 1,
        kktp: createDefaultKKTP(),
      },
      {
        id: tp4Id,
        kode: 'TP 5.4',
        cpId: cp1Id,
        tujuan: 'Peserta didik dapat menjelaskan sistem organ pernapasan dan pencernaan manusia serta cara menjaga kesehatannya.',
        materiPokok: 'Bagaimana Kita Hidup dan Bertumbuh',
        dimensiP3: ['Mandiri', 'Bernalar Kritis'],
        jp: 24,
        semester: 2,
        kktp: createDefaultKKTP(),
      },
      {
        id: tp5Id,
        kode: 'TP 5.5',
        cpId: cp1Id,
        tujuan: 'Peserta didik dapat mengidentifikasi tahapan siklus air dan menganalisis upaya menjaga ketersediaan air bersih.',
        materiPokok: 'Air untuk Kehidupan & Bumi Kita',
        dimensiP3: ['Beriman, Bertakwa kepada Tuhan YME, dan Berakhlak Mulia', 'Bergotong Royong'],
        jp: 24,
        semester: 2,
        kktp: createDefaultKKTP(),
      },
      {
        id: tp6Id,
        kode: 'TP 5.6',
        cpId: cp2Id,
        tujuan: 'Peserta didik dapat menyajikan laporan pengamatan mengenai perubahan kondisi lingkungan dan upaya penghematan energi.',
        materiPokok: 'Daerahku Kebanggaanku & Hemat Energi',
        dimensiP3: ['Kreatif', 'Berkebinekaan Global'],
        jp: 24,
        semester: 2,
        kktp: createDefaultKKTP(),
      },
    ],
    calendar: createDefaultCalendar(),
    promes: {},
    modulAjar: [
      {
        id: 'modul_demo_1',
        tpId: tp1Id,
        judul: 'Modul Ajar IPAS: Sifat-Sifat Cahaya di Sekitar Kita',
        modelPembelajaran: 'Problem Based Learning (PBL)',
        saranaMedia: 'Senter, cermin datar, gelas bening, air, pensil, karton berlubang, LKPD cetak',
        jumlahPertemuan: 2,
        infoUmum: {
          kompetensiAwal: 'Peserta didik telah mengenal sumber cahaya alami (matahari) dan buatan (lampu) di kelas sebelumnya.',
          profilPelajarPancasila: 'Bernalar Kritis dan Kreatif.',
          targetPesertaDidik: 'Peserta didik reguler (28 siswa) dengan gaya belajar visual, auditori, dan kinestetik.',
          saranaPrasarana: 'Ruang kelas, senter, cermin, gelas berisi air, pensil, karton berlubang, proyektor (opsional), LKPD.',
          modelPembelajaran: 'Problem Based Learning (PBL)',
        },
        komponenInti: {
          tujuanPembelajaran: 'Peserta didik dapat menjelaskan sifat-sifat cahaya dan penerapannya dalam kehidupan sehari-hari melalui percobaan sederhana.',
          pemahamanBermakna: 'Cahaya memungkinkan kita melihat benda di sekitar dan memiliki sifat khas yang dimanfaatkan dalam berbagai alat optik.',
          pertanyaanPemantik:
            '1. Mengapa pensil yang dicelupkan ke dalam gelas berisi air tampak bengkok?\n2. Mengapa kita tidak dapat melihat benda di ruangan yang gelap gulita?',
        },
        kegiatan: [
          {
            pertemuanKe: 1,
            alokasiMenit: '2 × 35 Menit (70 Menit)',
            pendahuluan: 'Guru menyapa siswa, berdoa bersama, mengecek kehadiran, melakukan apersepsi dengan mematikan/menyalakan senter, lalu menyampaikan tujuan pembelajaran.',
            inti: 'Orientasi masalah: Guru menunjukkan fenomena pensil tampak patah di dalam air.\nOrganisasi belajar: Siswa dibagi menjadi 5 kelompok heterogen dan menerima LKPD.\nPenyelidikan: Kelompok melakukan 3 stasiun percobaan (cahaya merambat lurus, menembus benda bening, dan dapat dipantulkan).\nPresentasi: Perwakilan kelompok menyampaikan hasil pengamatan.\nAnalisis & evaluasi: Guru bersama siswa menyimpulkan sifat-sifat cahaya yang ditemukan.',
            penutup: 'Siswa melakukan refleksi singkat (1 hal baru yang dipelajari dan 1 hal yang masih ingin ditanyakan), guru memberi penguatan dan menutup dengan doa.',
          },
          {
            pertemuanKe: 2,
            alokasiMenit: '2 × 35 Menit (70 Menit)',
            pendahuluan: 'Guru mengulas kembali hasil pertemuan 1 dengan kuis cepat 3 pertanyaan lisan.',
            inti: 'Orientasi masalah: Bagaimana pelangi bisa terbentuk setelah hujan?\nPenyelidikan: Kelompok melakukan percobaan pembiasan cahaya (gelas + air + pensil) dan penguraian cahaya sederhana.\nKarya mini: Setiap kelompok membuat poster ringkas "Sifat Cahaya & Contohnya di Sekolah".\nGallery walk & umpan balik antar kelompok.',
            penutup: 'Siswa mengerjakan asesmen formatif singkat (5 soal), guru mengapresiasi kerja sama kelompok, dan menutup pembelajaran.',
          },
        ],
        asesmenSingkat: {
          diagnostik: 'Pertanyaan pemantik lisan di awal pertemuan untuk memetakan pemahaman awal tentang sumber cahaya.',
          formatif: 'Observasi keaktifan selama percobaan kelompok menggunakan lembar ceklis dan kuis 5 soal di akhir pertemuan 2.',
          sumatif: 'Uji pemahaman tertulis terkait 5 sifat cahaya dan penerapannya dalam kehidupan sehari-hari.',
        },
        ringkasanMateri:
          'Sifat-sifat cahaya meliputi:\n1. Cahaya merambat lurus (contoh: sinar senter di ruang gelap).\n2. Cahaya menembus benda bening (contoh: cahaya matahari melewati kaca jendela).\n3. Cahaya dapat dipantulkan (contoh: bayangan wajah pada cermin).\n4. Cahaya dapat dibiaskan (contoh: pensil dalam gelas air tampak bengkok).\n5. Cahaya dapat diuraikan (contoh: terbentuknya pelangi).',
        lkpd: {
          judul: 'LKPD: Detektif Cahaya di Kelas',
          petunjuk: '1. Bentuk kelompok 4–5 orang.\n2. Lakukan setiap percobaan secara bergantian.\n3. Catat hasil pengamatanmu dengan jujur pada tabel pengamatan.',
          aktivitas:
            'Percobaan A (Merambat Lurus): Susun 3 karton berlubang sejajar, sorotkan senter. Apa yang terjadi?\nPercobaan B (Menembus Benda Bening): Sorotkan senter ke kaca bening vs karton tebal. Bandingkan hasilnya.\nPercobaan C (Pembiasan): Masukkan pensil ke gelas berisi air, amati dari samping.\nPertanyaan Diskusi: Sebutkan 2 alat di rumahmu yang memanfaatkan sifat cahaya!',
        },
        updatedAt: new Date().toISOString(),
      },
    ],
    assessments: [
      {
        id: 'asesmen_demo_1',
        tpId: tp1Id,
        judul: 'Asesmen Formatif: Sifat-Sifat Cahaya & Bunyi',
        jenis: 'formatif',
        lingkupMateri: 'Melihat karena Cahaya & Mendengar karena Bunyi',
        kisiKisi: [
          {
            id: 'kk1',
            no: 1,
            tpKode: 'TP 5.1',
            indikatorSoal: 'Disajikan gambar percobaan pensil dalam air, siswa menentukan sifat cahaya yang terjadi.',
            levelKognitif: 'C2 (Memahami)',
            bentukSoal: 'Pilihan Ganda',
            nomorSoal: '1',
          },
          {
            id: 'kk2',
            no: 2,
            tpKode: 'TP 5.1',
            indikatorSoal: 'Siswa mengidentifikasi medium perambatan bunyi yang paling cepat.',
            levelKognitif: 'C2 (Memahami)',
            bentukSoal: 'Pilihan Ganda',
            nomorSoal: '2',
          },
          {
            id: 'kk3',
            no: 3,
            tpKode: 'TP 5.1',
            indikatorSoal: 'Siswa menyebutkan contoh benda yang memanfaatkan pemantulan cahaya.',
            levelKognitif: 'C1 (Mengingat)',
            bentukSoal: 'Isian Singkat',
            nomorSoal: '3',
          },
          {
            id: 'kk4',
            no: 4,
            tpKode: 'TP 5.1',
            indikatorSoal: 'Siswa menjelaskan alasan kita dapat melihat warna pelangi setelah hujan.',
            levelKognitif: 'C4 (Menganalisis)',
            bentukSoal: 'Uraian',
            nomorSoal: '4',
          },
        ],
        soal: [
          {
            id: 's1',
            nomor: 1,
            bentuk: 'Pilihan Ganda',
            pertanyaan: 'Pensil yang dimasukkan ke dalam gelas bening berisi air tampak bengkok atau patah. Hal ini membuktikan bahwa cahaya dapat ....',
            pilihan: ['A. Merambat lurus', 'B. Dibiaskan', 'C. Menembus benda gelap', 'D. Diserap seluruhnya'],
            kunciJawaban: 'B. Dibiaskan',
            skorMaks: 20,
          },
          {
            id: 's2',
            nomor: 2,
            bentuk: 'Pilihan Ganda',
            pertanyaan: 'Bunyi merambat paling cepat melalui medium ....',
            pilihan: ['A. Udara', 'B. Air', 'C. Benda padat', 'D. Ruang hampa'],
            kunciJawaban: 'C. Benda padat',
            skorMaks: 20,
          },
          {
            id: 's3',
            nomor: 3,
            bentuk: 'Isian Singkat',
            pertanyaan: 'Alat yang dipasang di sisi kanan dan kiri sepeda motor untuk melihat kendaraan di belakang menggunakan sifat pemantulan cahaya adalah ....',
            kunciJawaban: 'Kaca spion',
            skorMaks: 25,
          },
          {
            id: 's4',
            nomor: 4,
            bentuk: 'Uraian',
            pertanyaan: 'Jelaskan secara singkat bagaimana pelangi dapat terbentuk setelah turun hujan!',
            kunciJawaban: 'Pelangi terbentuk karena cahaya matahari mengalami pembiasan dan penguraian oleh titik-titik air hujan di udara sehingga memunculkan spektrum warna.',
            skorMaks: 35,
          },
        ],
        pedomanPenskoran:
          'Nilai Akhir = (Total Skor Perolehan / 100) × 100. Soal 1–2 @20 poin, Soal 3 = 25 poin, Soal 4 = 35 poin (jawaban lengkap & tepat = 35, cukup tepat = 20–30, kurang tepat = 5–15).',
        updatedAt: new Date().toISOString(),
      },
    ],
    students: [
      { id: 'stu_1', nama: 'Aisyah Putri Ramadhani', nisn: '0154829101' },
      { id: 'stu_2', nama: 'Bima Pratama Wijaya', nisn: '0154829102' },
      { id: 'stu_3', nama: 'Citra Lestari', nisn: '0154829103' },
      { id: 'stu_4', nama: 'Dimas Aditya Saputra', nisn: '0154829104' },
      { id: 'stu_5', nama: 'Eka Nurul Hidayah', nisn: '0154829105' },
    ],
    scores: {
      [scoreKey('stu_1', tp1Id)]: 90,
      [scoreKey('stu_1', tp2Id)]: 88,
      [scoreKey('stu_2', tp1Id)]: 78,
      [scoreKey('stu_2', tp2Id)]: 82,
      [scoreKey('stu_3', tp1Id)]: 64,
      [scoreKey('stu_3', tp2Id)]: 70,
      [scoreKey('stu_4', tp1Id)]: 92,
      [scoreKey('stu_4', tp2Id)]: 85,
      [scoreKey('stu_5', tp1Id)]: 38,
      [scoreKey('stu_5', tp2Id)]: 58,
    },
    updatedAt: new Date().toISOString(),
  };

  // Auto-distribute Promes for both semesters
  const withSem1 = { ...baseProject, promes: autoDistributePromes(baseProject, 1) };
  const withBoth = { ...withSem1, promes: autoDistributePromes(withSem1, 2) };
  return withBoth;
}

export function buildDemoState(existing?: AppState): AppState {
  const demoProject = buildDemoProject();
  const baseProfile = existing?.globalProfile || {
    schoolName: 'SD Negeri 172/III Pesisir Bukit',
    schoolAddress: 'Jl. Pendidikan No. 12, Pesisir Bukit',
    regency: 'Kota Sungai Penuh',
    logoBase64: '',
    principalName: 'Drs. H. Rahmad Hidayat, M.Pd.',
    principalNip: '197005121995031002',
    teacherName: 'Yfm, S.Pd.',
    teacherNip: '199208152019032005',
    defaultPaperSize: 'A4' as const,
    aiProvider: 'gemini' as const,
    geminiApiKey: '',
    geminiModel: 'gemini-2.5-flash',
    customGeminiModel: '',
    customApiBaseUrl: 'https://nbytes.id/v1',
    customApiKey: '',
    customApiModel: 'deepseek-v4.1-flash-1017-hemat',
  };

  const keepOtherProjects = (existing?.projects || []).filter((p) => p.id !== demoProject.id);

  return {
    version: 1,
    globalProfile: {
      ...baseProfile,
      schoolName: baseProfile.schoolName || 'SD Negeri 172/III Pesisir Bukit',
      principalName: baseProfile.principalName || 'Drs. H. Rahmad Hidayat, M.Pd.',
      principalNip: baseProfile.principalNip || '197005121995031002',
      teacherName: baseProfile.teacherName || 'Yfm, S.Pd.',
      teacherNip: baseProfile.teacherNip || '199208152019032005',
    },
    projects: [demoProject, ...keepOtherProjects],
    activeProjectId: demoProject.id,
  };
}
