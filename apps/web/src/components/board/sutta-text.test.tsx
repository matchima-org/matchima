import { type BoardTagInput, tagsInBody } from '@matchima/shared';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SuttaText } from './sutta-text';

const item = (n: number, over: Partial<BoardTagInput> = {}): BoardTagInput => ({
  label: `[ชื่อพระสูตร] ๙/${n}`,
  path: 'sutta/s1/s1-1',
  edition: 'main',
  n,
  title: '[ชื่อพระสูตร]',
  ref: `๙/${n}`,
  pitaka: 'พระสุตตันตปิฎก',
  editionName: '[ฉบับหลัก]',
  ...over,
});

let kept: BoardTagInput[] = [];
function Field({ start = '', tags: first = [] }: { start?: string; tags?: BoardTagInput[] }) {
  const [text, setText] = useState(start);
  const [tags, setTags] = useState(first);
  kept = tagsInBody(text, tags);
  return (
    <SuttaText
      id="body"
      label="ข้อความ"
      text={text}
      tags={tags}
      onChange={(t, all) => {
        setText(t);
        setTags(all);
      }}
    />
  );
}
const field = () => screen.getByLabelText<HTMLTextAreaElement>('ข้อความ');
const type = (value: string) => {
  fireEvent.focus(field());
  fireEvent.change(field(), { target: { value, selectionStart: value.length } });
};

describe('ช่องพิมพ์ที่แท็กพระสูตรด้วย @', () => {
  const asked: string[] = [];
  let answer: () => Response;
  beforeEach(() => {
    asked.length = 0;
    answer = () => Response.json({ items: [item(1), item(2)] });
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        asked.push(decodeURIComponent(url));
        return Promise.resolve(answer());
      }),
    );
    Element.prototype.scrollIntoView = () => undefined;
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('looks up what stands after the @ and puts the chosen text in with the keyboard', async () => {
    render(<Field />);
    type('[ข้อความ] @[ชื่อ');
    await screen.findByRole('option', { name: /๙\/2/ });
    expect(asked).toEqual(['/bff/board/suttas?q=[ชื่อ']);
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(field().value).toBe('[ข้อความ] @[ชื่อพระสูตร] ๙/2 ');
    expect(kept.map((x) => x.n)).toEqual([2]);
    expect(screen.getByTestId('tag-mark').textContent).toBe('@[ชื่อพระสูตร] ๙/2');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('a tag lasts only as long as its words stand in the text', async () => {
    render(<Field />);
    type('@[ชื่อ');
    fireEvent.click(await screen.findByRole('option', { name: /๙\/1/ }));
    expect(kept.map((x) => x.n)).toEqual([1]);
    type('@[ชื่อพระ');
    expect(kept).toEqual([]);
  });

  it('names the edition when the same reference is already there in another one', async () => {
    const other = item(1, { edition: 'other', editionName: '[ฉบับอื่น]' });
    render(<Field start="@[ชื่อพระสูตร] ๙/1 " tags={[item(1)]} />);
    answer = () => Response.json({ items: [other] });
    type('@[ชื่อพระสูตร] ๙/1 @[ชื่อ');
    fireEvent.click(await screen.findByRole('option'));
    expect(field().value).toBe('@[ชื่อพระสูตร] ๙/1 @[ชื่อพระสูตร] ๙/1 ([ฉบับอื่น]) ');
    expect(kept.map((x) => x.edition)).toEqual(['main', 'other']);
  });

  it('Escape closes the list and Enter writes a new line again', async () => {
    render(<Field />);
    type('@[ชื่อ');
    await screen.findAllByRole('option');
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(true); // not swallowed
  });

  it('says so when the corpus does not answer', async () => {
    answer = () => new Response('', { status: 503 });
    render(<Field />);
    type('@[ชื่อ');
    await waitFor(() =>
      expect(screen.getByTestId('sutta-popup').textContent).toContain('ค้นหอไตรไม่ได้'),
    );
    expect(screen.queryAllByRole('option')).toEqual([]);
  });
});
