import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProofThumbs } from './proof-thumbs';

describe('ProofThumbs', () => {
  it('renders nothing for addresses next/image cannot load (memory driver, no storage)', () => {
    const { container } = render(
      <ProofThumbs
        thumbs={[
          { kind: 'RECEIPT', url: 'memory://public/a.png' },
          { kind: 'DELIVERY_PHOTO', url: '' },
        ]}
      />,
    );
    expect(container.innerHTML).toBe('');
  });
});
