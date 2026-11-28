# ProgressBar

Shows how much of a Need is funded; always paired with the amounts in text.

- `sd-progress` with an inner `<span style="width:N%">`; `--done` turns it bodhi when fully funded.
- Always show "ได้แล้ว X บาท" and "จาก Y บาท" (or "ขาดอีก Z บาท") next to it. The bar alone is never the information.
- Give it `role="progressbar"` and `aria-valuenow`.
- No animations or "almost there!" copy.
