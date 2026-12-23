'use client';
import { BOARD_TEXTS, type BoardConsentInput } from '@matchima/shared';
import { board as t } from '@/i18n/th-board';
import * as s from './styles';

export const NO_CONSENT: BoardConsentInput = { ownMedia: false, noOthers: false, rules: false };

/**
 * The boxes over the send button (MC-Board-New). The two about media are asked once something is attached; the full
 * wording waits for the lawyer.
 */
export function Consents({
  value,
  onChange,
  media,
  rules = false,
}: {
  value: BoardConsentInput;
  onChange: (v: BoardConsentInput) => void;
  media: boolean;
  rules?: boolean;
}) {
  const boxes: [keyof BoardConsentInput, string][] = [
    ...(media
      ? ([
          ['ownMedia', t.form.own],
          ['noOthers', t.form.others],
        ] as [keyof BoardConsentInput, string][])
      : []),
    ...(rules ? ([['rules', t.form.rules]] as [keyof BoardConsentInput, string][]) : []),
  ];
  if (!boxes.length) return null;
  return (
    <div className="flex flex-col gap-[10px]" id="consents">
      {boxes.map(([key, label]) => (
        <label key={key} className="flex items-start gap-[10px] text-[14px] leading-[1.6]">
          <input
            type="checkbox"
            checked={value[key]}
            onChange={(e) => onChange({ ...value, [key]: e.target.checked })}
            className="mt-[2px] h-5 w-5 flex-none accent-kasaya-deep"
          />
          {label}
        </label>
      ))}
      {media && <p className={`${s.meta} whitespace-pre-line`}>{BOARD_TEXTS.mediaConsent}</p>}
    </div>
  );
}
