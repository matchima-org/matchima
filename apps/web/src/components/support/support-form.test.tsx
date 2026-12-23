import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/app/support/actions', () => ({ sendSupportSlip: vi.fn() }));
const state = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('react', async (orig) => {
  const r = await orig<typeof import('react')>();
  return { ...r, useActionState: () => [state.value, () => {}, false] };
});

import { SupportForm } from './support-form';

describe('SupportForm (MC-Support)', () => {
  afterEach(() => {
    cleanup();
    state.value = null;
  });

  it('shows the foundation account as blanks and says we do not hold money', () => {
    render(<SupportForm signedIn />);
    expect(screen.getByText('[ชื่อมูลนิธิ]')).toBeTruthy();
    expect(screen.getByText('[ธนาคาร] · [เลขที่บัญชี]')).toBeTruthy();
    expect(screen.getByText(/ไม่ถือเงินแทนใคร/)).toBeTruthy();
    expect(screen.getByLabelText('จำนวนเงิน (บาท)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'ส่งสลิป' })).toBeTruthy();
  });

  it('board parts: QR slot is a blank, receipt box has the lawyer blank, no amount chips without amounts', () => {
    render(<SupportForm signedIn />);
    expect(screen.getByTestId('support-qr').textContent).toBe('[QR ของมูลนิธิ]');
    // the blank is the board's own (MC-Support): terms and the tax right wait for the lawyer
    expect(
      screen.getByRole('checkbox', {
        name: 'ต้องการใบอนุโมทนาบัตร [เงื่อนไขและสิทธิลดหย่อนภาษีรอทนายและกรมสรรพากรยืนยัน]',
      }),
    ).toBeTruthy();
    // SUPPORT_AMOUNTS is empty until the foundation chooses (MO-8-5): no chip may do nothing
    expect(screen.queryByRole('button', { name: 'ระบุเอง' })).toBeNull();
  });

  it('visitors are asked to sign in before attaching a slip', () => {
    render(<SupportForm signedIn={false} />);
    expect(screen.getByRole('link', { name: 'เข้าสู่ระบบเพื่อแนบสลิป' }).getAttribute('href')).toBe(
      '/login?next=%2Fsupport',
    );
    expect(screen.queryByRole('button', { name: 'ส่งสลิป' })).toBeNull();
  });

  it('after sending: received, waiting for the foundation to check', () => {
    state.value = { ok: true, status: 'received', amountSatang: 50_000 };
    render(<SupportForm signedIn />);
    expect(screen.getByRole('heading', { name: 'ได้รับสลิปแล้ว' })).toBeTruthy();
    expect(screen.getByText('500 บาท')).toBeTruthy();
    expect(screen.getByText('รอตรวจยอด')).toBeTruthy();
  });

  it('shows the error for a bad amount', () => {
    state.value = { ok: false, error: 'amount' };
    render(<SupportForm signedIn />);
    expect(screen.getByRole('alert').textContent).toContain('อย่างน้อย 1 บาท');
  });
});
