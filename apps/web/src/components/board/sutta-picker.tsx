'use client';
import type { BoardTagInput } from '@matchima/shared';
import { board as t } from '@/i18n/th-board';
import { type PickerKind, usePicker } from './picker';

const SUTTAS: PickerKind<BoardTagInput> = {
  load: async (term, signal) => {
    const r = await fetch(`/bff/board/suttas?q=${encodeURIComponent(term)}`, { signal });
    if (!r.ok) throw new Error(String(r.status));
    return ((await r.json()) as { items: BoardTagInput[] }).items;
  },
  key: (x) => `${x.edition}/${x.path}/${x.n}`,
  lines: (x) => [x.title, `${x.pitaka} · ${x.ref} · ${x.editionName}`],
  inText: true,
  testid: 'sutta-popup',
  words: { ...t.pick, foot: () => t.pick.foot },
};

/** Popup of an @ tag (MC-Board-Thread), of "กรองตามพระสูตร", and of the tags of a live room. */
export const useSuttaPicker = (q: string | null, onPick: (item: BoardTagInput) => void) =>
  usePicker(SUTTAS, q, onPick);
