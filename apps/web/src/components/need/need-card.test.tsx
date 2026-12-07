import { TAX_BADGE, type NeedCardView } from '@sahadhammika/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NeedCard } from './need-card';

const need: NeedCardView = {
  id: 'n1',
  title: 'ค่าไฟฟ้าเดือนพฤศจิกายน',
  type: 'FINANCIAL',
  category: 'UTILITIES',
  status: 'OPEN',
  province: 'น่าน',
  templeId: 't1',
  templeName: 'วัดป่าสันติธรรม',
  templeVerified: true,
  targetSatang: 320_000,
  raisedSatang: 100_000,
  donorCount: 3,
  deadline: '2026-12-31T00:00:00.000Z',
  urgent: false,
  taxDeductible: false,
  receiverType: 'TEMPLE',
  photoUrl: null,
  proofOverdue: false,
  paused: false,
};

afterEach(cleanup);

/** C7: the tax label comes only from the receiver's e-Donation enrolment (api-derived `taxDeductible`). */
describe('NeedCard tax badge (C7)', () => {
  it('shows the e-Donation badge only when the receiver is enrolled', () => {
    render(<NeedCard need={{ ...need, taxDeductible: true }} now={new Date('2026-12-01')} />);
    expect(screen.getByText(TAX_BADGE)).toBeTruthy();
  });
  it('never shows a tax claim otherwise', () => {
    const { container } = render(<NeedCard need={need} now={new Date('2026-12-01')} />);
    expect(container.textContent).not.toMatch(/ลดหย่อน|e-Donation/);
  });
});
