import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { noEnterSend } from './forms';

/** fireEvent answers false when the page stopped what the browser would have done: here, sending the form. */
const enter = (el: Element) => fireEvent.keyDown(el, { key: 'Enter' });

describe('noEnterSend', () => {
  afterEach(cleanup);

  it('Enter in a one-line field or on a box sends nothing; a text area and the button work as ever', () => {
    render(
      <form onKeyDown={noEnterSend}>
        <input aria-label="หัวข้อ" />
        <input type="checkbox" aria-label="ยอมรับ" />
        <textarea aria-label="ข้อความ" />
        <button type="submit">ส่ง</button>
      </form>,
    );
    expect(enter(screen.getByLabelText('หัวข้อ'))).toBe(false);
    expect(enter(screen.getByLabelText('ยอมรับ'))).toBe(false);
    expect(enter(screen.getByLabelText('ข้อความ'))).toBe(true);
    expect(enter(screen.getByRole('button'))).toBe(true);
    // other keys are left alone
    expect(fireEvent.keyDown(screen.getByLabelText('หัวข้อ'), { key: 'a' })).toBe(true);
  });
});
