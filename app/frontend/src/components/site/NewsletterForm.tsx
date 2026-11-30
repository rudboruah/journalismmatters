import { useId, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
    <form onSubmit={onSubmit} className="flex flex-col gap-2.5">
      <Label htmlFor={id} className="text-[15px] font-semibold text-foreground">
        Get new impact stories by email
      </Label>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Input
          id={id}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="h-12 min-w-0 flex-[1_1_240px] rounded-[4px] border-[#8C8C8C] bg-white text-[16px] shadow-none"
        />
        <Button
          type="submit"
          disabled={state === 'sending'}
          size="lg"
          className="h-12 rounded-[4px] sm:w-auto"
        >
          {state === 'sending' ? <Loader2 className="animate-spin" /> : null}
          {state === 'sending' ? 'Subscribing…' : 'Subscribe'}
        </Button>
      </div>
      <p role="status" className="m-0 min-h-[1.25rem] text-[14px] text-muted-foreground">
        {state === 'done' && 'Thank you. You are subscribed.'}
        {state === 'error' && <span className="text-[#B23A1E]">{message}</span>}
      </p>
    </form>
  )
}
