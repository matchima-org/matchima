import type { ProofThumb } from '@matchima/shared';
import { th } from '@/i18n/th';
import { cn } from '@/lib/cn';
import { Photo } from '../ui/photo';

const KINDS: ProofThumb['kind'][] = ['RECEIPT', 'DELIVERY_PHOTO'];

/**
 * Receipt and delivery photo of a closed Need, 80px (UI-M-MyGiving). Nothing when there is no image.
 * `temple` (UI-Web-Temple / UI-M-Temple): 72px tiles with a caption, a labelled sand tile where the image is
 * missing, and one 64px tile below lg.
 */
export function ProofThumbs({
  thumbs,
  temple = false,
}: {
  thumbs?: ProofThumb[];
  temple?: boolean;
}) {
  // Optional: during a deploy the web can answer for a moment before the new api does.
  // Only web addresses next/image can load: the memory driver (memory://) or no storage ('') must not break the page.
  const shown = thumbs?.filter((x) => /^https?:\/\//.test(x.url)) ?? [];
  if (temple) {
    return (
      <span className="flex flex-none gap-2" aria-hidden={shown.length ? undefined : 'true'}>
        {KINDS.map((k, i) => {
          const hit = shown.find((x) => x.kind === k);
          return (
            <Photo
              key={k}
              src={hit?.url ?? null}
              alt={th.need.proofKind[k]}
              label={th.need.proofKind[k]}
              className={cn(
                'h-16 w-16 rounded-[10px] p-[6px] text-[11px] lg:h-[72px] lg:w-[72px]',
                i > 0 && 'max-lg:hidden',
              )}
              sizes="72px"
            />
          );
        })}
      </span>
    );
  }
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
