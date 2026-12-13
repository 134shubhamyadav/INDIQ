import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';

interface FadeInProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  immediate?: boolean;
}

export function FadeIn({
  children,
  delay = 0,
  y = 24,
  className = '',
  immediate = false,
}: FadeInProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  if (immediate) {
    return (
      <motion.div
        initial={{ opacity: 0, y }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface MagnetProps {
  children: ReactNode;
  padding?: number;
  strength?: number;
  className?: string;
  disabled?: boolean;
}

export function Magnet({
  children,
  padding = 90,
  strength = 4,
  className = '',
  disabled = false,
}: MagnetProps) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0, active: false });

  useEffect(() => {
    if (disabled || prefersReduced) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;

      if (Math.abs(dx) < rect.width / 2 + padding && Math.abs(dy) < rect.height / 2 + padding) {
        const clampedX = Math.max(-24, Math.min(24, dx / strength));
        const clampedY = Math.max(-24, Math.min(24, dy / strength));
        setOffset({ x: clampedX, y: clampedY, active: true });
      } else {
        setOffset((prev) => (prev.active ? { x: 0, y: 0, active: false } : prev));
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [disabled, padding, prefersReduced, strength]);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition: offset.active
          ? 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)'
          : 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: offset.active ? 'transform' : 'auto',
      }}
    >
      {children}
    </div>
  );
}

interface ScrollWordProps {
  word: string;
  start: number;
  end: number;
  progress: MotionValue<number>;
}

function ScrollWord({ word, start, end, progress }: ScrollWordProps) {
  const opacity = useTransform(progress, [start, end], [0.22, 1]);
  return (
    <motion.span style={{ opacity }} className="inline-block mr-[0.28em]">
      {word}
    </motion.span>
  );
}

interface AnimatedTextProps {
  text: string;
  className?: string;
}

export function AnimatedText({ text, className = '' }: AnimatedTextProps) {
  const prefersReduced = useReducedMotion();
  const containerRef = useRef<HTMLParagraphElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.88', 'end 0.45'],
  });

  const words = text.split(' ');

  if (prefersReduced) {
    return <p className={className}>{text}</p>;
  }

  return (
    <p ref={containerRef} className={className}>
      {words.map((word, idx) => {
        const start = idx / words.length;
        const end = Math.min(1, start + 1 / words.length + 0.08);
        return (
          <ScrollWord
            key={`${word}-${idx}`}
            word={word}
            start={start}
            end={end}
            progress={scrollYProgress}
          />
        );
      })}
    </p>
  );
}

interface MagneticCtaButtonProps {
  label: string;
  onClick: () => void;
  variant?: 'signal' | 'light' | 'dark';
  className?: string;
}

export function MagneticCtaButton({
  label,
  onClick,
  variant = 'signal',
  className = '',
}: MagneticCtaButtonProps) {
  const styles =
    variant === 'signal'
      ? 'bg-[#B8F34A] text-[#09090B] hover:bg-[#c8fa6b]'
      : variant === 'light'
        ? 'bg-[#F4F4F2] text-[#09090B] hover:bg-white'
        : 'bg-[#09090B] text-[#F4F4F2] hover:bg-zinc-800';

  return (
    <Magnet padding={48} strength={5} className="inline-block">
      <button
        type="button"
        onClick={onClick}
        className={`group inline-flex items-center gap-2.5 px-6 sm:px-7 py-3.5 rounded-full font-kinetic font-bold uppercase tracking-wider text-xs sm:text-sm transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap cursor-pointer ${styles} ${className}`}
      >
        <span>{label}</span>
        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-black/10 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
          <ArrowUpRight className="w-3.5 h-3.5" />
        </span>
      </button>
    </Magnet>
  );
}

interface OutlinePillButtonProps {
  label: string;
  onClick: () => void;
  tone?: 'dark' | 'light';
  className?: string;
}

export function OutlinePillButton({
  label,
  onClick,
  tone = 'dark',
  className = '',
}: OutlinePillButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group inline-flex items-center gap-2 px-5 py-2.5 rounded-full border font-kinetic font-semibold uppercase tracking-wider text-xs transition-all duration-200 whitespace-nowrap cursor-pointer ${
        tone === 'dark'
          ? 'border-[#D7E2EA]/35 text-[#D7E2EA] hover:border-[#B8F34A] hover:bg-[#B8F34A] hover:text-[#09090B]'
          : 'border-[#09090B]/25 text-[#09090B] hover:border-[#09090B] hover:bg-[#09090B] hover:text-[#F4F4F2]'
      } ${className}`}
    >
      <span>{label}</span>
      <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </button>
  );
}
