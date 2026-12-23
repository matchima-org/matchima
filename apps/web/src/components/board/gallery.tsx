'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';
import { IconBack, IconChevronRight, IconClose } from '../ui/icons';
import { DeleteButton } from './delete-button';
import * as s from './styles';

export interface GalleryImage {
  id: string;
  src: string;
  caption: string;
}

/** Pictures of a post (MC-Board-Thread): one large and the rest beside it; pressing one opens it full screen. */
export function Gallery({
  images,
  deletable = false,
}: {
  images: GalleryImage[];
  deletable?: boolean;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const n = images.length;
  const now = open === null ? null : images[open];
  const step = (d: number) => setOpen((i) => (i === null ? null : (i + d + n) % n));
  const captions = images.map((m) => m.caption).filter(Boolean);
  const nav =
    'flex h-12 w-12 flex-none items-center justify-center rounded-full bg-surface/15 text-surface hover:bg-surface/25';
  return (
    <div className="flex flex-col gap-[6px]">
      <ul
        className={cn(
          'grid gap-2',
          n > 1 && 'grid-cols-2',
          n > 2 && 'md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]',
        )}
      >
        {images.map((m, i) => (
          <li
            key={m.id}
            className={cn(
              'min-w-0',
              n > 2 && i === 0 && 'max-md:col-span-2',
              n === 1 && 'max-w-[640px]',
            )}
          >
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={t.thread.openImage(thaiNum(i + 1), m.caption)}
              className={cn(
                'block w-full overflow-hidden rounded-[14px] border border-line bg-surface-subtle',
                n === 1 ? 'h-[220px] md:h-[320px]' : 'h-[120px] md:h-[220px]',
              )}
            >
              {/* A plain img: the file is given out only to those who may see the post, so no optimizer may keep it. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.src}
                alt={m.caption}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </button>
          </li>
        ))}
      </ul>
      <span className={s.meta}>{[...captions, t.thread.enlarge].join(' · ')}</span>
      {deletable && (
        <div className="flex flex-wrap gap-x-4">
          {images.map((m, i) => (
            <DeleteButton
              key={m.id}
              path={`/board/media/${m.id}`}
              label={
                n > 1 ? `${t.form.remove}${t.thread.image(thaiNum(i + 1))}` : t.thread.deleteMedia
              }
              ask={t.mine.deleteAsk.MEDIA}
              what={m.caption || undefined}
            />
          ))}
        </div>
      )}
      <Dialog.Root open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-maroon-deep/95" />
          <Dialog.Content
            aria-describedby={undefined}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') step(1);
              if (e.key === 'ArrowLeft') step(-1);
            }}
            className="fixed inset-0 z-50 flex flex-col gap-3 p-4 text-surface focus:outline-none"
          >
            <div className="flex items-center justify-between gap-3">
              <Dialog.Title className="font-sans text-[15px] font-bold">
                {t.thread.imageOf(thaiNum((open ?? 0) + 1), thaiNum(n))}
              </Dialog.Title>
              <Dialog.Close className={nav} aria-label={t.thread.close}>
                <IconClose />
              </Dialog.Close>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center gap-3">
              {n > 1 && (
                <button
                  type="button"
                  className={nav}
                  aria-label={t.thread.prev}
                  onClick={() => step(-1)}
                >
                  <IconBack />
                </button>
              )}
              {now && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={now.src}
                  alt={now.caption}
                  className="max-h-full min-h-0 min-w-0 flex-1 object-contain"
                />
              )}
              {n > 1 && (
                <button
                  type="button"
                  className={nav}
                  aria-label={t.thread.next}
                  onClick={() => step(1)}
                >
                  <IconChevronRight />
                </button>
              )}
            </div>
            <p className="min-h-6 break-words text-center text-[15px]">{now?.caption}</p>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
