import type { ProofThumb } from '@matchima/shared';
import { th } from '@/i18n/th';
import { Photo } from '../ui/photo';

/** Receipt and delivery photo of a closed Need, 80px (UI-Web-Temple, UI-M-MyGiving). Nothing when there is no image. */
export function ProofThumbs({ thumbs }: { thumbs?: ProofThumb[] }) {
  // Optional: during a deploy the web can answer for a moment before the new api does.
  // Only web addresses next/image can load: the memory driver (memory://) or no storage ('') must not break the page.
  const shown = thumbs?.filter((x) => /^https?:\/\//.test(x.url)) ?? [];
  if (!shown.length) return null;
  return (
    <span className="flex flex-none gap-2">
      {shown.map((x) => (
        <Photo
          key={x.kind}
          src={x.url}
          alt={th.need.proofKind[x.kind]}
          label=""
          className="h-20 w-20 rounded-md"
          sizes="80px"
        />
      ))}
    </span>
  );
}
