import { cn } from '@/lib/utils'
import { Container, PrimaryButton } from './ui'

/** "Know a story that made a difference?" Soft band (inner pages) or plain (homepage, with newsletter beside it). */
export default function SubmitCta({ tinted = true, className }: { tinted?: boolean; className?: string }) {
  return (
    <section className={cn(tinted && 'bg-[#F5F4F1]', className)}>
      <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-end gap-10 py-[72px]">
        <div className="flex flex-col gap-3">
          <h2 className="m-0 font-serif text-[30px] font-semibold sm:text-[34px]">Know a story that made a difference?</h2>
          <p className="m-0 text-[18px] leading-[1.6] text-[#404040]">
            Nominate reporting that put something on the record, or changed something afterward.
          </p>
        </div>
        <div>
          <PrimaryButton to="/submit" accent>
            Submit a story
          </PrimaryButton>
        </div>
      </Container>
    </section>
  )
}
