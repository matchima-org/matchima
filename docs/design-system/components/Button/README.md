# Button

The one action control: `primary` for the single main action on a screen, `secondary` for alternatives, `quiet` for inline links.

- Classes: `sd-btn` + `sd-btn--primary | --secondary | --quiet`, optional `sd-btn--block` (full width, bottom CTA on mobile).
- Height is `space-12` (48px) minimum — abbot and elderly donor screens depend on it.
- **One primary per screen.** Primary is `kasaya-deep` with white text (6.0:1); never use plain `kasaya` as a button fill (fails contrast).
- Labels are verbs in plain Thai: ร่วมบุญรายการนี้, ส่งสลิป, รับรอง. Never "บริจาคเลย!" or exclamation marks.
- Disabled: use when the state blocks the action (ครบยอดแล้ว), and say why in the label.
- Consumer provides the element (`<button>` for actions, `<a>` for navigation).
