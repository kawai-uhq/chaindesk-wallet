import { PageHeader } from '../components/AppLayout'
import { Link } from '../router'
import { IconGlobe } from '../components/Icons'

export function NotFoundPage() {
  return (
    <>
      <PageHeader
        eyebrow="404"
        title="This desk does not exist"
        description="The route may be old, mistyped, or never existed. No wallet action was taken."
      />
      <div className="empty-state empty-state--page">
        <span className="empty-state__icon">
          <IconGlobe size={26} />
        </span>
        <h2>Lost the thread</h2>
        <p>Head back to the overview or return to the landing page.</p>
        <div className="empty-state__actions">
          <Link to="/app" className="btn btn--primary">
            Open overview
          </Link>
          <Link to="/" className="btn btn--ghost">
            Landing page
          </Link>
        </div>
      </div>
    </>
  )
}
