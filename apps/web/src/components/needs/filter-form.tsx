import { NEED_CATEGORIES, NEED_CATEGORY_LABEL } from '@matchima/shared';
import { th } from '@/i18n/th';
import type { NeedFilters } from '@/lib/needs-query';
import { Checkbox, Select } from '../ui/field';

/** Filter controls (desktop aside and mobile bottom sheet). Plain GET form: works without JavaScript. */
export function FilterFields({
  f,
  provinces,
  idPrefix,
  cards = false,
}: {
  f: NeedFilters;
  provinces: string[];
  idPrefix: string;
  /** Desktop aside: type in one card, place / tax / closing soon in a second (UI-Web-Needs). */
  cards?: boolean;
}) {
  const none = f.category.length === 0;
  const card = cards ? 'rounded-lg border border-line bg-surface p-5' : '';
  return (
    <>
      {f.q && <input type="hidden" name="q" value={f.q} />}
      {f.sort !== 'deadline' && <input type="hidden" name="sort" value={f.sort} />}
      <fieldset className={`flex flex-col gap-1 ${card}`}>
        {/* float: a legend that is not floated is drawn on the border of the card, not in it */}
        <legend className="float-left mb-1 w-full text-[13px] text-ink-muted lg:text-[16px] lg:font-bold lg:text-ink">
          {th.needs.type}
        </legend>
        {NEED_CATEGORIES.map((c) => (
          <Checkbox
            key={c}
            name="category"
            value={c}
            defaultChecked={none || f.category.includes(c)}
            label={NEED_CATEGORY_LABEL[c]}
          />
        ))}
      </fieldset>
      <div className={`flex flex-col gap-2 ${card}`}>
        <label
          htmlFor={`${idPrefix}-province`}
          className="text-[13px] text-ink-muted lg:text-[16px] lg:font-semibold lg:text-ink"
        >
          {th.needs.province}
        </label>
        <Select
          id={`${idPrefix}-province`}
          name="province"
          defaultValue={f.province ?? ''}
          className="min-h-control"
        >
          <option value="">{th.needs.allProvinces}</option>
          {provinces.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>
        <Checkbox name="tax" value="1" defaultChecked={f.taxDeductible} label={th.needs.taxOnly} />
        <Checkbox
          name="soon"
          value="1"
          defaultChecked={f.closingSoon}
          label={th.needs.closingSoon}
        />
      </div>
    </>
  );
}
