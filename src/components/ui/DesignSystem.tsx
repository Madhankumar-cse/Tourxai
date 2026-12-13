import React, { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'ghost'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[#2A1810] text-white hover:bg-[#462A1D] border border-transparent shadow-xs',
  secondary:
    'bg-[#FFFDF8] text-[#2A1810] hover:bg-[#E8DAC8]/55 border border-[#DFCEB8]',
  accent:
    'bg-[#A46434] text-white hover:bg-[#854E25] border border-transparent shadow-xs',
  ghost:
    'bg-transparent text-stone-700 hover:bg-[#E8DAC8]/50 hover:text-[#2A1810] border border-transparent',
  danger:
    'bg-rose-700 text-white hover:bg-rose-800 border border-transparent shadow-xs',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs rounded-lg',
  md: 'min-h-[40px] px-4 py-2 text-xs rounded-lg',
  lg: 'min-h-[44px] px-5 py-2.5 text-sm rounded-xl',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...props
}) => {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
        BUTTON_VARIANTS[variant]
      } ${BUTTON_SIZES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

interface SurfaceCardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  selected?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const CARD_PADDING: Record<NonNullable<SurfaceCardProps['padding']>, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  interactive = false,
  selected = false,
  padding = 'md',
  className = '',
  children,
  ...props
}) => {
  return (
    <div
      className={`bg-[#FFFDF8] rounded-xl border transition-colors duration-150 ${
        selected
          ? 'border-[#2A1810] ring-1 ring-[#2A1810]'
          : 'border-[#DFCEB8]'
      } ${
        interactive ? 'hover:border-[#A46434] shadow-xs' : ''
      } ${CARD_PADDING[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

interface SectionHeaderProps {
  kicker?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  headingId?: string;
  as?: 'h1' | 'h2';
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  kicker,
  title,
  subtitle,
  action,
  headingId,
  as = 'h1',
}) => {
  const HeadingTag = as;
  return (
    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#DFCEB8]">
      <div>
        {kicker && (
          <p className="text-xs font-semibold text-[#854E25] mb-2">{kicker}</p>
        )}
        <HeadingTag
          id={headingId}
          className={`font-display font-semibold text-[#2A1810] tracking-tight ${
            as === 'h1' ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'
          }`}
          style={{ textWrap: 'balance' }}
        >
          {title}
        </HeadingTag>
        {subtitle && (
          <p className="mt-2 text-stone-700 text-sm sm:text-base max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0 self-start lg:self-auto">{action}</div>}
    </div>
  );
};

interface FeedbackBannerProps {
  tone?: 'success' | 'info' | 'warning' | 'error';
  message: string;
  action?: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const BANNER_STYLES: Record<
  NonNullable<FeedbackBannerProps['tone']>,
  string
> = {
  success: 'bg-[#1F5E3B] text-white border-[#14532D]',
  info: 'bg-[#2A1810] text-[#FAF4EB] border-[#462A1D]',
  warning: 'bg-amber-50 text-amber-950 border-amber-200',
  error: 'bg-rose-50 text-rose-950 border-rose-200',
};

export const FeedbackBanner: React.FC<FeedbackBannerProps> = ({
  tone = 'info',
  message,
  action,
  onDismiss,
  className = '',
}) => {
  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning' || tone === 'error'
      ? AlertCircle
      : Info;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      className={`px-4 py-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${BANNER_STYLES[tone]} ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <Icon className="w-4 h-4 shrink-0 text-amber-300" />
        <span className="font-medium leading-snug">{message}</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="p-1.5 rounded-lg hover:bg-black/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

interface ModalShellProps {
  isOpen?: boolean;
  onClose: () => void;
  labelledBy: string;
  children: React.ReactNode;
  position?: 'center' | 'right';
  backdropClassName?: string;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen = true,
  onClose,
  labelledBy,
  children,
  position = 'center',
  backdropClassName = 'bg-black/60',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevFocused = document.activeElement as HTMLElement | null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const frame = requestAnimationFrame(() => {
      containerRef.current?.focus();
    });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
      if (prevFocused && typeof prevFocused.focus === 'function') {
        prevFocused.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className={`fixed inset-0 z-50 ${backdropClassName} ${
        position === 'right'
          ? 'flex justify-end'
          : 'flex items-center justify-center p-3 sm:p-5 overflow-y-auto'
      } outline-none`}
    >
      {children}
    </div>
  );
};

export const SkeletonBlock: React.FC<{ className?: string }> = ({
  className = 'h-4 w-full rounded',
}) => <div className={`tn-skeleton ${className}`} aria-hidden="true" />;

export const EmptyStateCard: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}> = ({ title, description, actionLabel, onAction, icon }) => (
  <div className="my-10 p-8 sm:p-10 bg-[#FFFDF8] border border-[#DFCEB8] rounded-xl text-center max-w-lg mx-auto space-y-3">
    {icon && (
      <div className="w-10 h-10 rounded-full bg-[#E8DAC8]/60 text-[#2A1810] flex items-center justify-center mx-auto">
        {icon}
      </div>
    )}
    <h3 className="font-display text-xl font-semibold text-[#2A1810]">
      {title}
    </h3>
    <p className="text-sm text-stone-700 leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <div className="pt-2">
        <Button variant="primary" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    )}
  </div>
);
