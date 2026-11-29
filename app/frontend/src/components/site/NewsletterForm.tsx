import { useId, useState, type FormEvent } from 'react'
import { publicApi } from '@/lib/api'

export default function NewsletterForm() {
  const id = useId()
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setState('sending')
    try {
      await publicApi.subscribe(email)
      setState('done')
      setEmail('')
    } catch (err) {
      setState('error')
      setMessage(err instanceof Error ? err.message : 'Something went wrong')
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-[10px]">
      <label htmlFor={id} className="text-[15px] font-semibold">
        Get new impact stories by email
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id={id}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="min-h-12 min-w-0 flex-[1_1_240px] rounded-[4px] border border-[#8C8C8C] bg-white px-[14px] text-[16px]"
        />
        <button
          type="submit"
          disabled={state === 'sending'}
          className="min-h-12 cursor-pointer rounded-[4px] border-0 bg-[#1A1A1A] px-[22px] font-medium text-white disabled:opacity-60"
        >
          {state === 'sending' ? 'Subscribing…' : 'Subscribe'}
        </button>
      </div>
      <p role="status" className="m-0 min-h-[1.25rem] text-[14px] text-[#595959]">
        {state === 'done' && 'Thank you. You are subscribed.'}
        {state === 'error' && <span className="text-[#B23A1E]">{message}</span>}
      </p>
    </form>
  )
}
