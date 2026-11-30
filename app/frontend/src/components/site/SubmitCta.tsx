import { cn } from '@/lib/utils'
import { Container, PrimaryButton } from './ui'

/** "Know a story that made a difference?" Soft band (inner pages) or plain (homepage, with newsletter beside it). */
export default function SubmitCta({ tinted = true, className }: { tinted?: boolean; className?: string }) {
  return (
    <section className={cn(tinted && 'bg-[#F5F4F1]', className)}>
      <Container className="grid grid-cols-1 items-end gap-8 py-14 sm:gap-10 sm:py-[72px] md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex flex-col gap-3">
          <h2 className="m-0 font-serif text-[28px] font-semibold sm:text-[34px]">Know a story that made a difference?</h2>
          <p className="m-0 text-[17px] leading-[1.6] text-[#404040] sm:text-[18px]">
            Nominate reporting that put something on the record, or changed something afterward.
          </p>
        </div>
        <div className="w-full md:w-auto">
          <PrimaryButton to="/submit" accent className="w-full md:w-auto">
            Submit a story
          </PrimaryButton>
        </div>
      </Container>
    </section>
  )
}
