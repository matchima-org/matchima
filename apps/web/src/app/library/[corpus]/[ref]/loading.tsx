import { Shell } from '@/components/site/shell';
import { LoadingState } from '@/components/site/states';
import { site } from '@/i18n/th-site';

/** OnlineStateLoading: shown while the text is fetched from the corpus. */
export default function Loading() {
  return (
    <Shell>
      <div className="wrap">
        <LoadingState label={site.states.loadingText} />
      </div>
    </Shell>
  );
}
