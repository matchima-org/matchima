import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef } from 'react';
import { cn } from '@/lib/cn';

/** Button (docs/design-system/components/Button): one primary per screen, ≥48px high, kasaya-deep fill. */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md px-5 font-sans text-[16px] font-semibold leading-[22px] no-underline min-h-control border border-transparent cursor-pointer disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-muted disabled:border-line',
  {
    variants: {
      variant: {
        primary: 'bg-kasaya-deep text-surface hover:text-surface',
        secondary: 'bg-surface text-ink border-border hover:text-ink',
        quiet: 'bg-transparent text-kasaya-deep underline px-2',
        cream: 'bg-brand-cream text-brand-maroon hover:text-brand-maroon',
        creamOutline: 'bg-transparent text-brand-cream border-brand-cream hover:text-brand-cream',
      },
      size: {
        md: '',
        lg: 'min-h-[52px] px-[26px] text-[17px]',
        sm: 'min-h-touch px-4 text-[15px]',
      },
      block: { true: 'flex w-full', false: '' },
    },
    defaultVariants: { variant: 'primary', size: 'md', block: false },
  },
);

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export const Button = forwardRef<HTMLButtonElement, Props>(
  ({ className, variant, size, block, asChild, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, block }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';
