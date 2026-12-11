import { describe, expect, it } from 'vitest';
import { COURSES, findLesson, findLevel, findWay, TRACKS, WAYS } from './learning';

describe('learning registry (content stays blank until the course author sends it)', () => {
  it('every subject, lesson, method and course title is a bracketed blank', () => {
    const names = [
      ...TRACKS.flatMap((t) =>
        t.levels.flatMap((l) =>
          l.subjects.flatMap((s) => [s.name, ...s.lessons.map((x) => x.title)]),
        ),
      ),
      ...WAYS.flatMap((w) => w.methods.map((m) => m.name)),
      ...COURSES.map((c) => c.title),
    ];
    expect(names.length).toBeGreaterThan(20);
    for (const n of names) expect(n).toMatch(/^\[.+\]$/);
  });

  it('resolves the footer routes and rejects unknown ones', () => {
    expect(findLevel('naktham', 'tri')?.level.name).toBe('นักธรรมตรี');
    expect(findLesson('naktham', 'tri', 's1-1')?.lesson.id).toBe('1');
    expect(findLesson('naktham', 'tri', 's9-1')).toBeNull();
    expect(findWay('samatha', 'm1')?.way.name).toBe('สมถกรรมฐาน');
    expect(findWay('other', 'm1')).toBeNull();
  });
});
