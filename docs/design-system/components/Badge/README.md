# Badge

A short status label for a Need, temple, monk or donation; the word carries the meaning, colour only supports it.

- `sd-badge` (neutral: waiting states), `--open` (เปิดรับ, kasaya-deep outline), `--verified` (bodhi fill: ผ่านการตรวจ / มีหลักฐานแล้ว / ปิดแล้ว), `--overdue` (alert outline).
- **Green is earned:** `--verified` only after a Verifier decision or accepted proof. Never for "pending" or "submitted".
- Map Need states: DRAFT/ENDORSED → neutral · OPEN → open · FUNDED → neutral "ครบยอด · รอหลักฐาน" · CLOSED → verified · overdue proof → overdue.
- Max ~20 Thai characters. No icons-only badges.
