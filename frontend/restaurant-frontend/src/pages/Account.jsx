import { useAuth } from '../auth/useAuth.js'
import { Button } from '../components/ui/Button.jsx'
import { Container } from '../components/ui/Container.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { AUTH_COPY } from '../content/placeholderCopy.js'

/**
 * The signed-in user's account, read-only for now. Editing details, the
 * password and saved addresses arrive with the Profile page.
 */
export default function Account() {
  const copy = AUTH_COPY.account
  const { user, logout } = useAuth()
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ')

  const rows = [
    ['Name', name || 'Not added yet'],
    ['Username', user.username],
    ['Email', user.email],
    ['Email status', user.email_verified ? 'Verified' : 'Not verified'],
  ]

  return (
    <Container as="section" className="swap-in">
      <div className="max-w-2xl py-section">
        <p className="label text-ink-muted">{copy.eyebrow}</p>
        <h1 className="mt-4 font-display text-heading tracking-tight text-ink">{copy.title}</h1>
        <Surface as="dl" className="mt-10 divide-y divide-line px-6">
          {rows.map(([term, value]) => (
            <div key={term} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
              <dt className="text-small text-ink-muted">{term}</dt>
              <dd className="min-w-0 text-body font-medium break-words text-ink">{value}</dd>
            </div>
          ))}
        </Surface>
        <p className="mt-6 text-small text-ink-faint">{copy.note}</p>
        <Button variant="ghost" className="mt-8" onClick={logout}>
          Log out
        </Button>
      </div>
    </Container>
  )
}
