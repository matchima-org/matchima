import { preview } from '@/i18n/th-preview';
import { sampleCorpus } from '@/lib/corpus/select';

/**
 * What the preview notice says about the content. "Everything here is sample data" is true only while the corpus is
 * the sample one; with the real Tipitaka text on the site the PO's second wording is used (2026-12-25, MO-14-1).
 * Read from the environment on every render, like SITE_MODE itself.
 */
export function previewText(env: Record<string, string | undefined> = process.env) {
  return sampleCorpus(env)
    ? { banner: preview.banner, closedBody: preview.closed.body }
    : { banner: preview.bannerRealCorpus, closedBody: preview.closed.bodyRealCorpus };
}
