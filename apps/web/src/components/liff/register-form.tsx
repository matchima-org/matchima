'use client';
import { THAI_BANKS, type BankCode, type TempleKind } from '@matchima/shared';
import { useState } from 'react';
import { th } from '@/i18n/th';
import { bff, BffError } from '@/lib/bff-client';
import { LField, LInput, LSelect } from './fields';
import { FilePick } from './file-pick';
import { Notice, primaryCls, StickyBar } from './frame';
import { Seg } from './seg';

const t = th.liff.register;
const DOCS = 'image/jpeg,image/png,image/webp,application/pdf';

/** UI-T0-Onboard. The account must be the temple's (C2: enforced again by the shared schema); a steward attaches the appointment letter (C3). */
export function RegisterForm() {
  const [kind, setKind] = useState<TempleKind>('WAT');
  const [name, setName] = useState('');
  const [province, setProvince] = useState('');
  const [district, setDistrict] = useState('');
  const [registryNo, setRegistryNo] = useState('');
  const [position, setPosition] = useState<'STEWARD' | 'ABBOT'>('STEWARD');
  const [bankCode, setBankCode] = useState<BankCode>('KTB');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [passbook, setPassbook] = useState<string[]>([]);
  const [eDon, setEDon] = useState<'yes' | 'no'>('yes');
  const [unitNo, setUnitNo] = useState('');
  const [appointment, setAppointment] = useState<string[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const ready =
    name.trim() &&
    province.trim() &&
    district.trim() &&
    accountName.trim() &&
    /^\d{10,15}$/.test(accountNumber) &&
    passbook.length &&
    (position === 'ABBOT' || appointment.length) &&
    (eDon === 'no' || unitNo.trim());

  async function send() {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      await bff('/onboarding/temples', {
        json: {
          kind,
          name: name.trim(),
          province: province.trim(),
          district: district.trim(),
          registryNo: registryNo.trim() || undefined,
          position,
          receiver: { bankCode, accountName: accountName.trim(), accountNumber },
          eDonationEnrolled: eDon === 'yes',
          eDonationUnitNo: eDon === 'yes' ? unitNo.trim() : undefined,
          passbookDocumentId: passbook[0],
          appointmentDocumentId: appointment[0],
          photoDocumentIds: photos.slice(0, 3),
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
  const section = 'flex flex-col gap-3';
  const h2 = 'font-sans text-[18px] font-semibold';
  return (
    <form className="flex flex-1 flex-col gap-6" onSubmit={(e) => (e.preventDefault(), send())}>
      <Notice>{t.lead}</Notice>
      <section className={section}>
        <h2 className={h2}>{t.info}</h2>
        <Seg
          label="ประเภท"
          hideLabel
          options={(['WAT', 'SAMNAK_SONG', 'THI_PHAK_SONG'] as const).map(
            (k) => [k, t.kinds[k]] as const,
          )}
          value={kind}
          onChange={setKind}
          minH={52}
        />
        <LField label={t.name}>
          <LInput value={name} maxLength={160} onChange={(e) => setName(e.target.value)} required />
        </LField>
        <div className="grid grid-cols-2 gap-[10px]">
          <LField label={t.province}>
            <LInput
              value={province}
              maxLength={80}
              onChange={(e) => setProvince(e.target.value)}
              required
            />
          </LField>
          <LField label={t.district}>
            <LInput
              value={district}
              maxLength={80}
              onChange={(e) => setDistrict(e.target.value)}
              required
            />
          </LField>
        </div>
        <LField label={t.registryNo}>
          <LInput
            value={registryNo}
            maxLength={40}
            onChange={(e) => setRegistryNo(e.target.value)}
          />
        </LField>
        {/* Static panel: the real map picker is a third-party service (PO decision); the text says what happens. */}
        <div className="flex h-[120px] items-center justify-center rounded-[12px] bg-surface-subtle px-4 text-center text-[13px] text-ink-muted">
          {t.mapNote}
        </div>
        <Seg
          label={t.you}
          options={(['STEWARD', 'ABBOT'] as const).map((k) => [k, t.youAre[k]] as const)}
          value={position}
          onChange={setPosition}
          minH={52}
        />
      </section>
      <section className={section}>
        <h2 className={h2}>{t.account}</h2>
        <div className="grid grid-cols-2 gap-[10px]">
          <LField label={t.bank}>
            <LSelect value={bankCode} onChange={(e) => setBankCode(e.target.value as BankCode)}>
              {(Object.entries(THAI_BANKS) as [BankCode, string][]).map(([c, n]) => (
                <option key={c} value={c}>
                  {n}
                </option>
              ))}
            </LSelect>
          </LField>
          <LField label={t.accountName}>
            <LInput
              value={accountName}
              placeholder={t.accountNamePh}
              maxLength={160}
              onChange={(e) => setAccountName(e.target.value)}
              required
            />
          </LField>
        </div>
        <LField label={t.accountNumber}>
          <LInput
            inputMode="numeric"
            value={accountNumber}
            maxLength={15}
            onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
            required
          />
        </LField>
        <FilePick
          purpose="PASSBOOK"
          title={t.passbook}
          accept={DOCS}
          onChange={setPassbook}
          required
        />
        <span className="text-[13px] font-semibold text-alert">{t.noPersonal}</span>
      </section>
      <section className={section}>
        <h2 className={h2}>{t.eDonation}</h2>
        <Seg
          label={t.eDonation}
          hideLabel
          options={
            [
              ['yes', t.hasUnit],
              ['no', t.noUnit],
            ] as const
          }
          value={eDon}
          onChange={setEDon}
          minH={52}
        />
        {eDon === 'yes' && (
          <LField label={t.unitNo}>
            <LInput value={unitNo} maxLength={40} onChange={(e) => setUnitNo(e.target.value)} />
          </LField>
        )}
        <span className="text-[13px] text-ink-muted">{t.noUnitNote}</span>
      </section>
      <section className={section}>
        <h2 className={h2}>{t.authority}</h2>
        {position === 'STEWARD' && (
          <FilePick
            purpose="APPOINTMENT_LETTER"
            title={t.appointment}
            accept={DOCS}
            onChange={setAppointment}
            required
          />
        )}
        <FilePick purpose="TEMPLE_PHOTO" title={t.photos} multiple onChange={setPhotos} />
      </section>
      <StickyBar>
        {error && <Notice tone="alert">{error}</Notice>}
        <button type="submit" disabled={!ready || busy} className={primaryCls}>
          {t.send}
        </button>
      </StickyBar>
    </form>
  );
}
