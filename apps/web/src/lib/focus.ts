import { flushSync } from 'react-dom';

/** "ไม่" to a question that stood in the place of a button: the button is back at once, and the focus with it. */
export function backTo(button: { readonly current: HTMLElement | null }, draw: () => void) {
  flushSync(draw);
  button.current?.focus();
}
