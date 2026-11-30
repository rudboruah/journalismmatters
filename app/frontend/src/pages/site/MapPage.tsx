import { lazy, Suspense } from 'react'
import SubmitCta from '@/components/site/SubmitCta'
import { useFetch } from '@/hooks/use-fetch'
import { publicApi } from '@/lib/api'

const StoriesGlobe = lazy(() => import('@/components/site/StoriesGlobe'))

export default function MapPage() {
  const { data, error } = useFetch((s) => publicApi.stories({}, s), [])
  const stories = data?.stories ?? []

  return (
    <>
      <section className="relative w-full bg-white">
        {error && (
          <p
            role="alert"
            className="absolute left-1/2 top-6 z-20 -translate-x-1/2 rounded-md border border-[#E5E5E5] bg-white px-4 py-2 text-[13px] text-[#B23A1E] shadow-sm"
          >
            {error}
          </p>
        )}
        <Suspense
          fallback={
            <div className="flex min-h-[72vh] items-center justify-center bg-white text-[14px] text-[#595959] sm:min-h-[78vh]">
              Loading globe…
            </div>
          }
        >
          <StoriesGlobe
            stories={stories}
            className="h-[72vh] min-h-[520px] w-full sm:h-[78vh] lg:h-[min(82vh,860px)]"
          />
        </Suspense>
      </section>
      <SubmitCta />
    </>
  )
}
