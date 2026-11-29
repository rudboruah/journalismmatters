import { Children, type ReactNode } from 'react'
import { motion, type Variants } from 'framer-motion'
import { cn } from '@/lib/utils'

const ease = [0.16, 1, 0.3, 1] as const

const pageItem: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease },
  },
}

/**
 * Scroll-into-view fade/rise for page body sections.
 * Use `PageIntro` for above-the-fold heroes so every route enters the same way.
 */
export default function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16, margin: '0px 0px -6% 0px' }}
      transition={{ duration: 0.65, ease, delay }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Shared page-hero entrance used on Home, Map, Video, and other public pages.
 * Staggers eyebrow → title → lede so the headline eases in the same way everywhere.
 */
export function PageIntro({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <motion.div
      className={cn('flex flex-col gap-6', className)}
      initial="hidden"
      animate="show"
      variants={{
        hidden: {},
        show: {
          transition: { staggerChildren: 0.09, delayChildren: 0.05 },
        },
      }}
    >
      {Children.map(children, (child) =>
        child == null ? null : (
          <motion.div variants={pageItem} className="min-w-0">
            {child}
          </motion.div>
        ),
      )}
    </motion.div>
  )
}
