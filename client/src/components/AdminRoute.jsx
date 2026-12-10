import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function hasStoredToken() {
  try {
    const stored = localStorage.getItem('access_token');
    return Boolean(stored && stored.trim());
  } catch {
    return false;
  }
}

export default function AdminRoute({ children }) {
  const { token, user } = useAuth();
  const location = useLocation();

  if (!token && !hasStoredToken()) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (user?.role !== 'LIBRARIAN') {
    return (
      <section className="status-card status-card-error" role="alert">
        <h1 className="status-title">Librarian Access Required</h1>
        <p className="status-message">
          This administrative view is restricted to authenticated LIBRARIAN
          accounts.
        </p>
        <Link to="/" className="button button-primary">
          Back to Catalog
        </Link>
      </section>
    );
  }

  return children;
}
