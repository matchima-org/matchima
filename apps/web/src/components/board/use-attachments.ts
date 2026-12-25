'use client';
import type { BoardConfigView, BoardMediaInput, BoardMediaView } from '@matchima/shared';
import { checkVideoLink } from '@matchima/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { boardFileHref } from '@/lib/board/text';
import { type Upload, uploadBoardFile } from '@/lib/board/upload';
import { bff, BffError } from '@/lib/bff-client';
import { thaiNum } from '@/lib/thai-num';

const MB = 1024 * 1024;
export const IMAGE_TYPES = 'image/jpeg,image/png,image/webp';
export const AUDIO_TYPES = 'audio/*,.m4a,.mp3,.ogg,.wav,.webm';

export interface AttachedFile {
  key: string;
  kind: 'IMAGE' | 'AUDIO';
  name: string;
  /** Where the browser shows it from: the file itself, or our own address for one saved earlier. */
  src: string;
  caption: string;
  transcript: string;
  state: 'queued' | 'uploading' | 'done' | 'failed';
  pct: number;
  /** Set once the api has it. */
  id: string | null;
  seconds: number | null;
  error: string | null;
}
export interface AttachedVideo {
  url: string;
  caption: string;
}

let count = 0;

const fromView = (m: BoardMediaView): AttachedFile => ({
  key: m.id,
  kind: m.kind as AttachedFile['kind'],
  name: m.name ?? '',
  src: boardFileHref(m.id),
  caption: m.caption ?? '',
  transcript: m.transcript ?? '',
  state: 'done',
  pct: 100,
  id: m.id,
  seconds: m.durationSec,
  error: null,
});

/**
 * Files and link of one post while it is being written. Files go up one after another: two requests that both have to
 * renew the session would sign the member out (a refresh token works once).
 */
export function useAttachments(config: BoardConfigView, initial: BoardMediaView[] = []) {
  const [files, setFiles] = useState<AttachedFile[]>(() =>
    initial.filter((m) => m.kind !== 'VIDEO_LINK').map(fromView),
  );
  const link = initial.find((m) => m.kind === 'VIDEO_LINK');
  const [video, setVideo] = useState<AttachedVideo | null>(
    link ? { url: link.url ?? '', caption: link.caption ?? '' } : null,
  );
  const [error, setError] = useState('');
  const queue = useRef<Promise<void>>(Promise.resolve());
  const sources = useRef(new Map<string, { file: File; recordedSec?: number }>());
  const running = useRef(new Map<string, Upload>());
  const gone = useRef(new Set<string>());
  /** The form is gone: what was still waiting its turn is not sent after all. */
  const left = useRef(false);

  const patch = useCallback((key: string, p: Partial<AttachedFile>) => {
    setFiles((all) => all.map((f) => (f.key === key ? { ...f, ...p } : f)));
  }, []);

  const send = useCallback(
    (key: string, kind: AttachedFile['kind']) => {
      patch(key, { state: 'queued', error: null, pct: 0 });
      queue.current = queue.current.then(async () => {
        const src = sources.current.get(key);
        if (!src || gone.current.has(key) || left.current) return;
        patch(key, { state: 'uploading' });
        const up = uploadBoardFile(kind, src.file, {
          recordedSec: src.recordedSec,
          onProgress: (pct) => patch(key, { pct }),
        });
        running.current.set(key, up);
        try {
          const m = await up.done;
          // taken out of the form while the last bytes were on their way
          if (gone.current.has(key)) await bff(`/board/media/${m.id}`, { method: 'DELETE' });
          else patch(key, { state: 'done', pct: 100, id: m.id, seconds: m.durationSec });
        } catch (e) {
          patch(key, {
            state: 'failed',
            error: e instanceof BffError && e.status !== 401 ? e.message : t.form.errors.upload,
          });
        } finally {
          running.current.delete(key);
        }
      });
    },
    [patch],
  );

  const add = (kind: AttachedFile['kind'], picked: File[], recordedSec?: number) => {
    const limit = kind === 'IMAGE' ? config.image : config.audio;
    if (!limit) return;
    setError('');
    let room =
      kind === 'IMAGE'
        ? config.image!.maxCount - files.filter((f) => f.kind === 'IMAGE').length
        : files.some((f) => f.kind === 'AUDIO')
          ? 0
          : 1;
    const accepted: AttachedFile[] = [];
    for (const file of picked) {
      if (kind === 'IMAGE' && !IMAGE_TYPES.split(',').includes(file.type)) {
        setError(t.form.errors.imageType);
        continue;
      }
      if (file.size > limit.maxMb * MB) {
        setError(t.form.errors.size(thaiNum(limit.maxMb)));
        continue;
      }
      if (room <= 0) {
        setError(
          kind === 'IMAGE'
            ? t.form.errors.images(thaiNum(config.image!.maxCount))
            : t.form.errors.oneAudio,
        );
        break;
      }
      room -= 1;
      const key = `new-${(count += 1)}`;
      sources.current.set(key, { file, recordedSec });
      accepted.push({
        key,
        kind,
        name: kind === 'AUDIO' ? file.name.replace(/\.[^.]*$/, '') : file.name,
        src: URL.createObjectURL(file),
        caption: '',
        transcript: '',
        state: 'queued',
        pct: 0,
        id: null,
        seconds: recordedSec ?? null,
        error: null,
      });
    }
    if (!accepted.length) return;
    setFiles((all) => [...all, ...accepted]);
    for (const f of accepted) send(f.key, kind);
  };

  const remove = (key: string) => {
    const f = files.find((x) => x.key === key);
    if (!f) return;
    gone.current.add(key);
    running.current.get(key)?.cancel();
    if (f.src.startsWith('blob:')) URL.revokeObjectURL(f.src);
    // A file uploaded just now belongs to no post yet. One that was saved with the post goes when the post is saved.
    if (f.id && sources.current.has(key))
      void bff(`/board/media/${f.id}`, { method: 'DELETE' }).catch(() => undefined);
    sources.current.delete(key);
    setFiles((all) => all.filter((x) => x.key !== key));
    setError('');
  };

  /** After the post is sent: its files belong to it now, so nothing is deleted. */
  const clear = () => {
    for (const f of files) if (f.src.startsWith('blob:')) URL.revokeObjectURL(f.src);
    sources.current.clear();
    setFiles([]);
    setVideo(null);
    setError('');
  };

  // Leaving the page: stop what is still on its way and give back the memory of the previews.
  const latest = useRef(files);
  latest.current = files;
  useEffect(() => {
    const up = running.current;
    left.current = false;
    return () => {
      left.current = true;
      for (const u of up.values()) u.cancel();
      for (const f of latest.current) if (f.src.startsWith('blob:')) URL.revokeObjectURL(f.src);
    };
  }, []);

  const videoOk = video ? !!checkVideoLink(video.url, config.videoHosts) : false;
  const media: BoardMediaInput[] = [
    ...files.flatMap((f): BoardMediaInput[] =>
      !f.id
        ? []
        : f.kind === 'IMAGE'
          ? [{ kind: 'IMAGE', id: f.id, caption: f.caption }]
          : [{ kind: 'AUDIO', id: f.id, name: f.name, transcript: f.transcript }],
    ),
    ...(video?.url.trim()
      ? [{ kind: 'VIDEO_LINK' as const, url: video.url, caption: video.caption }]
      : []),
  ];

  return {
    config,
    files,
    video,
    setVideo,
    videoOk,
    error,
    setError,
    add,
    remove,
    clear,
    retry: (f: AttachedFile) => send(f.key, f.kind),
    patch,
    media,
    /** Something is attached, sent or not: the two boxes about media are asked. */
    any: files.length > 0 || !!video?.url.trim(),
    /** Why the post cannot go yet, or null. */
    blocked: files.some((f) => f.state === 'queued' || f.state === 'uploading')
      ? t.form.errors.wait
      : files.some((f) => f.state === 'failed')
        ? t.form.errors.failed
        : video?.url.trim() && !videoOk
          ? t.form.errors.video(config.videoHosts.join(', '))
          : null,
  };
}
export type Attachments = ReturnType<typeof useAttachments>;
