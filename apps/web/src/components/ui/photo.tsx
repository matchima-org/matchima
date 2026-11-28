import Image from 'next/image';
import { cn } from '@/lib/cn';

/** Temple photo, or the brand placeholder: a line-outlined ground box labelled "ภาพจากวัด". Never stock photos. */
export function Photo({
  src,
  alt,
  label,
  className,
  sizes,
}: {
  src: string | null;
  alt: string;
  label: string;
  className?: string;
  sizes?: string;
}) {
  if (!src)
    return (
      <div
        className={cn(
          'flex items-end border-b border-line bg-ground p-3 text-[12px] text-ink-muted',
          className,
        )}
        aria-hidden="true"
      >
        {label}
      </div>
    );
  return (
    <div className={cn('relative overflow-hidden bg-ground', className)}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes ?? '(min-width: 1024px) 400px, 100vw'}
        className="object-cover"
      />
    </div>
  );
}
