import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function hasStoredToken() {
  try {
    const stored = localStorage.getItem('access_token');
    return Boolean(stored && stored.trim());
  } catch {
    return false;
  }
}

export default function ProtectedRoute({ children }) {
  const { token } = useAuth();
  const location = useLocation();

  if (!token && !hasStoredToken()) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
