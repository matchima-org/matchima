'use client';
import { BOARD_TEXT_LIMITS } from '@matchima/shared';
import { useId, useRef, useState } from 'react';
import { board as t } from '@/i18n/th-board';
import { clock } from '@/lib/board/text';
import { cn } from '@/lib/cn';
import { thaiNum } from '@/lib/thai-num';
import { AudioPlayer } from './audio-player';
import * as s from './styles';
import { type AttachedFile, type Attachments, AUDIO_TYPES, IMAGE_TYPES } from './use-attachments';
import { useRecorder } from './use-recorder';

const thumb =
  'flex h-[50px] w-[50px] flex-none items-center justify-center overflow-hidden rounded-[8px] border border-line bg-surface-subtle text-[11px] text-ink-muted';
const small = 'min-h-[38px] px-3 py-1 text-[14px] md:text-[14px]';

/** Hidden file field behind a button of our own. */
function FileButton({
  kind,
  a,
  className,
  children,
}: {
  kind: AttachedFile['kind'];
  a: Attachments;
  className?: string;
  children: React.ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={className} onClick={() => input.current?.click()}>
        {children}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        data-testid={`file-${kind.toLowerCase()}`}
        accept={kind === 'IMAGE' ? IMAGE_TYPES : AUDIO_TYPES}
        multiple={kind === 'IMAGE' && (a.config.image?.maxCount ?? 0) > 1}
        onChange={(e) => {
          a.add(kind, [...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
    </>
  );
}

const useSound = (a: Attachments) =>
  useRecorder(a.config.audio, (file, seconds) => a.add('AUDIO', [file], seconds));
type Sound = ReturnType<typeof useSound>;

function RecordingRow({ rec }: { rec: Sound }) {
  if (!rec.recording) return null;
  return (
    <div className={s.file} data-testid="recording">
      <span className={thumb}>{t.media.audio}</span>
      <span role="timer" className="min-w-0 flex-1 tabular-nums">
        {t.form.recording} {clock(rec.seconds)}
      </span>
      <button type="button" className={s.btnSm} onClick={() => rec.stop(true)}>
        {t.form.stop}
      </button>
      <button type="button" className={s.quiet} onClick={() => rec.stop(false)}>
        {t.form.cancel}
      </button>
    </div>
  );
}

function FileRow({ a, f }: { a: Attachments; f: AttachedFile }) {
  // the file name of a picture is not kept, so one saved earlier goes by its place: รูป ๑, รูป ๒
  const place = a.files.filter((x) => x.kind === 'IMAGE').findIndex((x) => x.key === f.key) + 1;
  const what = f.kind === 'IMAGE' ? t.media.images(thaiNum(place)) : t.media.audio;
  const name = f.name || what;
  const busy = f.state === 'queued' || f.state === 'uploading';
  return (
    <div className={s.file} data-testid="attached" data-state={f.state}>
      <span className={thumb}>
        {f.kind === 'IMAGE' ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={f.src} alt="" className="h-full w-full object-cover" />
        ) : (
          what
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-[6px]">
        <span className="break-words">
          {f.state === 'uploading'
            ? t.form.uploading(name, String(f.pct))
            : f.state === 'queued'
              ? t.form.queued(name)
              : name}
        </span>
        {busy && (
          <span
            role="progressbar"
            aria-label={name}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={f.pct}
            className="block h-[6px] overflow-hidden rounded-full bg-surface-subtle"
          >
            <span className="block h-full bg-kasaya" style={{ width: `${f.pct}%` }} />
          </span>
        )}
        {f.state === 'failed' && (
          <span role="alert" className="text-alert">
            {f.error}{' '}
            <button type="button" className="font-bold underline" onClick={() => a.retry(f)}>
              {t.form.retry}
            </button>
          </span>
        )}
        {f.kind === 'IMAGE' && (
          <input
            type="text"
            aria-label={`${t.form.imageCaption}: ${name}`}
            placeholder={`[${t.form.imageCaption}]`}
            maxLength={BOARD_TEXT_LIMITS.caption}
            value={f.caption}
            onChange={(e) => a.patch(f.key, { caption: e.target.value })}
            className={cn(s.input, small)}
          />
        )}
        {f.kind === 'AUDIO' && f.state === 'done' && (
          <>
            <AudioPlayer src={f.src} name={name} seconds={f.seconds} />
            <textarea
              aria-label={t.form.transcript}
              placeholder={`[${t.form.transcript}]`}
              rows={2}
              maxLength={BOARD_TEXT_LIMITS.transcript}
              value={f.transcript}
              onChange={(e) => a.patch(f.key, { transcript: e.target.value })}
              className={cn(s.input, small, 'py-2')}
            />
          </>
        )}
      </div>
      <button
        type="button"
        aria-label={busy ? t.form.cancelOf(name) : t.form.removeOf(name)}
        onClick={() => a.remove(f.key)}
        className={s.quiet}
      >
        {busy ? t.form.cancel : t.form.remove}
      </button>
    </div>
  );
}

function VideoRow({ a }: { a: Attachments }) {
  const id = useId();
  const v = a.video;
  if (!v) return null;
  const typed = v.url.trim() !== '';
  return (
    <div className={s.file} data-testid="attached-video">
      <span className={thumb}>{t.media.video}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-[6px]">
        <input
          type="url"
          inputMode="url"
          autoFocus={!typed}
          aria-label={t.form.videoUrl}
          aria-invalid={(typed && !a.videoOk) || undefined}
          aria-describedby={id}
          placeholder={`[${t.form.videoUrl}]`}
          maxLength={500}
          value={v.url}
          onChange={(e) => a.setVideo({ ...v, url: e.target.value })}
          className={cn(s.input, small)}
        />
        <span id={id} className={cn(typed && !a.videoOk ? 'text-alert' : 'text-ink-muted')}>
          {a.videoOk
            ? t.form.videoOk
            : typed
              ? t.form.errors.video(a.config.videoHosts.join(', '))
              : t.form.videoHosts(a.config.videoHosts.join(', '))}
        </span>
        {a.videoOk && (
          <input
            type="text"
            aria-label={t.form.videoCaption}
            placeholder={`[${t.form.videoCaption}]`}
            maxLength={BOARD_TEXT_LIMITS.caption}
            value={v.caption}
            onChange={(e) => a.setVideo({ ...v, caption: e.target.value })}
            className={cn(s.input, small)}
          />
        )}
      </div>
      <button
        type="button"
        aria-label={t.form.removeOf(t.form.videoUrl)}
        onClick={() => a.setVideo(null)}
        className={s.quiet}
      >
        {t.form.remove}
      </button>
    </div>
  );
}

function AttachedRows({ a, rec }: { a: Attachments; rec: Sound }) {
  const error = a.error || rec.error;
  return (
    <>
      {error && (
        <span role="alert" className="text-[14px] text-alert">
          {error}
        </span>
      )}
      {a.files.map((f) => (
        <FileRow key={f.key} a={a} f={f} />
      ))}
      <RecordingRow rec={rec} />
      <VideoRow a={a} />
    </>
  );
}

/** What may be attached at all: a part without storage, limit or video domain is not shown (owner decision 6). */
const parts = (a: Attachments) => ({
  image: !!a.config.image,
  audio: !!a.config.audio,
  video: a.config.videoHosts.length > 0,
});

/** "แนบสื่อ" of the thread form: one zone per kind, then a row for everything attached (MC-Board-New). */
export function AttachZones({ a }: { a: Attachments }) {
  const rec = useSound(a);
  const [over, setOver] = useState(false);
  const has = parts(a);
  const shown = Object.values(has).filter(Boolean).length;
  if (!shown) return null;
  const zone =
    'flex min-w-0 flex-col items-start gap-[6px] rounded-[14px] border-[1.5px] border-dashed border-line p-4 text-left text-[13px] text-ink-muted';
  const title = 'text-[14px] text-ink md:text-[15px]';
  const link =
    "relative underline after:absolute after:-inset-y-3 after:inset-x-0 after:content-[''] hover:text-ink";
  return (
    <div role="group" aria-labelledby="attach" className={s.field}>
      <span id="attach" className={s.fieldLabel}>
        {t.form.attach}
      </span>
      <div
        className={cn('grid gap-3', shown > 1 && 'md:grid-cols-2', shown > 2 && 'md:grid-cols-3')}
      >
        {has.image && (
          <div
            data-testid="drop-image"
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              a.add('IMAGE', [...e.dataTransfer.files]);
            }}
            className={cn(zone, 'relative', over && 'border-kasaya-deep bg-ground')}
          >
            <b className={title}>{t.form.image}</b>
            <FileButton
              kind="IMAGE"
              a={a}
              className="text-left after:absolute after:inset-0 after:rounded-[14px] after:content-['']"
            >
              {t.form.imageHelp(thaiNum(a.config.image!.maxCount), thaiNum(a.config.image!.maxMb))}
            </FileButton>
          </div>
        )}
        {has.audio && (
          <div className={zone} data-testid="zone-audio">
            <b className={title}>{t.form.audio}</b>
            <span>
              <button type="button" className={link} onClick={() => void rec.start()}>
                {t.form.record}
              </button>{' '}
              {t.form.or}
              <FileButton kind="AUDIO" a={a} className={link}>
                {t.form.upload}
              </FileButton>{' '}
              · {t.form.audioMax(thaiNum(a.config.audio!.maxMinutes))}
            </span>
          </div>
        )}
        {has.video && (
          <button
            type="button"
            data-testid="zone-video"
            onClick={() => a.video ?? a.setVideo({ url: '', caption: '' })}
            className={zone}
          >
            <b className={title}>{t.form.video}</b>
            <span>
              {t.form.videoPaste} · {t.form.videoHelp}
            </span>
          </button>
        )}
      </div>
      <AttachedRows a={a} rec={rec} />
    </div>
  );
}

/** The same in the reply box: small chips (MC-Board-Thread). */
export function AttachChips({ a, onTag }: { a: Attachments; onTag: () => void }) {
  const rec = useSound(a);
  const [sound, setSound] = useState(false);
  const has = parts(a);
  const chip = cn(s.chipLink, "relative after:absolute after:-inset-2 after:content-['']");
  return (
    <>
      <div className={s.row}>
        {has.image && (
          <FileButton kind="IMAGE" a={a} className={chip}>
            {t.reply.image}
          </FileButton>
        )}
        {has.audio && (
          <button
            type="button"
            aria-expanded={sound}
            onClick={() => setSound((x) => !x)}
            className={chip}
          >
            {t.reply.audio}
          </button>
        )}
        {has.video && (
          <button
            type="button"
            onClick={() => a.video ?? a.setVideo({ url: '', caption: '' })}
            className={chip}
          >
            {t.reply.video}
          </button>
        )}
        <button type="button" onClick={onTag} className={chip}>
          {t.reply.tag}
        </button>
      </div>
      {sound && has.audio && !rec.recording && !a.files.some((f) => f.kind === 'AUDIO') && (
        <div className={cn(s.row, s.meta)}>
          <button type="button" className={s.btnGhostSm} onClick={() => void rec.start()}>
            {t.form.record}
          </button>
          <FileButton kind="AUDIO" a={a} className={s.btnGhostSm}>
            {t.form.upload}
          </FileButton>
          <span>{t.form.audioMax(thaiNum(a.config.audio!.maxMinutes))}</span>
        </div>
      )}
      <AttachedRows a={a} rec={rec} />
    </>
  );
}
