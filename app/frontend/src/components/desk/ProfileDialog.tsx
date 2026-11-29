import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Camera, Loader2, Trash2 } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useDesk } from '@/components/desk/desk-context'
import { fileToAvatarDataUrl } from '@/lib/avatar'
import { api, EDITORIAL_SEAL_ROLES, type EditorialSealRole } from '@/lib/api'
import { initials } from '@/lib/utils'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ProfileDialog({ open, onOpenChange }: Props) {
  const { user, refreshUser } = useDesk()
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [editorialTitle, setEditorialTitle] = useState<EditorialSealRole | ''>(
    (user.editorial_title as EditorialSealRole) || '',
  )
  const [password, setPassword] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [preview, setPreview] = useState<string | null>(user.avatar_url ?? null)
  const [avatarDirty, setAvatarDirty] = useState(false)
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName(user.name)
    setEmail(user.email)
    setEditorialTitle((user.editorial_title as EditorialSealRole) || '')
    setPassword('')
    setCurrentPassword('')
    setPreview(user.avatar_url ?? null)
    setAvatarDirty(false)
    setRemoveAvatar(false)
    setError(null)
  }, [open, user])

  async function onPickAvatar(file: File | null) {
    if (!file) return
    setError(null)
    try {
      const dataUrl = await fileToAvatarDataUrl(file)
      setPreview(dataUrl)
      setAvatarDirty(true)
      setRemoveAvatar(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image')
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (password && !currentPassword) {
      setError('Enter your current password to set a new one')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await api.updateProfile({
        name: name.trim(),
        email: email.trim(),
        editorial_title: editorialTitle,
        ...(password
          ? { password, current_password: currentPassword }
          : {}),
        ...(avatarDirty && preview?.startsWith('data:') ? { avatar_data_url: preview } : {}),
        ...(removeAvatar ? { avatar_data_url: null } : {}),
      })
      await refreshUser()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Your profile</DialogTitle>
          <DialogDescription>
            Update your name, email, photo, and editorial seal title. Desk role changes require an admin.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-5">
          <div className="flex items-start gap-4">
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
              {preview && !removeAvatar ? (
                <img
                  src={preview}
                  alt=""
                  className="max-h-20 max-w-20 object-contain"
                />
              ) : (
                <Avatar className="size-12">
                  <AvatarFallback className="text-sm">{initials(name)}</AvatarFallback>
                </Avatar>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => void onPickAvatar(e.target.files?.[0] ?? null)}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Camera className="size-3.5" />
                Change photo
              </Button>
              {(preview || (user.avatar_url && !removeAvatar)) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setPreview(null)
                    setRemoveAvatar(true)
                    setAvatarDirty(false)
                  }}
                >
                  <Trash2 className="size-3.5" />
                  Remove
                </Button>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="profile-name">Name</Label>
              <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-email">Email</Label>
              <Input
                id="profile-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Editorial title</Label>
              <Select
                value={editorialTitle || 'none'}
                onValueChange={(v) => setEditorialTitle(v === 'none' ? '' : (v as EditorialSealRole))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {EDITORIAL_SEAL_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[12px] text-muted-foreground">
                Used when sealing editorial verification on submissions.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-current">Current password</Label>
              <Input
                id="profile-current"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Required to change password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-new">New password</Label>
              <Input
                id="profile-new"
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              Save profile
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
