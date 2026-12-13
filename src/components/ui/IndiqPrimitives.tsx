import {
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Command, Search, X } from 'lucide-react';

const SETTLE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/* ==================== 1. Container ==================== */
export function Container({
  children,
  className = '',
  size = 'default',
}: {
  children: ReactNode;
  className?: string;
  size?: 'default' | 'wide' | 'narrow';
}) {
  const maxWidth =
    size === 'wide'
      ? 'max-w-[1400px]'
      : size === 'narrow'
        ? 'max-w-4xl'
        : 'max-w-7xl';
  return (
    <div className={`${maxWidth} mx-auto px-4 sm:px-6 lg:px-8 ${className}`}>
      {children}
    </div>
  );
}

/* ==================== 2. CornerMarks ==================== */
/**
 * Subtle architectural registration ticks inspired by precision drafting sheets and Shubhamverse.
 */
export function CornerMarks({
  className = '',
  tone = 'default',
}: {
  className?: string;
  tone?: 'default' | 'signal';
}) {
  const stroke =
    tone === 'signal'
      ? 'border-[#B8F34A]/80'
      : 'border-[#09090B]/25 dark:border-[#F4F4F2]/25';

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`}>
      <span className={`absolute top-0 left-0 w-2.5 h-2.5 border-t border-l ${stroke}`} />
      <span className={`absolute top-0 right-0 w-2.5 h-2.5 border-t border-r ${stroke}`} />
      <span className={`absolute bottom-0 left-0 w-2.5 h-2.5 border-b border-l ${stroke}`} />
      <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 border-b border-r ${stroke}`} />
    </div>
  );
}

/* ==================== 3. SectionHeading ==================== */
export function SectionHeading({
  index,
  eyebrow,
  title,
  description,
  action,
  className = '',
}: {
  index?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col md:flex-row md:items-end justify-between gap-6 ${className}`}
    >
      <div className="max-w-2xl space-y-3">
        {(index || eyebrow) && (
          <div className="flex items-center gap-2.5 text-xs text-zinc-600 dark:text-[#A1A1AA]">
            {index && (
              <span className="font-mono font-medium text-[#09090B] dark:text-[#B8F34A] tabular-nums">
                {index}
              </span>
            )}
            {index && eyebrow && <span aria-hidden="true">·</span>}
            {eyebrow && <span className="font-medium">{eyebrow}</span>}
          </div>
        )}
        <h2
          className="font-editorial font-medium tracking-[-0.02em] leading-[1.12] text-[#09090B] dark:text-[#F4F4F2]"
          style={{ fontSize: 'clamp(1.75rem, 3vw, 2.65rem)' }}
        >
          {title}
        </h2>
        {description && (
          <p className="text-sm sm:text-base text-zinc-600 dark:text-[#A1A1AA] leading-relaxed max-w-xl">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/* ==================== 4. Button (+ Magnetic Desktop Option) ==================== */
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'signal' | 'secondary' | 'dark-outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  magnetic?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  magnetic = false,
  className = '',
  children,
  onMouseMove,
  onMouseLeave,
  ...props
}: ButtonProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const variantCls = {
    primary:
      'bg-[#09090B] text-[#F4F4F2] hover:bg-[#18181B] dark:bg-[#F4F4F2] dark:text-[#09090B] dark:hover:bg-white border border-transparent',
    signal:
      'bg-[#B8F34A] text-[#09090B] hover:bg-[#a9e838] border border-[#09090B]/15 font-semibold',
    secondary:
      'bg-white dark:bg-[#111114] text-[#09090B] dark:text-[#F4F4F2] border border-[#09090B]/15 dark:border-[#F4F4F2]/15 hover:border-[#09090B]/40 dark:hover:border-[#F4F4F2]/35',
    'dark-outline':
      'bg-[#18181B] text-[#F4F4F2] border border-zinc-600 hover:bg-zinc-800 hover:border-[#B8F34A] hover:text-[#B8F34A]',
    ghost:
      'bg-transparent text-zinc-700 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2] hover:bg-[#09090B]/[0.04] dark:hover:bg-[#F4F4F2]/[0.06] border border-transparent',
  }[variant];

  const sizeCls = {
    sm: 'px-3 py-1.5 text-xs gap-1.5',
    md: 'px-4 py-2 text-sm gap-2',
    lg: 'px-5 py-3 text-sm gap-2',
  }[size];

  const handleMove = (e: MouseEvent<HTMLButtonElement>) => {
    onMouseMove?.(e);
    if (!magnetic || prefersReduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.14;
    setOffset({
      x: Math.max(-5, Math.min(5, dx)),
      y: Math.max(-4, Math.min(4, dy)),
    });
  };

  const handleLeave = (e: MouseEvent<HTMLButtonElement>) => {
    onMouseLeave?.(e);
    if (offset.x !== 0 || offset.y !== 0) setOffset({ x: 0, y: 0 });
  };

  return (
    <button
      ref={ref}
      type={props.type ?? 'button'}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={
        magnetic && !prefersReduced
          ? { transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }
          : undefined
      }
      className={`inline-flex items-center justify-center rounded-md font-medium whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform] duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${variantCls} ${sizeCls} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/* ==================== 5. Badge (Restrained Architectural Label — No Pill Slop) ==================== */
export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'signal' | 'demo' | 'warning';
  className?: string;
}) {
  const toneCls = {
    neutral:
      'text-zinc-600 dark:text-[#A1A1AA] border-[#09090B]/12 dark:border-[#F4F4F2]/14 bg-transparent',
    signal:
      'text-[#2a4306] dark:text-[#B8F34A] border-[#65a30d]/35 dark:border-[#B8F34A]/35 bg-[#B8F34A]/18 dark:bg-[#B8F34A]/10',
    demo:
      'text-amber-800 dark:text-amber-300 border-amber-500/40 bg-amber-500/10',
    warning:
      'text-rose-700 dark:text-rose-300 border-rose-500/40 bg-rose-500/10',
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] border font-mono text-[11px] font-medium whitespace-nowrap shrink-0 ${toneCls} ${className}`}
    >
      {children}
    </span>
  );
}

/* ==================== 6. Surface ==================== */
export function Surface({
  children,
  className = '',
  tone = 'default',
  withCornerMarks = false,
}: {
  children: ReactNode;
  className?: string;
  tone?: 'default' | 'muted' | 'obsidian';
  withCornerMarks?: boolean;
}) {
  const toneCls = {
    default:
      'bg-white dark:bg-[#111114] border border-[#09090B]/10 dark:border-[#F4F4F2]/11 text-[#09090B] dark:text-[#F4F4F2]',
    muted:
      'bg-[#ECECE8]/75 dark:bg-[#18181B] border border-[#09090B]/10 dark:border-[#F4F4F2]/10 text-[#09090B] dark:text-[#F4F4F2]',
    obsidian:
      'bg-[#09090B] text-[#F4F4F2] border border-[#F4F4F2]/12',
  }[tone];

  return (
    <div className={`relative rounded-lg ${toneCls} ${className}`}>
      {withCornerMarks && <CornerMarks />}
      {children}
    </div>
  );
}

/* ==================== 7. MetricCard ==================== */
export function MetricCard({
  label,
  value,
  sublabel,
  provenance,
  accent = false,
  onClick,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  provenance?: string;
  accent?: boolean;
  onClick?: () => void;
}) {
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`relative text-left p-5 rounded-lg bg-white dark:bg-[#111114] border border-[#09090B]/10 dark:border-[#F4F4F2]/11 transition-colors ${
        onClick
          ? 'hover:border-[#09090B]/30 dark:hover:border-[#B8F34A]/50 cursor-pointer'
          : ''
      }`}
    >
      <div className="text-xs font-medium text-zinc-500 dark:text-[#A1A1AA]">
        {label}
      </div>
      <div
        className={`mt-2.5 font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums ${
          accent
            ? 'text-[#09090B] dark:text-[#B8F34A]'
            : 'text-[#09090B] dark:text-[#F4F4F2]'
        }`}
      >
        {value}
      </div>
      {(sublabel || provenance) && (
        <div className="mt-2 pt-2 border-t border-[#09090B]/[0.07] dark:border-[#F4F4F2]/[0.08] flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
          <span className="truncate">{sublabel}</span>
          {provenance && (
            <span className="font-mono shrink-0 text-zinc-400 dark:text-zinc-500">
              {provenance}
            </span>
          )}
        </div>
      )}
    </Wrapper>
  );
}

/* ==================== 8. DataTable ==================== */
export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T, index: number) => ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  emptyState,
  minWidthClass = 'min-w-[640px]',
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  emptyState?: ReactNode;
  minWidthClass?: string;
}) {
  if (rows.length === 0 && emptyState) {
    return <div className="py-10">{emptyState}</div>;
  }

  return (
    <div className="overflow-x-auto">
      <table className={`w-full text-left border-collapse ${minWidthClass}`}>
        <thead>
          <tr className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 text-[11px] font-mono text-zinc-500 dark:text-[#A1A1AA]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`py-2.5 px-3 first:pl-0 last:pr-0 font-medium ${
                  col.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#09090B]/[0.07] dark:divide-[#F4F4F2]/[0.07] text-sm">
          {rows.map((row, idx) => (
            <tr
              key={rowKey(row)}
              onClick={() => onRowClick?.(row)}
              className={`transition-colors ${
                onRowClick
                  ? 'hover:bg-[#09090B]/[0.025] dark:hover:bg-[#F4F4F2]/[0.03] cursor-pointer'
                  : ''
              }`}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`py-3 px-3 first:pl-0 last:pr-0 ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.render(row, idx)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ==================== 9. SearchField ==================== */
export function SearchField({
  value,
  onChange,
  onSubmit,
  placeholder,
  shortcutHint,
  onShortcutClick,
  submitLabel,
  ariaLabel = 'Search',
  className = '',
}: {
  value: string;
  onChange: (val: string) => void;
  onSubmit?: () => void;
  placeholder: string;
  shortcutHint?: string;
  onShortcutClick?: () => void;
  submitLabel?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
      className={`flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-[#111114] border border-[#09090B]/15 dark:border-[#F4F4F2]/15 focus-within:border-[#09090B] dark:focus-within:border-[#B8F34A] transition-colors ${className}`}
    >
      <Search className="w-4 h-4 text-zinc-400 ml-2.5 shrink-0" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="flex-1 min-w-0 py-1.5 bg-transparent text-sm text-[#09090B] dark:text-[#F4F4F2] placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear input"
          className="p-1 text-zinc-400 hover:text-[#09090B] dark:hover:text-[#F4F4F2] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
      {shortcutHint && (
        <button
          type="button"
          onClick={onShortcutClick}
          className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded border border-[#09090B]/12 dark:border-[#F4F4F2]/14 font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2] shrink-0 cursor-pointer"
        >
          <Command className="w-3 h-3" />
          {shortcutHint}
        </button>
      )}
      {submitLabel && (
        <Button type="submit" variant="signal" size="sm">
          {submitLabel}
        </Button>
      )}
    </form>
  );
}

/* ==================== 10. NavigationItem ==================== */
export function NavigationItem({
  icon: Icon,
  label,
  meta,
  active,
  onClick,
}: {
  icon: typeof Search;
  label: string;
  meta?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-[13px] transition-colors whitespace-nowrap cursor-pointer ${
        active
          ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#18181B] dark:text-[#F4F4F2] font-semibold border border-[#09090B] dark:border-[#B8F34A]/45'
          : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2] hover:bg-[#09090B]/[0.04] dark:hover:bg-[#F4F4F2]/[0.05] border border-transparent font-medium'
      }`}
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <Icon
          className={`w-4 h-4 shrink-0 ${
            active
              ? 'text-[#B8F34A]'
              : 'text-zinc-400 dark:text-zinc-500'
          }`}
        />
        <span className="truncate">{label}</span>
      </span>
      {meta && (
        <span
          className={`font-mono text-[10px] tabular-nums shrink-0 ${
            active ? 'text-[#B8F34A]' : 'text-zinc-400 dark:text-zinc-500'
          }`}
        >
          {meta}
        </span>
      )}
    </button>
  );
}

/* ==================== 11. ProductPreview ==================== */
/**
 * Attio/Linear-style framed live product preview shell with crisp chrome bar and corner registration marks.
 */
export function ProductPreview({
  title,
  meta,
  action,
  children,
  className = '',
}: {
  title: string;
  meta?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative rounded-lg overflow-hidden bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 ${className}`}
    >
      <div className="px-4 py-2.5 border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-[#F4F4F2]/60 dark:bg-[#18181B]/70 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-mono text-xs font-medium text-[#09090B] dark:text-[#F4F4F2] truncate">
            {title}
          </span>
          {meta && (
            <span className="hidden sm:inline font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA] truncate">
              · {meta}
            </span>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}

/* ==================== 12. MotionReveal ==================== */
export function MotionReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.4, delay, ease: SETTLE_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ==================== 13. SpotlightCard ==================== */
/**
 * Restrained pointer-reactive surface inspired by Linear & Vercel.
 * Uses subtle optical sheen without neon slop or nested card borders.
 */
export function SpotlightCard({
  children,
  className = '',
  onClick,
  asButton = false,
  withCornerMarks = false,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  asButton?: boolean;
  withCornerMarks?: boolean;
}) {
  const prefersReduced = useReducedMotion();
  const [pointer, setPointer] = useState({ x: 0, y: 0, active: false });

  const handleMove = (e: MouseEvent<HTMLElement>) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setPointer({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  const handleLeave = () => setPointer((p) => ({ ...p, active: false }));

  const baseCls = `relative overflow-hidden rounded-lg bg-white dark:bg-[#111114] border border-[#09090B]/10 dark:border-[#F4F4F2]/11 transition-colors duration-200 hover:border-[#09090B]/25 dark:hover:border-[#F4F4F2]/25 ${className}`;

  const sheen = !prefersReduced ? (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 transition-opacity duration-200"
      style={{
        opacity: pointer.active ? 1 : 0,
        background: `radial-gradient(320px circle at ${pointer.x}px ${pointer.y}px, rgba(184, 243, 74, 0.11), transparent 68%)`,
      }}
    />
  ) : null;

  if (asButton) {
    return (
      <button
        type="button"
        onClick={onClick}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        className={`text-left w-full cursor-pointer ${baseCls}`}
      >
        {sheen}
        {withCornerMarks && <CornerMarks />}
        <div className="relative z-10 h-full">{children}</div>
      </button>
    );
  }

  return (
    <div
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={baseCls}
    >
      {sheen}
      {withCornerMarks && <CornerMarks />}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/* ==================== 14. SkeletonBlock (Loading States) ==================== */
export function SkeletonBlock({ className = 'h-10 w-full' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-md bg-[#09090B]/[0.07] dark:bg-[#F4F4F2]/[0.08] animate-pulse ${className}`}
    />
  );
}
