import { type BoardMediaView, type BoardTagView, splitBoardBody } from '@matchima/shared';
import Link from 'next/link';
import { board as t } from '@/i18n/th-board';
import { readerHref } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { AudioPlayer } from './audio-player';
import { Avatar, When } from './author';
import { DeleteButton } from './delete-button';
import { Gallery } from './gallery';
import * as s from './styles';

/** Name and time over a post. */
export function Byline({ author, at }: { author: string; at: string }) {
  return (
    <div className={s.row}>
      <Avatar name={author} />
      <span className="flex min-w-0 flex-col">
        <b className="break-words text-[14px] md:text-[15px]">{author}</b>
        <When at={at} className={s.meta} />
      </span>
    </div>
  );
}

/** What the member wrote: plain text, with every @ tag as a link into the reading room. */
export function PostText({
  body,
  tags,
  className,
  newTab = false,
}: {
  body: string;
  tags: BoardTagView[];
  className?: string;
  /** In the moderators' queue: opening the text must not lose the note being written. */
  newTab?: boolean;
}) {
  return (
    <div
      className={cn(
        'whitespace-pre-line break-words text-[16px] leading-[1.65] md:text-[18px]',
        className,
      )}
      data-testid="post-text"
    >
      {splitBoardBody(body, tags).map((x, i) =>
        typeof x === 'string' ? (
          x
        ) : (
          <Link
            key={i}
            href={readerHref(x)}
            prefetch={false}
            target={newTab ? '_blank' : undefined}
            className={s.suttaTag}
          >
            @{x.label}
          </Link>
        ),
      )}
    </div>
  );
}

const PlayIcon = () => (
  <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
    <path d="M6 4l11 6-11 6z" />
  </svg>
);

/**
 * A video is a link and nothing else (owner decision 5): the box opens the source in a new tab. Nothing is loaded from
 * the other site before the visitor presses it.
 */
export function VideoBox({ m }: { m: BoardMediaView }) {
  return (
    <div className="flex flex-col gap-[6px]">
      <a
        href={m.url ?? undefined}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        className="relative flex aspect-video w-full max-w-[640px] items-center justify-center rounded-[14px] bg-maroon-deep text-brand-cream no-underline hover:text-brand-cream"
      >
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-cream text-brand-maroon">
          <PlayIcon />
        </span>
        <span className="sr-only">
          {t.thread.playVideo}
          {m.caption && `: ${m.caption}`}{' '}
        </span>
        <span className="absolute inset-x-[14px] bottom-3 truncate text-[12px]">{m.host}</span>
        <span className="sr-only"> {t.thread.newTab}</span>
      </a>
      <span className={s.meta}>
        {m.caption && `${m.caption} · `}
        {t.thread.videoFrom} {m.host}
      </span>
    </div>
  );
}

/** Pictures, sound and video of a post, in the order of the board. `src` = where a file is served from. */
export function PostMedia({
  media,
  src,
  mine = false,
}: {
  media: BoardMediaView[];
  src: (id: string) => string;
  /** The member's own post: every file can be deleted on its own (owner decision 12). */
  mine?: boolean;
}) {
  const images = media.filter((m) => m.kind === 'IMAGE');
  const remove = (m: BoardMediaView, what: string) =>
    mine && (
      <DeleteButton
        key={m.id}
        path={`/board/media/${m.id}`}
        label={t.thread.deleteMedia}
        ask={t.mine.deleteAsk.MEDIA}
        what={what}
      />
    );
  return (
    <>
      {images.length > 0 && (
        <Gallery
          images={images.map((m) => ({ id: m.id, src: src(m.id), caption: m.caption ?? '' }))}
          deletable={mine}
        />
      )}
      {media
        .filter((m) => m.kind === 'AUDIO')
        .map((m) => (
          <div key={m.id} className="flex flex-col gap-[6px]">
            <AudioPlayer src={src(m.id)} name={m.name || t.media.audio} seconds={m.durationSec} />
            {m.transcript && (
              <details className={cn(s.meta, 'group')}>
                <summary className="inline-flex cursor-pointer list-none items-center gap-1 hover:text-ink [&::-webkit-details-marker]:hidden">
                  {t.thread.transcript}{' '}
                  <span aria-hidden="true" className="group-open:rotate-90">
                    ›
                  </span>
                </summary>
                <p className="whitespace-pre-line break-words pt-2 text-ink">{m.transcript}</p>
              </details>
            )}
            {remove(m, m.name || t.media.audio)}
          </div>
        ))}
      {media
        .filter((m) => m.kind === 'VIDEO_LINK')
        .map((m) => (
          <div key={m.id} className="flex flex-col">
            <VideoBox m={m} />
            {remove(m, t.media.video)}
          </div>
        ))}
    </>
  );
}
