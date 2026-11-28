import { describe, expect, it } from 'vitest';
import { filtersToApi, filtersToSearch, parseFilters } from './needs-query';

describe('needs filters', () => {
  it('round-trips and drops unknown values', () => {
    const f = parseFilters({
      category: 'MEDICAL,NOPE,UTILITIES',
      tax: '1',
      sort: 'evil',
      page: '-3',
      q: '  วัด  ',
    });
    expect(f).toMatchObject({
      category: ['MEDICAL', 'UTILITIES'],
      taxDeductible: true,
      sort: 'deadline',
      page: 1,
      q: 'วัด',
    });
    expect(filtersToSearch(f)).toBe(
      '?q=%E0%B8%A7%E0%B8%B1%E0%B8%94&category=MEDICAL%2CUTILITIES&tax=1',
    );
    expect(filtersToApi(f, 12)).toContain('taxDeductible=true');
  });
});
