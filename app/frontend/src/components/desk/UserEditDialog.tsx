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
import { fileToAvatarDataUrl } from '@/lib/avatar'
import {
  EDITORIAL_SEAL_ROLES,
  type AdminUser,
  type EditorialSealRole,
  type UserRole,
} from '@/lib/api'
import { initials } from '@/lib/utils'

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  editor: 'Editor',
  contributor: 'Contributor',
}

export interface UserEditValues {
  name: string
  email: string
  role: UserRole
  editorial_title: EditorialSealRole | ''
  password?: string
  active: boolean
  avatar_data_url?: string | null
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: AdminUser | null
  /** When creating, pass null user and isCreate */
  mode: 'create' | 'edit'
  lockingSelf?: boolean
  busy?: boolean
  error?: string | null
  onSubmit: (values: UserEditValues) => Promise<void> | void
}

export function UserEditDialog({
  open,
  onOpenChange,
  user,
  mode,
  lockingSelf,
  busy,
  error,
  onSubmit,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<UserRole>('editor')
  const [editorialTitle, setEditorialTitle] = useState<EditorialSealRole | ''>('')
  const [password, setPassword] = useState('')
  const [active, setActive] = useState(true)
  const [preview, setPreview] = useState<string | null>(null)
  const [avatarDirty, setAvatarDirty] = useState(false)
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setLocalError(null)
    setPassword('')
    setAvatarDirty(false)
    setRemoveAvatar(false)
    if (mode === 'edit' && user) {
      setName(user.name)
      setEmail(user.email)
      setRole(user.role)
      setEditorialTitle((user.editorial_title as EditorialSealRole) || '')
      setActive(user.active)
      setPreview(user.avatar_url)
    } else {
      setName('')
      setEmail('')
      setRole('editor')
      setEditorialTitle('')
      setActive(true)
      setPreview(null)
    }
  }, [open, mode, user])

  async function onPickAvatar(file: File | null) {
    if (!file) return
    setLocalError(null)
    try {
      const dataUrl = await fileToAvatarDataUrl(file)
      setPreview(dataUrl)
      setAvatarDirty(true)
      setRemoveAvatar(false)
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not process image')
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const values: UserEditValues = {
      name: name.trim(),
      email: email.trim(),
      role,
      editorial_title: editorialTitle,
      active,
    }
    if (password) values.password = password
    if (mode === 'create' && !password) {
      setLocalError('Password is required for new users')
      return
    }
    if (avatarDirty && preview?.startsWith('data:')) values.avatar_data_url = preview
    if (removeAvatar) values.avatar_data_url = null
    await onSubmit(values)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? 'Add desk user' : 'Edit profile'}</DialogTitle>
          <DialogDescription>
            Update identity, desk role, editorial seal title, and photo. Editorial titles appear on verification seals.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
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
                  <AvatarFallback className="text-sm">{initials(name || 'User')}</AvatarFallback>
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
                Upload photo
              </Button>
              {(preview || (user?.avatar_url && !removeAvatar)) && (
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
            <div className="space-y-2 sm:col-span-1">
              <Label htmlFor="edit-name">Name</Label>
              <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
            </div>
            <div className="space-y-2 sm:col-span-1">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                maxLength={254}
              />
            </div>
            <div className="space-y-2">
              <Label>Desk role</Label>
              <Select value={role} disabled={lockingSelf} onValueChange={(v) => setRole(v as UserRole)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Editorial title</Label>
              <Select
                value={editorialTitle || 'none'}
                onValueChange={(v) => setEditorialTitle(v === 'none' ? '' : (v as EditorialSealRole))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="None" />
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
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="edit-password">
                {mode === 'create' ? 'Password' : 'New password (optional)'}
              </Label>
              <Input
                id="edit-password"
                type="password"
                minLength={mode === 'create' ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required={mode === 'create'}
                placeholder={mode === 'edit' ? 'Leave blank to keep current' : undefined}
              />
            </div>
            {mode === 'edit' && (
              <div className="sm:col-span-2">
                <label className="flex items-center gap-2 text-[13px]">
                  <input
                    type="checkbox"
                    checked={active}
                    disabled={lockingSelf}
                    onChange={(e) => setActive(e.target.checked)}
                    className="size-4 accent-foreground"
                  />
                  Account active
                </label>
              </div>
            )}
          </div>

          {(localError || error) && (
            <p role="alert" className="text-sm text-destructive">
              {localError || error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              {mode === 'create' ? 'Create user' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
