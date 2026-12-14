import { Shell } from '@/components/site/shell';
import { RefNotFoundState } from '@/components/site/states';

/** Unknown reader path (OnlineStateNotFound): the reference state, inside the site frame, still a 404. */
export default function RefNotFound() {
  return (
    <Shell>
      <div className="wrap">
        <RefNotFoundState />
      </div>
    </Shell>
  );
}
