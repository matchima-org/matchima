import type { KeyboardEvent } from 'react';

/**
 * For a form that publishes what is in it. Enter in a one-line field sends a form (and on a phone that key reads "ไป" or
 * "เสร็จ"), so a caption or a title would send the post before the member meant to. A post goes only by its button.
 */
export function noEnterSend(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
}
