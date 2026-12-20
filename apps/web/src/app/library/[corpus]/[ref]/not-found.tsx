import { Shell } from '@/components/site/shell';
import { RefNotFoundState } from '@/components/site/states';

/** Unknown /library reference (OnlineStateNotFound): the reference state inside the site frame, still a 404. */
export default function LibraryRefNotFound() {
  return (
    <Shell>
      <div className="wrap">
        <RefNotFoundState />
      </div>
    </Shell>
  );
}
