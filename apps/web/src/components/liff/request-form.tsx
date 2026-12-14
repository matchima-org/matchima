'use client';
import type { NeedCategory, NeedType, SanghaNeedRow } from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';
import { Field, Input } from '../ui/field';
import { FilePick } from './file-pick';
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

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => (e.preventDefault(), send())}>
      <Notice>{t.lead}</Notice>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-[6px] text-[14px] font-semibold">{t.what}</legend>
        <div className="flex flex-wrap gap-2">
          {t.kinds.map((k, i) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === i}
              onClick={() => {
                setKind(i);
                if (!title || t.kinds.includes(title as (typeof t.kinds)[number]))
                  setTitle(i === 6 ? '' : k);
              }}
              className={`min-h-touch rounded-full border px-4 text-[15px] ${kind === i ? 'border-2 border-kasaya-deep font-semibold text-kasaya-deep' : 'border-border text-ink'} bg-surface`}
            >
              {k}
            </button>
          ))}
        </div>
      </fieldset>
      <Field label={t.subject}>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} required />
      </Field>
      <Field label={t.amount}>
        <div className="flex items-center gap-2">
          <Input
            inputMode="numeric"
            value={amount}
            placeholder={t.baht}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, ''))}
            required
          />
          <span className="text-ink-muted">{t.baht}</span>
        </div>
      </Field>
      <Seg
        label={t.urgency}
        options={
          [
            ['no', t.normal],
            ['yes', t.urgent],
          ] as const
        }
        value={urgent}
        onChange={setUrgent}
      />
      <Field label={t.detail}>
        <textarea
          rows={3}
          value={detail}
          maxLength={1200}
          placeholder={t.detailPh}
          onChange={(e) => setDetail(e.target.value)}
          className="rounded-md border border-border bg-surface p-3 text-[16px] font-normal"
        />
      </Field>
      <FilePick purpose="NEED_PHOTO" title={t.photo} multiple onChange={setPhotos} />
      {kind === 5 && <Notice>{t.medicalNote}</Notice>}
      <StickyBar>
        {error && <Notice tone="alert">{error}</Notice>}
        <button type="submit" disabled={!ready || busy} className={primaryCls}>
          {t.send}
        </button>
      </StickyBar>
    </form>
  );
}
