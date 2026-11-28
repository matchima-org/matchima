/**
 * EMVCo merchant-presented QR payload for Thai PromptPay, targeting a juristic tax id (13 digits) — never a phone number (C2).
 * The donor's bank app pays the receiver directly; the platform never touches the money (C5).
 */
const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, '0')}${value}`;

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), as required by EMVCo tag 63. */
export function crc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++)
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function promptPayPayload(taxId: string, amountSatang?: number): string {
  if (!/^\d{13}$/.test(taxId))
    throw new Error('PromptPay target must be a 13-digit juristic tax id');
  const merchant = tlv('00', 'A000000677010111') + tlv('02', taxId);
  let p =
    tlv('00', '01') +
    tlv('01', amountSatang ? '12' : '11') +
    tlv('29', merchant) +
    tlv('53', '764') +
    tlv('58', 'TH');
  if (amountSatang) {
    if (!Number.isSafeInteger(amountSatang) || amountSatang <= 0)
      throw new Error('amount must be positive integer satang');
    p += tlv(
      '54',
      `${Math.floor(amountSatang / 100)}.${String(amountSatang % 100).padStart(2, '0')}`,
    );
  }
  p += '6304';
  return p + crc16(p);
}
