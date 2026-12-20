import type { SanghaStage } from '@/lib/liff-needs';
import { STAGE_LABEL, STAGE_TONE } from '@/lib/liff-needs';
import { Badge } from '../ui/badge';

/** Stage badge for the LIFF lists. `solid` (kasaya fill, white text) is the board's "team asked for more info". */
export function StageBadge({ stage }: { stage: SanghaStage }) {
  const tone = STAGE_TONE[stage];
  return tone === 'solid' ? (
    <Badge tone="open" className="bg-kasaya-deep text-surface">
      {STAGE_LABEL[stage]}
    </Badge>
  ) : (
    <Badge tone={tone}>{STAGE_LABEL[stage]}</Badge>
  );
}
