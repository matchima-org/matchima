'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';
import { cn } from '@/lib/cn';
import { LCheck, LField, LInput } from './fields';
import { FilePick } from './file-pick';
import { Notice, primaryCls, secondaryCls, StickyBar } from './frame';
import { Seg } from './seg';

type Pos = 'MONK' | 'ABBOT' | 'NOVICE' | 'STEWARD';
type TempleHit = { id: string; name: string; province: string; district: string; status: string };
const t = th.liff.verify;

/**
 * UI-M0-Verify. Joining = invite code or join request (abbot approves), then identity documents for the Verifier.
 * Nothing is granted here (CLAUDE.md §5): the role comes only after approval + identity check.
 */
export function VerifyForm({
  pending,
}: {
  pending: { templeId: string; templeName: string; position: Pos } | null;
}) {
  const [position, setPosition] = useState<Pos | null>(pending?.position ?? 'MONK');
  const [code, setCode] = useState('');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<TempleHit[] | null>(null);
  const [temple, setTemple] = useState<{ id: string; name: string } | null>(
    pending ? { id: pending.templeId, name: pending.templeName } : null,
  );
  const [chaya, setChaya] = useState('');
  const [formerName, setFormerName] = useState('');
  const [pansa, setPansa] = useState('');
  const [ordination, setOrdination] = useState<string[]>([]);
  const [selfie, setSelfie] = useState<string[]>([]);
  const [appointment, setAppointment] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const steward = position === 'STEWARD';
  const ready =
    position &&
    position !== 'ABBOT' &&
    (temple || /^\d{6}$/.test(code)) &&
    formerName.trim() &&
    selfie.length &&
    consent &&
    (steward ? appointment.length : ordination.length) &&
    (position !== 'MONK' || chaya.trim());

  // Temple search runs as the member types (UI-M0-Verify has a single search box, no button).
  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setHits(null);
      return;
    }
    let live = true;
    const timer = setTimeout(async () => {
      const found = await bff<TempleHit[]>(
        `/onboarding/temples?q=${encodeURIComponent(term)}`,
      ).catch(() => []);
      if (live) setHits(found);
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q]);

  async function submit() {
    if (!ready || !position) return;
    setBusy(true);
    setError(null);
    try {
      let templeId = temple?.id ?? '';
      if (!pending) {
        if (/^\d{6}$/.test(code))
          templeId = (
            await bff<{ templeId: string }>('/onboarding/join', {
              json: { inviteCode: code, position },
            })
          ).templeId;
        else await bff('/onboarding/join-request', { json: { templeId, position } });
      }
      await bff('/onboarding/identity', {
        json: {
          templeId,
          position,
          chaya: chaya.trim() || undefined,
          formerName: formerName.trim(),
          pansa: pansa ? Number(pansa) : undefined,
          ordinationDocumentId: ordination[0],
          selfieDocumentId: selfie[0],
          appointmentDocumentId: appointment[0],
          consent: true,
        },
      });
      setDone(true);
    } catch (e) {
      setError(e instanceof BffError ? e.message : th.errors.generic);
    } finally {
      setBusy(false);
    }
  }

  if (done) return <Notice tone="ok">{t.sent}</Notice>;

  return (
    <form
      className="flex flex-1 flex-col gap-[18px]"
      onSubmit={(e) => (e.preventDefault(), submit())}
    >
      <ol aria-label="ขั้นตอน" className="grid grid-cols-3 gap-2 text-[13px]">
        {t.steps.map((s, i) => (
          <li
            key={s}
            aria-current={i === 0 ? 'step' : undefined}
            className={cn(
              'border-t-4 pt-[6px]',
              i === 0 ? 'border-kasaya-deep font-semibold' : 'border-line text-ink-muted',
            )}
          >
            {i + 1} {s}
          </li>
        ))}
      </ol>
      {position !== 'STEWARD' && position !== 'ABBOT' && (
        <LField label={t.chaya} className="text-[16px]">
          <LInput
            value={chaya}
            onChange={(e) => setChaya(e.target.value)}
            maxLength={120}
            required={position === 'MONK'}
            className="text-[17px]"
          />
        </LField>
      )}
      {position !== 'ABBOT' && (
        <>
          <div
            className={cn(
              'grid gap-[10px]',
              steward ? 'grid-cols-1' : 'grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
            )}
          >
            <LField label={steward ? t.stewardName : t.formerName}>
              <LInput
                value={formerName}
                onChange={(e) => setFormerName(e.target.value)}
                maxLength={160}
                required
              />
            </LField>
            {!steward && (
              <LField label={t.pansa}>
                <LInput
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={90}
                  value={pansa}
                  onChange={(e) => setPansa(e.target.value)}
                />
              </LField>
            )}
          </div>
          {pending ? (
            <LField label={t.temple}>
              <LInput value={pending.templeName} readOnly />
            </LField>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <LField label={t.temple}>
                  <LInput
                    value={temple ? temple.name : q}
                    placeholder={t.templeSearch}
                    onChange={(e) => {
                      setTemple(null);
                      setQ(e.target.value);
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                  />
                </LField>
                {hits && (
                  <ul className="flex flex-col gap-1" aria-label={t.temple}>
                    {hits.map((h) => (
                      <li key={h.id}>
                        <label className="flex min-h-touch items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-[15px]">
                          <input
                            type="radio"
                            name="temple"
                            checked={temple?.id === h.id}
                            onChange={() => setTemple({ id: h.id, name: h.name })}
                            className="h-5 w-5 accent-kasaya-deep"
                          />
                          {h.name} · {h.district} {h.province}
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <LField label={t.inviteCode} hint={t.inviteHint}>
                <LInput
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                />
              </LField>
            </>
          )}
        </>
      )}
      <Seg
        label={t.position}
        options={(['MONK', 'ABBOT', 'NOVICE'] as const).map((p) => [p, t.positions[p]] as const)}
        value={position === 'STEWARD' ? null : position}
        onChange={setPosition}
        minH={52}
        legendClass="text-[15px]"
      />
      {/* UI-M0-Verify has no steward button: a steward (not a monk) still needs a way in, so it is a text option. */}
      <button
        type="button"
        aria-pressed={steward}
        onClick={() => setPosition(steward ? 'MONK' : 'STEWARD')}
        className={cn(
          'min-h-touch self-start rounded-[10px] px-1 text-[14px] underline underline-offset-4',
          steward ? 'font-semibold text-kasaya-deep' : 'text-ink-muted',
        )}
      >
        {t.stewardOption}
      </button>
      {position === 'ABBOT' ? (
        <div className="flex flex-col gap-3">
          <Notice>{t.abbotGo}</Notice>
          <Link href="/liff/temple/register" className={secondaryCls}>
            {t.abbotLink}
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <b className="text-[15px]">
              {t.docsTitle} <span className="font-normal text-ink-muted">{t.docsNote}</span>
            </b>
            {!steward && (
              <FilePick
                purpose="ORDINATION_CERT"
                title={t.ordination}
                onChange={setOrdination}
                required
              />
            )}
            {steward && (
              <FilePick
                purpose="APPOINTMENT_LETTER"
                title={t.appointment}
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={setAppointment}
                required
              />
            )}
            <FilePick
              purpose="SELFIE_WITH_CERT"
              title={steward ? t.selfieSteward : t.selfie}
              onChange={setSelfie}
              required
            />
          </div>
          <Notice>{t.flow}</Notice>
          <LCheck
            label={t.consent}
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <StickyBar>
            {error && <Notice tone="alert">{error}</Notice>}
            <button
              type="submit"
              disabled={!ready || busy}
              className={cn(primaryCls, 'min-h-[56px] text-[17px]')}
            >
              {t.send}
            </button>
          </StickyBar>
        </>
      )}
    </form>
  );
}
