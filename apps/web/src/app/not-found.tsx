import { Shell } from '@/components/site/shell';
import { NotFoundState } from '@/components/site/states';

export default function NotFound() {
  return (
    <Shell>
      <div className="wrap">
        <NotFoundState />
      </div>
    </Shell>
  );
}
