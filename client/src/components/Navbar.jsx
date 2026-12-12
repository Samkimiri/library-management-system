import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useReadingList } from '../context/ReadingListContext';

function getNavLinkClass({ isActive }) {
  return isActive ? 'nav-link nav-link-active' : 'nav-link';
}

export default function Navbar() {
  const { readingList } = useReadingList();
  const { isAuthenticated, user, logout } = useAuth();

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="brand-link">
          <span className="brand-mark" aria-hidden="true">
            LH
          </span>
          <span className="brand-text">
            <span className="brand-name">LibraryHub</span>
            <span className="brand-tagline">
              Educational Capstone Library App
            </span>
          </span>
        </Link>

        <nav className="main-nav" aria-label="Primary navigation">
          <NavLink to="/" end className={getNavLinkClass}>
            Catalog
          </NavLink>
          <NavLink to="/reading-list" className={getNavLinkClass}>
            Reading List ({readingList.length})
          </NavLink>
          <NavLink to="/space-booking" className={getNavLinkClass}>
            Space Booking
          </NavLink>
          {isAuthenticated && (
            <NavLink to="/my-activity" className={getNavLinkClass}>
              My Activity
            </NavLink>
          )}
          {isAuthenticated && user?.role === 'LIBRARIAN' && (
            <>
              <NavLink to="/admin/borrow-requests" className={getNavLinkClass}>
                Borrow Requests
              </NavLink>
              <NavLink to="/admin/bookings" className={getNavLinkClass}>
                All Bookings
              </NavLink>
            </>
          )}

          <span className="nav-divider" aria-hidden="true" />

          {isAuthenticated ? (
            <div className="nav-auth-group">
              {user?.name && (
                <span className="nav-user-name">{user.name}</span>
              )}
              <button
                type="button"
                className="button button-secondary nav-logout-btn"
                onClick={logout}
              >
                Logout
              </button>
            </div>
          ) : (
            <div className="nav-auth-group">
              <NavLink to="/login" className={getNavLinkClass}>
                Login
              </NavLink>
              <NavLink to="/register" className={getNavLinkClass}>
                Register
              </NavLink>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
