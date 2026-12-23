'use client';
import type { DocumentPurpose } from '@matchima/shared';
import { useId, useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { IconCameraBoard, IconUploadBoard } from './icons';

const MAX = 10 * 1024 * 1024;
type Uploaded = { id: string; name: string };

/**
 * Upload-on-pick. The server decides bucket/sensitivity from the purpose (C6); the browser only learns the id.
 * Private documents (identity, medical, passbook) never come back as a URL.
 */
export function FilePick({
  purpose,
  title,
  hint,
  accept = 'image/jpeg,image/png,image/webp',
  multiple,
  onChange,
  required,
  row,
  camera,
}: {
  purpose: DocumentPurpose;
  title: string;
  hint?: string;
  accept?: string;
  multiple?: boolean;
  onChange: (ids: string[]) => void;
  required?: boolean;
  /** UI-T4-Proof: a card row with a camera badge and "เพิ่ม" on the right instead of the dashed drop box. */
  row?: boolean;
  /** Camera icon instead of the upload arrow (UI-Mobile-MonkRequest photo). */
  camera?: boolean;
}) {
  const id = useId();
  const [files, setFiles] = useState<Uploaded[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    setError(null);
    const next = multiple ? [...files] : [];
    try {
      for (const f of Array.from(list)) {
        if (f.size > MAX) throw new BffError(413, 'TOO_LARGE', th.liff.fileTooBig);
        const form = new FormData();
        form.set('purpose', purpose);
        form.set('file', f);
        const doc = await bff<{ id: string }>('/documents', { form });
        next.push({ id: doc.id, name: f.name });
      }
    } catch (e) {
      setError(e instanceof BffError ? e.message : th.errors.generic);
    } finally {
      setFiles(next);
      onChange(next.map((x) => x.id));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className={cn(
          'flex cursor-pointer items-center bg-surface text-[15px] focus-within:outline focus-within:outline-[3px] focus-within:outline-ink',
          row
            ? 'gap-3 rounded-[14px] border p-[14px]'
            : camera
              ? 'min-h-[76px] justify-center gap-2 rounded-[14px] border-2 border-dashed px-[10px] text-center'
              : 'min-h-[96px] flex-col justify-center gap-[2px] rounded-[14px] border-2 border-dashed p-[10px] text-center',
          files.length ? 'border-bodhi' : row ? 'border-line' : 'border-border',
        )}
      >
        {row && (
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-subtle text-kasaya-deep">
            <IconCameraBoard size={22} />
          </span>
        )}
        {camera && <IconCameraBoard size={22} className="shrink-0 text-kasaya-deep" />}
        <span className={cn('flex min-w-0 max-w-full flex-col', row ? 'flex-1' : 'items-center')}>
          <b
            className={cn(
              !row && !camera && 'flex items-center gap-2 font-semibold',
              row && 'text-[16px]',
              camera && 'font-normal',
            )}
          >
            {!row && !camera && <IconUploadBoard size={20} className="shrink-0 text-kasaya-deep" />}
            {title}
          </b>
          {(busy || files.length > 0 || hint) && (
            <span
              className={cn(
                'text-[13px] font-normal text-ink-muted',
                (!row || files.length > 0) && 'truncate',
              )}
            >
              {busy
                ? 'กำลังอัปโหลด…'
                : files.length
                  ? `✓ ${files.map((f) => f.name).join(', ')}`
                  : hint}
            </span>
          )}
        </span>
        {row && (
          <span aria-hidden="true" className="flex-none font-semibold text-kasaya-deep">
            {th.liff.proof.add}
          </span>
        )}
        <input
          id={id}
          type="file"
          aria-required={required || undefined}
          accept={accept}
          multiple={multiple}
          className="sr-only"
          onChange={(e) => pick(e.target.files)}
        />
      </label>
      {error && (
        <span role="alert" className="text-[13px] text-alert">
          {error}
        </span>
      )}
    </div>
  );
}
