type MilestoneKind =
  | 'investigation'
  | 'publication'
  | 'pressure'
  | 'response'
  | 'outcome'
  | 'follow_up'

type Milestone = {
  date: string
  label: string
  note: string
  kind: MilestoneKind
  source?: string
}

const KIND_LABEL: Record<MilestoneKind, string> = {
  investigation: 'Investigation',
  publication: 'Publication',
  pressure: 'Pressure',
  response: 'Official response',
  outcome: 'Direct impact',
  follow_up: 'Follow-up',
}

/** Mock journey for one published story so editors can judge the look. */
const MOCK_BY_SLUG: Record<string, Milestone[]> = {
  'congo-called-off-its-oil-and-gas-auction-after-reporting-exposed-backroom-deals': [
    {
      date: 'Early 2024',
      kind: 'investigation',
      label: 'Reporting begins on the oil-and-gas auction',
      note: 'TBIJ, with Pulitzer Center support, starts examining preferential treatment in the Congolese licensing process and blocks overlapping peatlands and conservation areas.',
      source: 'Mock milestone',
    },
    {
      date: '14 Oct 2024',
      kind: 'publication',
      label: 'The investigation is published',
      note: 'The Bureau publishes findings on irregularities in the auction, including an award to a bidder with no evident sector experience.',
      source: 'Mock milestone',
    },
    {
      date: 'Oct 2024',
      kind: 'pressure',
      label: 'A major bidder withdraws',
      note: 'Under the scrutiny that follows the revelations, a significant bidder pulls out of the process.',
      source: 'Mock milestone',
    },
    {
      date: 'Oct 2024',
      kind: 'outcome',
      label: 'The government cancels the auction',
      note: 'Officials call off the sale of 27 oil blocks — the direct policy reversal the impact case turns on.',
      source: 'Mock milestone',
    },
    {
      date: 'After cancellation',
      kind: 'follow_up',
      label: 'A relaunch with reforms is pledged',
      note: 'The government says the auction will return with changes, including the possible redrawing of blocks that overlapped protected areas. Terms were not settled at the time of reporting.',
      source: 'Mock milestone',
    },
  ],
}

export function impactJourneyForSlug(slug: string): Milestone[] | null {
  return MOCK_BY_SLUG[slug] ?? null
}

export default function ImpactJourneyTimeline({ slug }: { slug: string }) {
  const milestones = impactJourneyForSlug(slug)
  if (!milestones?.length) return null

  return (
    <section className="flex flex-col gap-6" aria-labelledby="impact-journey-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#B23A1E]">
            Mock preview
          </p>
          <h2 id="impact-journey-heading" className="m-0 font-serif text-[30px] font-semibold">
            The journey to impact
          </h2>
          <p className="m-0 max-w-[42rem] text-[16px] leading-[1.55] text-[#595959]">
            A dated path from first documentation to the direct outcome. This section is mock data for
            design review only.
          </p>
        </div>
      </div>

      <ol className="m-0 list-none p-0">
        {milestones.map((item, index) => {
          const last = index === milestones.length - 1
          const isOutcome = item.kind === 'outcome'
          return (
            <li key={`${item.date}-${item.label}`} className="relative grid grid-cols-[4.75rem_1.25rem_minmax(0,1fr)] gap-x-4">
              <time className="pt-1 text-right text-[13px] font-semibold uppercase tracking-[0.06em] text-[#595959]">
                {item.date}
              </time>
              <div className="relative flex justify-center" aria-hidden>
                {!last && (
                  <span className="absolute top-3 bottom-0 w-px bg-[#D6D3CD]" />
                )}
                <span
                  className={
                    isOutcome
                      ? 'relative z-[1] mt-1.5 size-3 rounded-full bg-[#B23A1E] ring-[3px] ring-[#B23A1E]/20'
                      : 'relative z-[1] mt-1.5 size-2.5 rounded-full border-2 border-[#1A1A1A] bg-[#FAFAF8]'
                  }
                />
              </div>
              <div className={last ? 'pb-0 pt-0.5' : 'pb-8 pt-0.5'}>
                <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B23A1E]">
                  {KIND_LABEL[item.kind]}
                </p>
                <p
                  className={
                    isOutcome
                      ? 'm-0 mt-1.5 font-serif text-[22px] leading-snug text-[#1A1A1A]'
                      : 'm-0 mt-1.5 font-serif text-[20px] leading-snug text-[#1A1A1A]'
                  }
                >
                  {item.label}
                </p>
                <p className="m-0 mt-2 text-[16px] leading-[1.6] text-[#404040]">{item.note}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
