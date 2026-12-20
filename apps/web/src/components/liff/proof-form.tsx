'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';
import { LField, LInput, LTextarea } from './fields';
import { FilePick } from './file-pick';
import { Notice, primaryCls, StickyBar } from './frame';

const t = th.liff.proof;

/** UI-T4-Proof. Proof rows are append-only: a mistake is fixed by sending a correction, not by editing. */
export function ProofForm({
  needId,
  material,
  raisedSatang,
}: {
  needId: string;
  material: boolean;
  raisedSatang: number;
}) {
  const router = useRouter();
  const [receipts, setReceipts] = useState<string[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [spent, setSpent] = useState(String(raisedSatang / 100));
  const [surplus, setSurplus] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const spentBaht = Number(spent.replace(/,/g, ''));
  const ready =
    receipts.length > 0 &&
    (!material || photos.length > 0) &&
    Number.isFinite(spentBaht) &&
    spentBaht >= 0;

  async function send() {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      await bff(`/sangha/needs/${needId}/proofs`, {
        json: {
          receiptDocumentIds: receipts,
          photoDocumentIds: photos,
          spentSatang: Math.round(spentBaht * 100),
          surplusNote: surplus.trim() || undefined,
          messageToDonors: message.trim() || undefined,
        },
      });
      router.push('/liff/temple');
      router.refresh();
    } catch (e) {
      setError(e instanceof BffError ? e.message : th.errors.generic);
      setBusy(false);
    }
  }

  return (
    <form
      className="flex flex-1 flex-col gap-[18px]"
      onSubmit={(e) => (e.preventDefault(), send())}
    >
      <div className="flex flex-col gap-[10px]">
        <b>{t.required}</b>
        <FilePick
          purpose="PROOF_RECEIPT"
          title={t.receipt[0]}
          hint={t.receipt[1]}
          accept="image/jpeg,image/png,image/webp,application/pdf"
          multiple
          row
          onChange={setReceipts}
          required
        />
        <FilePick
          purpose="PROOF_PHOTO"
          title={t.photo[0]}
          hint={material ? `${t.photoRequired} · ${t.photo[1]}` : t.photo[1]}
          multiple
          row
          onChange={setPhotos}
          required={material}
        />
      </div>
      <LField label={t.spent}>
        <LInput
          inputMode="numeric"
          value={spent}
          onChange={(e) => setSpent(e.target.value.replace(/[^\d,.]/g, ''))}
        />
      </LField>
      <LField label={t.surplus} className="text-[16px]">
        <LTextarea
          rows={3}
          value={surplus}
          maxLength={1000}
          placeholder={t.surplusPh}
          onChange={(e) => setSurplus(e.target.value)}
        />
      </LField>
      <LField label={t.message} className="text-[16px]">
        <LTextarea
          rows={3}
          value={message}
          maxLength={500}
          placeholder={t.messagePh}
          onChange={(e) => setMessage(e.target.value)}
        />
      </LField>
      <Notice className="border border-line bg-surface">{t.final}</Notice>
      <StickyBar>
        {error && <Notice tone="alert">{error}</Notice>}
        <button type="submit" disabled={!ready || busy} className={primaryCls}>
          {t.send}
        </button>
      </StickyBar>
    </form>
  );
}
