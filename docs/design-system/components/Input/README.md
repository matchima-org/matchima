# Input

A labelled text field; the label is always visible above the field (no placeholder-only labels).

- `<label class="sd-field">Label <input class="sd-input"> <span class="sd-field__hint">…</span></label>`; add `sd-field--error` for validation errors.
- Height 48px, 16px text (prevents iOS zoom; readable for elderly users).
- Error hints say what to do, in plain Thai, and use `alert` with the word, not colour alone.
- Health-related fields carry a hint that the document is visible to the verification team only.
