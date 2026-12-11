import { Shell } from '@/components/site/shell';
import { NotFoundState } from '@/components/site/states';

export default function NotFound() {
  return (
    <Shell>
      <div className="px-4">
        <NotFoundState />
      </div>
    </Shell>
  );
}
