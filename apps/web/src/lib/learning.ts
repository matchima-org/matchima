/**
 * Course structure for ปริยัติ and ปฏิบัติ (work order step 5). Only names that the boards use as structure are
 * real (tracks, levels, the two ways). Every subject, lesson, method, schedule row and text is a bracketed blank
 * until the course author sends content: the boards' sample lessons and schedules are layout only.
 * Admin "หลักสูตรและบทเรียน" (step 7) lists this registry.
 */
export interface Lesson {
  id: string;
  title: string;
}
export interface Level {
  id: string;
  name: string;
  subjects: { id: string; name: string; lessons: Lesson[] }[];
}
export interface Track {
  id: string;
  name: string;
  forWhom: string;
  levels: Level[];
}

const thai = (n: number) => String(n).replace(/\d/g, (d) => '๐๑๒๓๔๕๖๗๘๙'[Number(d)]!);
const blankLessons = (n: number): Lesson[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${i + 1}`, title: `[ชื่อบทที่ ${thai(i + 1)}]` }));
const blankSubjects = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `s${i + 1}`,
    name: `[ชื่อวิชา ${thai(i + 1)}]`,
    lessons: blankLessons(3),
  }));
const levels = (names: [string, string][]): Level[] =>
  names.map(([id, name]) => ({ id, name, subjects: blankSubjects(4) }));

export const TRACKS: Track[] = [
  {
    id: 'naktham',
    name: 'นักธรรม',
    forWhom: '[กลุ่มผู้เรียน]',
    levels: levels([
      ['tri', 'นักธรรมตรี'],
      ['tho', 'นักธรรมโท'],
      ['ek', 'นักธรรมเอก'],
    ]),
  },
  {
    id: 'thammasueksa',
    name: 'ธรรมศึกษา',
    forWhom: '[กลุ่มผู้เรียน]',
    levels: levels([
      ['tri', 'ธรรมศึกษาตรี'],
      ['tho', 'ธรรมศึกษาโท'],
      ['ek', 'ธรรมศึกษาเอก'],
    ]),
  },
  {
    id: 'parian',
    name: 'เปรียญธรรม',
    forWhom: '[กลุ่มผู้เรียน]',
    levels: levels([['pt1-2', 'ป.ธ.๑–๒']]),
  },
  {
    id: 'pali',
    name: 'บาลี',
    forWhom: '[กลุ่มผู้เรียน]',
    levels: levels([['basic', 'บาลีพื้นฐาน']]),
  },
  {
    id: 'abhidhamma',
    name: 'อภิธรรม',
    forWhom: '[กลุ่มผู้เรียน]',
    levels: levels([['chula', 'อภิธรรม ชั้นจูฬ']]),
  },
];

export const findTrack = (id: string) => TRACKS.find((t) => t.id === id);
export function findLevel(track: string, level: string) {
  const t = findTrack(track);
  const l = t?.levels.find((x) => x.id === level);
  return t && l ? { track: t, level: l } : null;
}
export function findLesson(track: string, level: string, lesson: string) {
  const f = findLevel(track, level);
  if (!f) return null;
  for (const s of f.level.subjects) {
    const l = s.lessons.find((x) => `${s.id}-${x.id}` === lesson);
    if (l) return { ...f, subject: s, lesson: l };
  }
  return null;
}

/** Lesson stages as the PariyattiLesson board labels them (structure, not content). */
export const LESSON_STAGES = ['ฟัง · อ่าน', 'คิด · ทำ', 'อธิบาย · โต้แย้ง', 'นำไปใช้'] as const;

export interface Way {
  id: 'samatha' | 'vipassana';
  name: string;
  methods: { id: string; name: string }[];
}
export const WAYS: Way[] = [
  {
    id: 'samatha',
    name: 'สมถกรรมฐาน',
    methods: [1, 2, 3].map((i) => ({ id: `m${i}`, name: `[ชื่อวิธีที่ ${thai(i)}]` })),
  },
  {
    id: 'vipassana',
    name: 'วิปัสสนากรรมฐาน',
    methods: [1, 2, 3].map((i) => ({ id: `m${i}`, name: `[ชื่อวิธีที่ ${thai(i)}]` })),
  },
];
export const findWay = (way: string, method: string) => {
  const w = WAYS.find((x) => x.id === way);
  const m = w?.methods.find((x) => x.id === method);
  return w && m ? { way: w, method: m } : null;
};

export interface Course {
  id: string;
  title: string;
  days: number;
}
/** One course template; schedule rows are blanks. */
export const COURSES: Course[] = [{ id: 'sample', title: '[ชื่อคอร์ส]', days: 7 }];
export const findCourse = (id: string) => COURSES.find((c) => c.id === id);
export { thai as thaiNumber };
