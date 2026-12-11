import { requireVisible } from '@/lib/visibility';

/** Designed board, hidden until an edition with checked rights exists (work order §5): 404 for now. */
export default function Page() {
  requireVisible('knowledge.vajrayana');
  return null;
}
