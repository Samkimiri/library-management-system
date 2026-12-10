import { Link, Route, Routes } from 'react-router-dom';
import BookDetail from './pages/BookDetail';
import HomePage from './pages/HomePage';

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
  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand-link">
            <span className="brand-mark" aria-hidden="true">
              LH
            </span>
            <span className="brand-text">
              <span className="brand-name">LibraryHub</span>
              <span className="brand-tagline">Digital Library Catalog</span>
            </span>
          </Link>
        </div>
      </header>

      <main className="main-content">
        <div className="container">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/books/:id" element={<BookDetail />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}
