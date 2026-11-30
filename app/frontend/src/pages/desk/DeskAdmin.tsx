import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { FileText, Loader2, Pencil, Plus, RotateCcw, Save, Shield, Trash2, UserPlus } from 'lucide-react'
import { PageHeader } from '@/components/desk/PageHeader'
import { useDesk } from '@/components/desk/desk-context'
import { UserEditDialog, type UserEditValues } from '@/components/desk/UserEditDialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useFetch } from '@/hooks/use-fetch'
import {
  api,
  ApiError,
  type AdminPromptSummary,
  type AdminUser,
  type DeskPageKey,
  type UserRole,
} from '@/lib/api'
import { cn, initials } from '@/lib/utils'

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  editor: 'Editor',
  contributor: 'Contributor',
}

function PromptsTab() {
  const promptsQuery = useFetch((s) => api.adminPrompts(s), [])
  const prompts = promptsQuery.data?.prompts ?? []
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const selected = useMemo(
    () => prompts.find((p) => p.key === selectedKey) ?? prompts[0] ?? null,
    [prompts, selectedKey],
  )

  useEffect(() => {
    if (!selectedKey && prompts[0]) setSelectedKey(prompts[0].key)
  }, [prompts, selectedKey])

  useEffect(() => {
    if (selected) setDraft(selected.body)
  }, [selected?.key, selected?.body])

  const grouped = useMemo(() => {
    const map = new Map<string, AdminPromptSummary[]>()
    for (const p of prompts) {
      const list = map.get(p.category) ?? []
      list.push(p)
      map.set(p.category, list)
    }
    return [...map.entries()]
  }, [prompts])

  const dirtyEditor = selected ? draft !== selected.body : false

  async function save() {
    if (!selected) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const { prompt } = await api.saveAdminPrompt(selected.key, draft)
      setMessage('Saved. New research / AI runs will use this text.')
      setDraft(prompt.body)
      promptsQuery.reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save prompt')
    } finally {
      setBusy(false)
    }
  }

  async function resetToFile() {
    if (!selected) return
    if (!window.confirm(`Reset “${selected.label}” to the on-disk default?`)) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const { prompt } = await api.resetAdminPrompt(selected.key)
      setDraft(prompt.body)
      setMessage('Restored from file default.')
      promptsQuery.reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset prompt')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-serif text-xl font-medium">
          <FileText className="size-4" strokeWidth={1.6} />
          LLM prompts
        </CardTitle>
        <CardDescription className="mt-1.5">
          Live copies live in SQLite so you can edit without redeploying. Files under{' '}
          <code className="text-[12px]">app/api/prompts/</code> remain the defaults for reset and new
          installs.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {promptsQuery.loading && !prompts.length ? (
          <p className="text-sm text-muted-foreground">Loading prompts…</p>
        ) : promptsQuery.error && !prompts.length ? (
          <p className="text-sm text-destructive">{promptsQuery.error}</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(14rem,18rem)_minmax(0,1fr)]">
            <div className="space-y-4">
              {grouped.map(([category, items]) => (
                <div key={category}>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    {category}
                  </p>
                  <ul className="space-y-1">
                    {items.map((p) => {
                      const active = p.key === selected?.key
                      return (
                        <li key={p.key}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedKey(p.key)
                              setMessage(null)
                              setError(null)
                            }}
                            className={cn(
                              'flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-[13px] transition-colors',
                              active
                                ? 'border-ink-800 bg-ink-900 text-ink-100'
                                : 'border-border bg-card hover:bg-muted/40',
                            )}
                          >
                            <span className="truncate font-medium">{p.label}</span>
                            {p.dirty && (
                              <Badge
                                variant="outline"
                                className={cn(
                                  'shrink-0 text-[10px]',
                                  active && 'border-ink-100/40 text-ink-100',
                                )}
                              >
                                Edited
                              </Badge>
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>

            {selected && (
              <div className="min-w-0 space-y-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-lg font-medium">
                      {selected.category} · {selected.label}
                    </h3>
                    {selected.dirty && <Badge variant="secondary">Differs from file</Badge>}
                  </div>
                  {selected.description && (
                    <p className="mt-1 text-[13px] text-muted-foreground">{selected.description}</p>
                  )}
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">{selected.key}</p>
                </div>

                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  spellCheck={false}
                  className="min-h-[28rem] resize-y font-mono text-[12.5px] leading-relaxed"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" disabled={busy || !dirtyEditor} onClick={save}>
                    {busy ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                    Save prompt
                  </Button>
                  <Button type="button" variant="outline" disabled={busy} onClick={resetToFile}>
                    <RotateCcw className="size-4" />
                    Reset to file
                  </Button>
                  {selected.updated_by_name && (
                    <p className="text-[12px] text-muted-foreground">
                      Last saved by {selected.updated_by_name}
                      {selected.updated_at ? ` · ${selected.updated_at}` : ''}
                    </p>
                  )}
                </div>
                {message && <p className="text-sm text-muted-foreground">{message}</p>}
                {error && <p className="text-sm text-destructive">{error}</p>}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default function DeskAdmin() {
  const { user: me, permissions, refreshUser } = useDesk()
  const usersQuery = useFetch((s) => api.adminUsers(s), [])
  const accessQuery = useFetch((s) => api.accessMatrix(s), [])

  const [createOpen, setCreateOpen] = useState(false)
  const [editUser, setEditUser] = useState<AdminUser | null>(null)
  const [dialogBusy, setDialogBusy] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [accessDraft, setAccessDraft] = useState<Record<UserRole, DeskPageKey[]> | null>(null)
  const [savingAccess, setSavingAccess] = useState(false)
  const [accessMessage, setAccessMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    if (accessQuery.data) setAccessDraft(accessQuery.data.access)
  }, [accessQuery.data])

  const users = usersQuery.data?.users ?? []
  const pages = accessQuery.data?.pages ?? []

  const accessDirty = useMemo(() => {
    if (!accessDraft || !accessQuery.data) return false
    return (['editor', 'contributor'] as UserRole[]).some((role) => {
      const a = [...(accessDraft[role] ?? [])].sort().join(',')
      const b = [...(accessQuery.data!.access[role] ?? [])].sort().join(',')
      return a !== b
    })
  }, [accessDraft, accessQuery.data])

  async function onCreate(values: UserEditValues) {
    setDialogBusy(true)
    setDialogError(null)
    try {
      await api.createAdminUser({
        name: values.name,
        email: values.email,
        password: values.password!,
        role: values.role,
        editorial_title: values.editorial_title,
        active: values.active,
        ...(values.avatar_data_url && values.avatar_data_url.startsWith('data:')
          ? { avatar_data_url: values.avatar_data_url }
          : {}),
      })
      setCreateOpen(false)
      usersQuery.reload()
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : 'Could not create user')
    } finally {
      setDialogBusy(false)
    }
  }

  async function onEdit(values: UserEditValues) {
    if (!editUser) return
    setDialogBusy(true)
    setDialogError(null)
    try {
      await api.patchAdminUser(editUser.id, {
        name: values.name,
        email: values.email,
        role: values.role,
        editorial_title: values.editorial_title,
        active: values.active,
        ...(values.password ? { password: values.password } : {}),
        ...(values.avatar_data_url !== undefined ? { avatar_data_url: values.avatar_data_url } : {}),
      })
      setEditUser(null)
      usersQuery.reload()
      if (editUser.id === me.id) refreshUser()
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : 'Could not update user')
    } finally {
      setDialogBusy(false)
    }
  }

  async function patchUser(id: number, patch: Parameters<typeof api.patchAdminUser>[1]) {
    setBusyId(id)
    setActionError(null)
    try {
      await api.patchAdminUser(id, patch)
      usersQuery.reload()
      if (id === me.id) refreshUser()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Update failed')
    } finally {
      setBusyId(null)
    }
  }

  async function removeUser(user: AdminUser) {
    if (user.id === me.id) return
    if (!window.confirm(`Delete ${user.name}? This cannot be undone.`)) return
    setBusyId(user.id)
    setActionError(null)
    try {
      await api.deleteAdminUser(user.id)
      usersQuery.reload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Delete failed')
    } finally {
      setBusyId(null)
    }
  }

  function toggleAccess(role: UserRole, page: DeskPageKey) {
    if (role === 'admin' || page === 'admin') return
    setAccessDraft((prev) => {
      if (!prev) return prev
      const current = new Set(prev[role] ?? [])
      if (current.has(page)) current.delete(page)
      else current.add(page)
      return { ...prev, [role]: [...current] }
    })
    setAccessMessage(null)
  }

  async function saveAccess() {
    if (!accessDraft || savingAccess) return
    setSavingAccess(true)
    setAccessMessage(null)
    try {
      const next = await api.saveAccessMatrix({
        editor: accessDraft.editor,
        contributor: accessDraft.contributor,
      })
      setAccessDraft(next.access)
      setAccessMessage('Access matrix saved.')
      accessQuery.reload()
    } catch (err) {
      setAccessMessage(err instanceof ApiError ? err.message : 'Could not save access matrix')
    } finally {
      setSavingAccess(false)
    }
  }

  async function resetAccess() {
    if (!window.confirm('Reset role access to the default Journalism Matters matrix?')) return
    setSavingAccess(true)
    try {
      const next = await api.resetAccessMatrix()
      setAccessDraft(next.access)
      setAccessMessage('Defaults restored.')
      accessQuery.reload()
    } catch (err) {
      setAccessMessage(err instanceof Error ? err.message : 'Reset failed')
    } finally {
      setSavingAccess(false)
    }
  }

  if (!permissions.can_manage_users) {
    return (
      <div className="rounded-lg border border-border bg-card p-8 text-sm text-muted-foreground">
        Only the master admin can manage users and page access.
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administration"
        title="Users, access & prompts"
        description="Manage desk accounts, page access, and the LLM prompts used for research, diligence, and story drafting."
      />

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="access">Page access</TabsTrigger>
          <TabsTrigger value="prompts">Prompts</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-6 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2 font-serif text-xl font-medium">
                  <UserPlus className="size-4" strokeWidth={1.6} />
                  Desk users
                </CardTitle>
                <CardDescription className="mt-1.5">
                  {users.length} accounts. Editorial titles feed the verification seal on submissions.
                </CardDescription>
              </div>
              <Button type="button" onClick={() => { setDialogError(null); setCreateOpen(true) }}>
                <Plus className="size-4" />
                Add user
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {actionError && <p className="text-sm text-destructive">{actionError}</p>}
              {usersQuery.loading && !users.length ? (
                <p className="text-sm text-muted-foreground">Loading users…</p>
              ) : (
                users.map((user) => (
                  <motion.div
                    key={user.id}
                    layout
                    className="flex flex-col gap-3 rounded-lg border border-border bg-card/60 p-4 sm:flex-row sm:items-center"
                  >
                    <Avatar className="size-11 shrink-0">
                      {user.avatar_url ? <AvatarImage src={user.avatar_url} alt="" /> : null}
                      <AvatarFallback>{initials(user.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium">{user.name}</p>
                        <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>
                          {ROLE_LABELS[user.role]}
                        </Badge>
                        {!user.active && <Badge variant="outline">Inactive</Badge>}
                        {user.id === me.id && <Badge variant="outline">You</Badge>}
                      </div>
                      <p className="truncate text-[13px] text-muted-foreground">{user.email}</p>
                      {user.editorial_title && (
                        <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                          {user.editorial_title}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyId === user.id}
                        onClick={() => {
                          setDialogError(null)
                          setEditUser(user)
                        }}
                      >
                        <Pencil className="size-3.5" />
                        Edit
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyId === user.id || user.id === me.id}
                        onClick={() => patchUser(user.id, { active: !user.active })}
                      >
                        {user.active ? 'Deactivate' : 'Activate'}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={busyId === user.id || user.id === me.id}
                        aria-label={`Delete ${user.name}`}
                        onClick={() => removeUser(user)}
                      >
                        <Trash2 className="size-4 text-muted-foreground" />
                      </Button>
                    </div>
                  </motion.div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="access" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-serif text-xl font-medium">
                <Shield className="size-4" strokeWidth={1.6} />
                Role → page access
              </CardTitle>
              <CardDescription>
                {accessQuery.data?.notes?.admin ??
                  'Admin always has every page. Editors and contributors can be limited. Only admins can revise nomination fields.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {!accessDraft ? (
                <p className="text-sm text-muted-foreground">Loading access matrix…</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                        <th className="py-3 pr-4 font-medium">Page</th>
                        {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                          <th key={role} className="px-3 py-3 text-center font-medium">
                            {ROLE_LABELS[role]}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {pages.map((page) => (
                        <tr key={page.key} className="border-b border-border/70">
                          <td className="py-3.5 pr-4">
                            <p className="font-medium text-foreground">{page.label}</p>
                            <p className="text-[12px] text-muted-foreground">{page.description}</p>
                          </td>
                          {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => {
                            const checked = (accessDraft[role] ?? []).includes(page.key)
                            const locked = role === 'admin' || page.key === 'admin'
                            return (
                              <td key={role} className="px-3 py-3 text-center">
                                <button
                                  type="button"
                                  disabled={locked || savingAccess}
                                  aria-pressed={checked}
                                  aria-label={`${ROLE_LABELS[role]} access to ${page.label}`}
                                  onClick={() => toggleAccess(role, page.key)}
                                  className={cn(
                                    'mx-auto flex size-8 items-center justify-center rounded-md border text-[12px] font-medium transition-colors',
                                    checked
                                      ? 'border-ink-800 bg-ink-900 text-ink-100'
                                      : 'border-border bg-card text-muted-foreground',
                                    locked && 'cursor-not-allowed opacity-70',
                                  )}
                                >
                                  {checked ? 'On' : 'Off'}
                                </button>
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {accessQuery.data?.capabilities && (
                <div className="grid gap-3 sm:grid-cols-3">
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                    <div key={role} className="rounded-lg border border-border bg-muted/20 px-3 py-3">
                      <p className="text-[12px] font-medium">{ROLE_LABELS[role]}</p>
                      <ul className="mt-2 space-y-1.5">
                        {(accessQuery.data?.capabilities?.[role] ?? []).map((cap) => (
                          <li key={cap} className="text-[11px] leading-snug text-muted-foreground">
                            {cap}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <Button type="button" disabled={!accessDirty || savingAccess} onClick={saveAccess}>
                  {savingAccess ? <Loader2 className="size-4 animate-spin" /> : null}
                  Save access
                </Button>
                <Button type="button" variant="outline" disabled={savingAccess} onClick={resetAccess}>
                  <RotateCcw className="size-4" />
                  Reset defaults
                </Button>
                {accessMessage && <p className="text-sm text-muted-foreground">{accessMessage}</p>}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="prompts" className="mt-6 space-y-6">
          <PromptsTab />
        </TabsContent>
      </Tabs>

      <UserEditDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        user={null}
        mode="create"
        busy={dialogBusy}
        error={dialogError}
        onSubmit={onCreate}
      />

      <UserEditDialog
        open={Boolean(editUser)}
        onOpenChange={(open) => {
          if (!open) setEditUser(null)
        }}
        user={editUser}
        mode="edit"
        lockingSelf={editUser?.id === me.id}
        busy={dialogBusy}
        error={dialogError}
        onSubmit={onEdit}
      />
    </div>
  )
}
