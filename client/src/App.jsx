import { Link, Route, Routes, useLocation } from 'react-router-dom';
import AdminRoute from './components/AdminRoute';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ReadingListProvider } from './context/ReadingListContext';
import { ToastProvider } from './context/ToastContext';
import AdminBookingsPage from './pages/AdminBookingsPage';
import AdminBorrowRequestsPage from './pages/AdminBorrowRequestsPage';
import BookDetail from './pages/BookDetail';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import MyActivityPage from './pages/MyActivityPage';
import ReadingListPage from './pages/ReadingListPage';
import RegisterPage from './pages/RegisterPage';
import SpaceBookingPage from './pages/SpaceBookingPage';

function NotFoundPage() {
  return (
    <section className="status-card" aria-labelledby="not-found-heading">
      <h1 id="not-found-heading" className="status-title">
        Page not found
      </h1>
      <p className="status-message">
        The page you requested does not exist in LibraryHub.
      </p>
      <Link to="/" className="button button-primary">
        Back to Catalog
      </Link>
    </section>
  );
}

export default function App() {
  const location = useLocation();

  return (
    <AuthProvider>
      <ReadingListProvider>
        <ToastProvider>
          <div className="app-shell">
            <Navbar />

            <main className="main-content">
              <div className="container">
                <div key={location.pathname} className="route-stage">
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/books/:id" element={<BookDetail />} />
                    <Route path="/reading-list" element={<ReadingListPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route
                      path="/my-activity"
                      element={
                        <ProtectedRoute>
                          <MyActivityPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/space-booking"
                      element={
                        <ProtectedRoute>
                          <SpaceBookingPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/borrow-requests"
                      element={
                        <AdminRoute>
                          <AdminBorrowRequestsPage />
                        </AdminRoute>
                      }
                    />
                    <Route
                      path="/admin/bookings"
                      element={
                        <AdminRoute>
                          <AdminBookingsPage />
                        </AdminRoute>
                      }
                    />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </div>
              </div>
            </main>

            <footer className="site-footer" aria-label="Project information">
              <div className="container footer-inner">
                <p className="footer-notice">
                  <strong>LibraryHub</strong> is an independent student capstone
                  and educational demonstration project. It is not affiliated
                  with any official institutional, national, or commercial
                  library service.
                </p>
                <p className="footer-links">
                  Source code:{' '}
                  <a
                    href="https://github.com/Samkimiri/library-management-system"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-link"
                  >
                    github.com/Samkimiri/library-management-system
                  </a>
                </p>
              </div>
            </footer>
          </div>
        </ToastProvider>
      </ReadingListProvider>
    </AuthProvider>
  );
}
