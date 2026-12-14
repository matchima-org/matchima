'use client';
import {
  NEED_CATEGORIES,
  NEED_CATEGORY_LABEL,
  type NeedCategory,
  type NeedType,
} from '@matchima/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';
import { Field, Input, Select } from '../ui/field';
import { FilePick } from './file-pick';
import { Notice, primaryCls, StickyBar } from './frame';
import { Seg } from './seg';

const t = th.liff.newNeed;
const DOCS = 'image/jpeg,image/png,image/webp,application/pdf';

/** UI-T2-NewNeed. Medical documents go to the private bucket, Verifier-only (C6). The receiving account is the temple's verified one (C2), never typed here. */
export function NeedForm({
  templeId,
  account,
  minDeadline,
}: {
  templeId: string;
  account: React.ReactNode;
  minDeadline: string;
}) {
  const router = useRouter();
  const [type, setType] = useState<NeedType>('FINANCIAL');
  const [category, setCategory] = useState<NeedCategory>('UTILITIES');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [reason, setReason] = useState('');
  const [evidence, setEvidence] = useState<string[]>([]);
  const [medical, setMedical] = useState<string[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const service = type === 'SERVICE';
  const baht = Number(amount.replace(/,/g, ''));
  const ready =
    title.trim() && reason.trim() && deadline && (service || (Number.isFinite(baht) && baht >= 1));

  async function send() {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const n = await bff<{ id: string }>('/sangha/needs', {
        json: {
          templeId,
          type,
          category,
          title: title.trim(),
          reason: reason.trim(),
          targetSatang: service ? 0 : Math.round(baht * 100),
          deadline,
          evidenceDocumentIds: evidence,
          medicalDocumentIds: category === 'MEDICAL' ? medical : [],
          photoDocumentIds: photos,
        },
      });
      await bff(`/sangha/needs/${n.id}/submit`, { method: 'POST' });
      router.push('/liff/temple?tab=endorse');
      router.refresh();
    } catch (e) {
      setError(e instanceof BffError ? e.message : th.errors.generic);
      setBusy(false);
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => (e.preventDefault(), send())}>
      <Seg
        label={t.type}
        options={(['FINANCIAL', 'MATERIAL', 'SERVICE'] as const).map(
          (k) => [k, t.types[k]] as const,
        )}
        value={type}
        onChange={setType}
      />
      {service && <Notice>{t.serviceNote}</Notice>}
      <Field label={t.category}>
        <Select
          value={category}
          onChange={(e) => setCategory(e.target.value as NeedCategory)}
          className="min-h-control"
        >
          {NEED_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {NEED_CATEGORY_LABEL[c]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t.subject}>
        <Input
          value={title}
          placeholder={t.subjectPh}
          maxLength={140}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </Field>
      {!service && (
        <Field label={t.amount}>
          <Input
            inputMode="numeric"
            value={amount}
            placeholder="3,200"
            onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, ''))}
            required
          />
        </Field>
      )}
      <Field label={t.deadline}>
        <Input
          type="date"
          min={minDeadline}
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          required
        />
      </Field>
      <Field label={t.reason}>
        <textarea
          rows={3}
          value={reason}
          maxLength={1200}
          placeholder={t.reasonPh}
          onChange={(e) => setReason(e.target.value)}
          className="rounded-md border border-border bg-surface p-3 text-[16px] font-normal"
          required
        />
      </Field>
      {category === 'MEDICAL' && <Notice tone="alert">{t.medicalNote}</Notice>}
      <b className="text-[15px]">{t.evidence}</b>
      <FilePick
        purpose="NEED_EVIDENCE"
        title={t.invoice[0]}
        hint={t.invoice[1]}
        accept={DOCS}
        multiple
        onChange={setEvidence}
      />
      {category === 'MEDICAL' && (
        <FilePick
          purpose="MEDICAL_DOC"
          title={t.medical[0]}
          hint={t.medical[1]}
          accept={DOCS}
          multiple
          onChange={setMedical}
        />
      )}
      <FilePick
        purpose="NEED_PHOTO"
        title={t.photo[0]}
        hint={t.photo[1]}
        multiple
        onChange={setPhotos}
      />
      <div className="rounded-md border border-line bg-surface p-3 text-[14px]">
        <b>{t.account}</b>
        {account}
      </div>
      <StickyBar>
        {error && <Notice tone="alert">{error}</Notice>}
        <button type="submit" disabled={!ready || busy} className={primaryCls}>
          {t.send}
        </button>
      </StickyBar>
    </form>
  );
}
