import { PDF_PAGE_OFFSET } from '../lib/config';

export interface Chapter {
  no: number;
  title: string;
  titleVocalized: string;
  fromVerse: number;
  toVerse: number;
  printedPage: number;
}

export const CHAPTERS: readonly Chapter[] = [
  { no: 0, title: 'المقدمة', titleVocalized: 'المقدمة', fromVerse: 1, toVerse: 7, printedPage: 1 },
  { no: 1, title: 'الكلام وما يتألف منه', titleVocalized: 'الكَلَامُ وَمَا يَتَأَلَّفُ مِنْهُ', fromVerse: 8, toVerse: 14, printedPage: 1 },
  { no: 2, title: 'المعرب والمبني', titleVocalized: 'المُعْرَبُ وَالمَبْنِيُّ', fromVerse: 15, toVerse: 51, printedPage: 2 },
  { no: 3, title: 'النكرة والمعرفة', titleVocalized: 'النَّكِرَةُ وَالمَعْرِفَةُ', fromVerse: 52, toVerse: 71, printedPage: 4 },
  { no: 4, title: 'العلم', titleVocalized: 'العَلَمُ', fromVerse: 72, toVerse: 81, printedPage: 5 },
  { no: 5, title: 'اسم الإشارة', titleVocalized: 'اسْمُ الإِشَارَةِ', fromVerse: 82, toVerse: 87, printedPage: 6 },
  { no: 6, title: 'الموصول', titleVocalized: 'المَوْصُولُ', fromVerse: 88, toVerse: 105, printedPage: 6 },
  { no: 7, title: 'المعرف بأداة التعريف', titleVocalized: 'المُعَرَّفُ بِأَدَاةِ التَّعْرِيفِ', fromVerse: 106, toVerse: 112, printedPage: 7 },
  { no: 8, title: 'الابتداء', titleVocalized: 'الابْتِدَاءُ', fromVerse: 113, toVerse: 142, printedPage: 8 },
  { no: 9, title: 'كان وأخواتها', titleVocalized: '(كَانَ) وَأَخَوَاتُهَا', fromVerse: 143, toVerse: 157, printedPage: 10 },
  { no: 10, title: 'فصل في ما ولا ولات وإن المشبهات بليس', titleVocalized: 'فَصْلٌ فِي (مَا) وَ(لَا) وَ(لَاتَ) وَ(إِنْ) المُشَبَّهَاتِ بِـ (لَيْسَ)', fromVerse: 158, toVerse: 163, printedPage: 10 },
  { no: 11, title: 'أفعال المقاربة', titleVocalized: 'أَفْعَالُ المُقَارَبَةِ', fromVerse: 164, toVerse: 173, printedPage: 11 },
  { no: 12, title: 'إن وأخواتها', titleVocalized: '(إِنَّ) وَأَخَوَاتُهَا', fromVerse: 174, toVerse: 196, printedPage: 12 },
  { no: 13, title: 'لا التي لنفي الجنس', titleVocalized: '(لَا) الَّتِي لِنَفْيِ الجِنْسِ', fromVerse: 197, toVerse: 205, printedPage: 13 },
  { no: 14, title: 'ظن وأخواتها', titleVocalized: '(ظَنَّ) وَأَخَوَاتُهَا', fromVerse: 206, toVerse: 219, printedPage: 14 },
  { no: 15, title: 'أعلم وأرى', titleVocalized: '(أَعْلَمَ) وَ(أَرَى)', fromVerse: 220, toVerse: 224, printedPage: 15 },
  { no: 16, title: 'الفاعل', titleVocalized: 'الفَاعِلُ', fromVerse: 225, toVerse: 241, printedPage: 15 },
  { no: 17, title: 'النائب عن الفاعل', titleVocalized: 'النَّائِبُ عَنِ الفَاعِلِ', fromVerse: 242, toVerse: 254, printedPage: 16 },
  { no: 18, title: 'اشتغال العامل عن المعمول', titleVocalized: 'اشْتِغَالُ العَامِلِ عَنِ المَعْمُولِ', fromVerse: 255, toVerse: 266, printedPage: 17 },
  { no: 19, title: 'تعدي الفعل ولزومه', titleVocalized: 'تَعَدِّي الفِعْلِ وَلُزُومُهُ', fromVerse: 267, toVerse: 277, printedPage: 18 },
  { no: 20, title: 'التنازع في العمل', titleVocalized: 'التَّنَازُعُ فِي العَمَلِ', fromVerse: 278, toVerse: 285, printedPage: 18 },
  { no: 21, title: 'المفعول المطلق', titleVocalized: 'المَفْعُولُ المُطْلَقُ', fromVerse: 286, toVerse: 297, printedPage: 19 },
  { no: 22, title: 'المفعول له', titleVocalized: 'المَفْعُولُ لَهُ', fromVerse: 298, toVerse: 302, printedPage: 20 },
  { no: 23, title: 'المفعول فيه وهو المسمى ظرفا', titleVocalized: 'المَفْعُولُ فِيهِ وَهُوَ المُسَمَّى ظَرْفًا', fromVerse: 303, toVerse: 310, printedPage: 20 },
  { no: 24, title: 'المفعول معه', titleVocalized: 'المَفْعُولُ مَعَهُ', fromVerse: 311, toVerse: 315, printedPage: 21 },
  { no: 25, title: 'الاستثناء', titleVocalized: 'الاسْتِثْنَاءُ', fromVerse: 316, toVerse: 331, printedPage: 21 },
  { no: 26, title: 'الحال', titleVocalized: 'الحَالُ', fromVerse: 332, toVerse: 355, printedPage: 22 },
  { no: 27, title: 'التمييز', titleVocalized: 'التَّمْيِيزُ', fromVerse: 356, toVerse: 363, printedPage: 24 },
  { no: 28, title: 'حروف الجر', titleVocalized: 'حُرُوفُ الجَرِّ', fromVerse: 364, toVerse: 384, printedPage: 24 },
  { no: 29, title: 'الإضافة', titleVocalized: 'الإِضَافَةُ', fromVerse: 385, toVerse: 419, printedPage: 25 },
  { no: 30, title: 'المضاف إلى ياء المتكلم', titleVocalized: 'المُضَافُ إِلَى يَاءِ المُتَكَلِّمِ', fromVerse: 420, toVerse: 423, printedPage: 27 },
  { no: 31, title: 'إعمال المصدر', titleVocalized: 'إِعْمَالُ المَصْدَرِ', fromVerse: 424, toVerse: 427, printedPage: 28 },
  { no: 32, title: 'إعمال اسم الفاعل وصيغ المبالغة واسم المفعول', titleVocalized: 'إِعْمَالُ اسْمِ الفَاعِلِ، وَصِيَغِ المُبَالَغَةِ، وَاسْمِ المَفْعُولِ', fromVerse: 428, toVerse: 439, printedPage: 28 },
  { no: 33, title: 'أبنية المصادر', titleVocalized: 'أَبْنِيَةُ المَصَادِرِ', fromVerse: 440, toVerse: 456, printedPage: 29 },
  { no: 34, title: 'أبنية أسماء الفاعلين والمفعولين', titleVocalized: 'أَبْنِيَةُ أَسْمَاءِ الفَاعِلِينَ وَالمَفْعُولِينَ', fromVerse: 457, toVerse: 466, printedPage: 30 },
  { no: 35, title: 'الصفة المشبهة باسم الفاعل', titleVocalized: 'الصِّفَةُ المُشَبَّهَةُ بِاسْمِ الفَاعِلِ', fromVerse: 467, toVerse: 473, printedPage: 30 },
  { no: 36, title: 'التعجب', titleVocalized: 'التَّعَجُّبُ', fromVerse: 474, toVerse: 484, printedPage: 31 },
  { no: 37, title: 'نعم وبئس وما جرى مجراهما', titleVocalized: '(نِعْمَ) وَ(بِئْسَ) وَمَا جَرَى مَجْرَاهُمَا', fromVerse: 485, toVerse: 495, printedPage: 32 },
  { no: 38, title: 'أفعل التفضيل', titleVocalized: '(أَفْعَلُ) التَّفْضِيلِ', fromVerse: 496, toVerse: 505, printedPage: 32 },
  { no: 39, title: 'النعت', titleVocalized: 'النَّعْتُ', fromVerse: 506, toVerse: 519, printedPage: 33 },
  { no: 40, title: 'التوكيد', titleVocalized: 'التَّوْكِيدُ', fromVerse: 520, toVerse: 533, printedPage: 34 },
  { no: 41, title: 'العطف', titleVocalized: 'العَطْفُ', fromVerse: 534, toVerse: 539, printedPage: 35 },
  { no: 42, title: 'عطف النسق', titleVocalized: 'عَطْفُ النَّسَقِ', fromVerse: 540, toVerse: 564, printedPage: 35 },
  { no: 43, title: 'البدل', titleVocalized: 'البَدَلُ', fromVerse: 565, toVerse: 572, printedPage: 37 },
  { no: 44, title: 'النداء', titleVocalized: 'النِّدَاءُ', fromVerse: 573, toVerse: 584, printedPage: 37 },
  { no: 45, title: 'فصل في تابع المنادى', titleVocalized: 'فَصْلٌ (فِي تَابِعِ المُنَادَى)', fromVerse: 585, toVerse: 591, printedPage: 38 },
  { no: 46, title: 'المنادى المضاف إلى ياء المتكلم', titleVocalized: 'المُنَادَى المُضَافُ إِلَى يَاءِ المُتَكَلِّمِ', fromVerse: 592, toVerse: 594, printedPage: 39 },
  { no: 47, title: 'أسماء لازمت النداء', titleVocalized: 'أَسْمَاءٌ لَازَمَتِ النِّدَاءَ', fromVerse: 595, toVerse: 597, printedPage: 39 },
  { no: 48, title: 'الاستغاثة', titleVocalized: 'الاسْتِغَاثَةُ', fromVerse: 598, toVerse: 600, printedPage: 39 },
  { no: 49, title: 'الندبة', titleVocalized: 'النُّدْبَةُ', fromVerse: 601, toVerse: 607, printedPage: 39 },
  { no: 50, title: 'الترخيم', titleVocalized: 'التَّرْخِيمُ', fromVerse: 608, toVerse: 619, printedPage: 40 },
  { no: 51, title: 'الاختصاص', titleVocalized: 'الاخْتِصَاصُ', fromVerse: 620, toVerse: 621, printedPage: 41 },
  { no: 52, title: 'التحذير والإغراء', titleVocalized: 'التَّحْذِيرُ وَالإِغْرَاءُ', fromVerse: 622, toVerse: 626, printedPage: 41 },
  { no: 53, title: 'أسماء الأفعال والأصوات', titleVocalized: 'أَسْمَاءُ الأَفْعَالِ وَالأَصْوَاتُ', fromVerse: 627, toVerse: 634, printedPage: 41 },
  { no: 54, title: 'نونا التوكيد', titleVocalized: 'نُونَا التَّوْكِيدِ', fromVerse: 635, toVerse: 648, printedPage: 42 },
  { no: 55, title: 'ما لا ينصرف', titleVocalized: 'مَا لَا يَنْصَرِفُ', fromVerse: 649, toVerse: 675, printedPage: 43 },
  { no: 56, title: 'إعراب الفعل المضارع', titleVocalized: 'إِعْرَابُ الفِعْلِ المُضَارِعِ: [الرَّفْعُ، وَالنَّصْبُ]', fromVerse: 676, toVerse: 694, printedPage: 44 },
  { no: 57, title: 'عوامل الجزم', titleVocalized: 'عَوَامِلُ الجَزْمِ', fromVerse: 695, toVerse: 708, printedPage: 45 },
  { no: 58, title: 'فصل (لو)', titleVocalized: 'فَصْلُ (لَوْ)', fromVerse: 709, toVerse: 711, printedPage: 46 },
  { no: 59, title: 'أما ولولا ولوما', titleVocalized: '(أَمَّا) وَ(لَوْلَا) وَ(لَوْمَا)', fromVerse: 712, toVerse: 716, printedPage: 47 },
  { no: 60, title: 'الإخبار بالذي والألف واللام', titleVocalized: 'الإِخْبَارُ بِـ (الَّذِي) وَالأَلِفِ وَاللَّامِ', fromVerse: 717, toVerse: 725, printedPage: 47 },
  { no: 61, title: 'العدد', titleVocalized: 'العَدَدُ', fromVerse: 726, toVerse: 745, printedPage: 48 },
  { no: 62, title: 'كم وكأين وكذا', titleVocalized: '(كَمْ) وَ(كَأَيِّنْ) وَ(كَذَا)', fromVerse: 746, toVerse: 749, printedPage: 49 },
  { no: 63, title: 'الحكاية', titleVocalized: 'الحِكَايَةُ', fromVerse: 750, toVerse: 757, printedPage: 49 },
  { no: 64, title: 'التأنيث', titleVocalized: 'التَّأْنِيثُ', fromVerse: 758, toVerse: 770, printedPage: 50 },
  { no: 65, title: 'المقصور والممدود', titleVocalized: 'المَقْصُورُ وَالمَمْدُودُ', fromVerse: 771, toVerse: 777, printedPage: 50 },
  { no: 66, title: 'كيفية تثنية المقصور والممدود وجمعهما تصحيحا', titleVocalized: 'كَيْفِيَّةُ تَثْنِيَةِ المَقْصُورِ وَالمَمْدُودِ، وَجَمْعِهِمَا تَصْحِيحًا', fromVerse: 778, toVerse: 790, printedPage: 51 },
  { no: 67, title: 'جمع التكسير', titleVocalized: 'جَمْعُ التَّكْسِيرِ', fromVerse: 791, toVerse: 832, printedPage: 52 },
  { no: 68, title: 'التصغير', titleVocalized: 'التَّصْغِيرُ', fromVerse: 833, toVerse: 854, printedPage: 54 },
  { no: 69, title: 'النسب', titleVocalized: 'النَّسَبُ', fromVerse: 855, toVerse: 880, printedPage: 55 },
  { no: 70, title: 'الوقف', titleVocalized: 'الوَقْفُ', fromVerse: 881, toVerse: 899, printedPage: 57 },
  { no: 71, title: 'الإمالة', titleVocalized: 'الإِمَالَةُ', fromVerse: 900, toVerse: 914, printedPage: 58 },
  { no: 72, title: 'التصريف', titleVocalized: 'التَّصْرِيفُ', fromVerse: 915, toVerse: 937, printedPage: 59 },
  { no: 73, title: 'فصل في زيادة همزة الوصل', titleVocalized: 'فَصْلٌ فِي زِيَادَةِ هَمْزَةِ الوَصْلِ', fromVerse: 938, toVerse: 942, printedPage: 60 },
  { no: 74, title: 'الإبدال', titleVocalized: 'الإِبْدَالُ', fromVerse: 943, toVerse: 963, printedPage: 61 },
  { no: 75, title: 'فصل', titleVocalized: 'فَصْلٌ', fromVerse: 964, toVerse: 965, printedPage: 62 },
  { no: 76, title: 'فصل', titleVocalized: 'فَصْلٌ', fromVerse: 966, toVerse: 975, printedPage: 62 },
  { no: 77, title: 'فصل', titleVocalized: 'فَصْلٌ', fromVerse: 976, toVerse: 985, printedPage: 63 },
  { no: 78, title: 'فصل', titleVocalized: 'فَصْلٌ', fromVerse: 986, toVerse: 987, printedPage: 64 },
  { no: 79, title: 'فصل (في الإعلال بالحذف)', titleVocalized: 'فَصْلٌ (فِي الإِعْلَالِ بِالحَذْفِ)', fromVerse: 988, toVerse: 990, printedPage: 64 },
  { no: 80, title: 'الإدغام', titleVocalized: 'الإِدْغَامُ', fromVerse: 991, toVerse: 998, printedPage: 64 },
  { no: 81, title: 'الخاتمة', titleVocalized: 'الخاتمة', fromVerse: 999, toVerse: 1002, printedPage: 65 },
];

export const MAIN_CHAPTERS: readonly Chapter[] = CHAPTERS.filter(
  (c) => c.no >= 1 && c.no <= 80,
);

const ARABIC_DIACRITICS_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

export function normalizeArabic(text: string): string {
  return text
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[()[\]،:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function getChapterByNo(no: number): Chapter | undefined {
  return CHAPTERS.find((c) => c.no === no);
}

export function getChapterForVerse(verse: number): Chapter | undefined {
  return CHAPTERS.find((c) => verse >= c.fromVerse && verse <= c.toVerse);
}

export function getChaptersForVerseRange(fromVerse: number, toVerse: number): Chapter[] {
  const start = Math.min(fromVerse, toVerse);
  const end = Math.max(fromVerse, toVerse);
  return CHAPTERS.filter((c) => c.toVerse >= start && c.fromVerse <= end);
}

export function getChapterPdfPage(chapter: Pick<Chapter, 'printedPage'>): number {
  return chapter.printedPage + PDF_PAGE_OFFSET;
}

export function getPrintedPageFromPdfPage(pdfPage: number): number | null {
  const printed = pdfPage - PDF_PAGE_OFFSET;
  return printed >= 1 ? printed : null;
}

export function searchChapters(
  query: string,
  list: readonly Chapter[] = MAIN_CHAPTERS,
): Chapter[] {
  const trimmed = query.trim();
  if (!trimmed) return [...list];

  const normalizedQuery = normalizeArabic(trimmed);
  const numericQuery = /^\d+$/.test(trimmed) ? Number(trimmed) : null;

  return list.filter((ch) => {
    if (numericQuery !== null) {
      if (
        String(ch.printedPage).includes(trimmed) ||
        String(ch.no) === trimmed
      ) {
        return true;
      }
    }
    const normTitle = normalizeArabic(ch.title);
    const normVoc = normalizeArabic(ch.titleVocalized);
    return (
      normTitle.includes(normalizedQuery) ||
      normVoc.includes(normalizedQuery) ||
      ch.title.includes(trimmed) ||
      ch.titleVocalized.includes(trimmed)
    );
  });
}
