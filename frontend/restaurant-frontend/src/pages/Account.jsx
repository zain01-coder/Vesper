import { Link } from 'react-router'

import { useAuth } from '../auth/useAuth.js'
import { Button } from '../components/ui/Button.jsx'
import { Container } from '../components/ui/Container.jsx'
import { Surface } from '../components/ui/Surface.jsx'
import { AUTH_COPY } from '../content/placeholderCopy.js'
import './account.css'

function initialsFor(user) {
  const fromName = [user.first_name, user.last_name].map((part) => part?.trim()?.[0]).filter(Boolean).join('')
  return (fromName || user.username?.[0] || '?').toUpperCase()
}

function EmailStatus({ verified }) {
  return (
    <span className="account-status label" data-verified={verified ? '' : undefined}>
      <span className="account-status__dot" aria-hidden="true" />
      {verified ? 'Verified' : 'Not verified'}
    </span>
  )
}

/**
 * The signed-in user's account, read-only for now. Editing details, the
 * password and saved addresses arrive with the Profile page.
 */
export default function Account() {
  const copy = AUTH_COPY.account
  const { user, logout } = useAuth()
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ')
  const greetingName = user.first_name || user.username

  const rows = [
    ['Name', name || <span key="empty" className="text-ink-faint">Not added yet</span>],
    ['Username', user.username],
    ['Email', user.email],
  ]

  return (
    <Container as="section" className="swap-in">
      <div className="account py-section">
        <header className="account__header">
          <p className="label text-ink-faint">{copy.eyebrow}</p>
          <h1 className="account__title">
            {copy.greeting}, <span className="account__name">{greetingName}.</span>
          </h1>
          <p className="account__lead">{copy.lead}</p>
        </header>

        <div className="account__grid">
          <section aria-labelledby="account-details" className="min-w-0">
            <Surface level={2} className="account-card">
              <div className="account-card__head">
                <span className="account-card__monogram" aria-hidden="true">{initialsFor(user)}</span>
                <div className="min-w-0">
                  <p className="account-card__name">{name || user.username}</p>
                  <p className="account-card__handle">
                    <span className="sr-only">Email status: </span>
                    <EmailStatus verified={user.email_verified} />
                  </p>
                </div>
              </div>

              <h2 id="account-details" className="account-card__title label">{copy.detailsTitle}</h2>
              <dl className="account-card__rows">
                {rows.map(([term, value]) => (
                  <div key={term} className="account-card__row">
                    <dt className="text-small text-ink-muted">{term}</dt>
                    <dd className="account-card__value">{value}</dd>
                  </div>
                ))}
              </dl>
            </Surface>
            <p className="mt-5 text-small text-ink-faint">{copy.note}</p>
          </section>

          <aside aria-labelledby="account-shortcuts" className="account__aside">
            <h2 id="account-shortcuts" className="label text-ink-faint">{copy.shortcutsTitle}</h2>
            <ul className="account-links">
              {copy.shortcuts.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="account-link">
                    <span className="account-link__title">{item.title}</span>
                    <span className="account-link__text">{item.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="account__signout">
              <Button variant="ghost" onClick={logout}>Log out</Button>
            </div>
          </aside>
        </div>
      </div>
    </Container>
  )
}
