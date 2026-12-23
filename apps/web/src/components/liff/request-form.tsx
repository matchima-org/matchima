'use client';
import type { NeedCategory, NeedType, SanghaNeedRow } from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { LField, LInput, LTextarea } from './fields';
import { FilePick } from './file-pick';
import {
  IconBookOpen,
  IconCapsule,
  IconGarment,
  IconJar,
  IconPlusSquare,
  IconTowel,
} from './icons';
import { Notice, primaryCls, StickyBar } from './frame';
import { Seg } from './seg';

const t = th.liff.request;
/** Quick picks (UI-Mobile-MonkRequest) → category + type. Material items are funded as money in the MVP. */
const KINDS: [NeedCategory, NeedType][] = [
  ['SUPPLIES', 'MATERIAL'],
  ['SUPPLIES', 'MATERIAL'],
  ['SUPPLIES', 'MATERIAL'],
  ['SUPPLIES', 'MATERIAL'],
  ['OTHER', 'MATERIAL'],
  ['MEDICAL', 'FINANCIAL'],
  ['OTHER', 'FINANCIAL'],
];
/** Card icons for the first six kinds; the seventh ("อื่น ๆ") is the dashed button under the grid. */
const ICONS = [IconCapsule, IconJar, IconGarment, IconTowel, IconBookOpen, IconPlusSquare];
const OTHER = 6;
/** Board inputs here are 52px, 12px radius, 17px text. */
const big = 'min-h-[52px] rounded-[12px] text-[17px]';
const DEFAULT_DAYS = 30;

function isoDay(d: Date) {
  return d.toISOString().slice(0, 10);
}

/**
 * Monk's quick request. Fields the short form does not ask for get defaults the abbot and Verifier can see:
 * deadline = today + 30 days, reason = the detail text (or the subject). Logged in DECISIONS_PENDING (P6-2).
 */
export function RequestForm({ templeId, edit }: { templeId: string; edit: SanghaNeedRow | null }) {
  const router = useRouter();
  const [kind, setKind] = useState<number | null>(
    edit ? (edit.category === 'MEDICAL' ? 5 : edit.category === 'OTHER' ? 6 : 1) : null,
  );
  const [title, setTitle] = useState(edit?.title ?? '');
  const [amount, setAmount] = useState(edit ? String(edit.targetSatang / 100) : '');
  const [urgent, setUrgent] = useState<'no' | 'yes'>(edit?.urgent ? 'yes' : 'no');
  const [detail, setDetail] = useState(edit && edit.reason !== edit.title ? edit.reason : '');
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const baht = Number(amount.replace(/,/g, ''));
  const ready = kind !== null && title.trim() && Number.isFinite(baht) && baht >= 1;

  async function send() {
    if (!ready || kind === null) return;
    const [category, type] = KINDS[kind]!;
    setBusy(true);
    setError(null);
    const fields = {
      type,
      category,
      title: title.trim(),
      reason: detail.trim() || title.trim(),
      targetSatang: Math.round(baht * 100),
      urgent: urgent === 'yes',
      photoDocumentIds: photos,
    };
    try {
      let id = edit?.id;
      if (id) await bff(`/sangha/needs/${id}`, { method: 'PATCH', json: fields });
      else {
        const deadline = new Date(Date.now() + DEFAULT_DAYS * 86_400_000);
        id = (
          await bff<{ id: string }>('/sangha/needs', {
            json: { ...fields, templeId, deadline: isoDay(deadline) },
          })
        ).id;
      }
      await bff(`/sangha/needs/${id}/submit`, { method: 'POST' });
      router.push('/liff/requests?tab=review');
      router.refresh();
    } catch (e) {
      setError(e instanceof BffError ? e.message : th.errors.generic);
      setBusy(false);
    }
  }

  const pick = (i: number) => {
    setKind(i);
    if (!title || t.kinds.includes(title as (typeof t.kinds)[number]))
      setTitle(i === OTHER ? '' : t.kinds[i]!);
  };

  return (
    <form
      className="flex flex-1 flex-col gap-[22px]"
      onSubmit={(e) => (e.preventDefault(), send())}
    >
      <Notice className="rounded-[14px] px-4 py-[14px] text-[15px]">
        {t.lead[0]}
        <b>{t.lead[1]}</b>
        {t.lead[2]}
        <b>{t.lead[3]}</b>
        {t.lead[4]}
      </Notice>
      <fieldset className="flex flex-col gap-[10px]">
        <legend className="mb-[10px] text-[18px] font-bold">{t.what}</legend>
        <div className="grid grid-cols-3 gap-[10px]">
          {ICONS.map((Icon, i) => (
            <button
              key={t.kinds[i]}
              type="button"
              aria-pressed={kind === i}
              onClick={() => pick(i)}
              className={cn(
                'flex min-h-[92px] min-w-0 flex-col items-center justify-center gap-[6px] rounded-[14px] bg-surface px-1 text-[15px]',
                kind === i
                  ? 'border-2 border-kasaya-deep font-semibold text-kasaya-deep'
                  : 'border border-line text-ink',
              )}
            >
              <Icon size={26} />
              {t.kinds[i]}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={kind === OTHER}
          onClick={() => pick(OTHER)}
          className={cn(
            'min-h-[48px] rounded-[12px] border border-dashed text-[15px]',
            kind === OTHER
              ? 'border-kasaya-deep bg-surface font-semibold text-kasaya-deep'
              : 'border-border text-ink',
          )}
        >
          {t.kinds[OTHER]}
        </button>
      </fieldset>
      <LField label={t.subject} className="text-[17px]">
        <LInput
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={140}
          required
          className={big}
        />
      </LField>
      <div className="grid grid-cols-2 items-start gap-[10px]">
        <LField label={t.amount} className="text-[17px]">
          <LInput
            inputMode="numeric"
            value={amount}
            placeholder={t.baht}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, ''))}
            required
            className={big}
          />
        </LField>
        <Seg
          label={t.urgency}
          legendClass="text-[17px] font-bold"
          options={
            [
              ['no', t.normal],
              ['yes', t.urgent],
            ] as const
          }
          value={urgent}
          onChange={setUrgent}
          minH={52}
          round12
        />
      </div>
      <LField label={t.detail} className="text-[17px]">
        <LTextarea
          rows={3}
          value={detail}
          maxLength={1200}
          placeholder={t.detailPh}
          onChange={(e) => setDetail(e.target.value)}
          className="rounded-[12px] text-[17px]"
        />
      </LField>
      <FilePick purpose="NEED_PHOTO" title={t.photo} multiple onChange={setPhotos} camera />
      <p className="text-[14px] text-ink-muted">{t.medicalNote}</p>
      <StickyBar>
        {error && <Notice tone="alert">{error}</Notice>}
        <button
          type="submit"
          disabled={!ready || busy}
          className={cn(primaryCls, 'min-h-[56px] rounded-[12px] text-[18px]')}
        >
          {t.send}
        </button>
      </StickyBar>
    </form>
  );
}
