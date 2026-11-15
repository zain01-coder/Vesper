import { Button } from '../components/ui/Button.jsx'
import { Container } from '../components/ui/Container.jsx'

export default function NotFound() {
  return (
    <Container className="pt-nav pb-section">
      <h1 className="mt-16 font-display text-heading text-ink">This page is not on the menu.</h1>
      <p className="mt-4 max-w-prose text-lead text-ink-muted">
        The address may be wrong, or the page may have moved.
      </p>
      <Button to="/" className="mt-8">
        Back to Home
      </Button>
    </Container>
  )
}
