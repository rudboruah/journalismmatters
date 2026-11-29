import type { ElementType, HTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export const ACCENT = '#B23A1E'

/** Max-width 1240px content column with the design's 32px gutters. */
export function Container({
  className,
  as: Tag = 'div',
  ...props
}: HTMLAttributes<HTMLElement> & { as?: ElementType }) {
  return <Tag className={cn('mx-auto w-full max-w-[1240px] px-5 sm:px-8', className)} {...props} />
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('m-0 text-[13px] font-semibold uppercase tracking-[0.12em] text-[#B23A1E]', className)}>
      {children}
    </p>
  )
}

export function PageH1({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1
      className={cn(
        'm-0 max-w-[960px] font-serif text-[40px] font-normal leading-[1.05] tracking-[-0.02em] sm:text-[52px] lg:text-[60px]',
        className,
      )}
    >
      {children}
    </h1>
  )
}

export function Lede({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('m-0 max-w-[760px] text-[21px] leading-[1.55] text-[#404040]', className)}>{children}</p>
}

export function SectionTitle({
  children,
  className,
  as: Tag = 'h2',
}: {
  children: ReactNode
  className?: string
  as?: ElementType
}) {
  return <Tag className={cn('m-0 font-serif text-[30px] font-semibold sm:text-[36px]', className)}>{children}</Tag>
}

export function TextLink({
  to,
  href,
  children,
  className,
}: {
  to?: string
  href?: string
  children: ReactNode
  className?: string
}) {
  const cls = cn('font-medium underline underline-offset-2', className)
  if (to) {
    return (
      <Link to={to} className={cls}>
        {children}
      </Link>
    )
  }
  return (
    <a href={href} className={cls} target={href?.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
      {children}
    </a>
  )
}

export function PrimaryButton({
  to,
  children,
  className,
  accent,
}: {
  to: string
  children: ReactNode
  className?: string
  accent?: boolean
}) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-block rounded-[4px] px-[22px] py-[14px] font-medium text-white no-underline',
        accent ? 'bg-[#B23A1E]' : 'bg-[#1A1A1A]',
        className,
      )}
    >
      {children}
    </Link>
  )
}

export function OutlineButton({
  to,
  href,
  children,
  className,
}: {
  to?: string
  href?: string
  children: ReactNode
  className?: string
}) {
  const cls = cn('inline-block rounded-[4px] border border-[#1A1A1A] px-[22px] py-[13px] font-medium no-underline', className)
  if (to)
    return (
      <Link to={to} className={cls}>
        {children}
      </Link>
    )
  return (
    <a href={href} className={cls} target="_blank" rel="noreferrer">
      {children}
    </a>
  )
}

export function LoadingLine({ label = 'Loading…' }: { label?: string }) {
  return (
    <p role="status" className="m-0 py-16 text-[15px] text-[#595959]">
      {label}
    </p>
  )
}

export function ErrorLine({ message }: { message: string }) {
  return (
    <p role="alert" className="m-0 py-16 text-[15px] text-[#B23A1E]">
      {message}
    </p>
  )
}
