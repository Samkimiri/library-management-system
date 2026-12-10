import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;

function formatBookingDate(value) {
  if (!value) {
    return '—';
  }
  return String(value).slice(0, 10);
}

export default function AdminBookingsPage() {
  const { token } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!API_URL) {
      setLoading(false);
      setError('VITE_API_URL is not configured.');
      return;
    }

    const controller = new AbortController();

    async function fetchBookings() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_URL}/bookings`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `Unable to load bookings (status ${response.status}).`,
          );
        }

        const data = await response.json();
        setBookings(Array.isArray(data) ? data : []);
      } catch (err) {
        if (err.name === 'AbortError') {
          return;
        }
        setError(
          err.message ||
            'An unexpected error occurred while loading space bookings.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchBookings();

    return () => {
      controller.abort();
    };
  }, [token, retryCount]);

  return (
    <section aria-labelledby="admin-bookings-heading">
      <div className="page-header-row">
        <div>
          <h1 id="admin-bookings-heading" className="catalog-title">
            Admin: Space Bookings
          </h1>
          <p className="catalog-subtitle">
            View all library space reservations, patrons, and reserved time
            slots.
          </p>
        </div>
      </div>

      {loading && (
        <p className="loading-banner" role="status">
          Loading bookings...
        </p>
      )}

      {!loading && error && (
        <section className="status-card status-card-error" role="alert">
          <h2 className="status-title">Could not load bookings</h2>
          <p className="status-message">{error}</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try Again
          </button>
        </section>
      )}

      {!loading && !error && bookings.length === 0 && (
        <section className="status-card" aria-live="polite">
          <h2 className="status-title">No space bookings yet</h2>
          <p className="status-message">
            Patron space reservations will appear here once submitted.
          </p>
        </section>
      )}

      {!loading && !error && bookings.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Space</th>
                <th>Patron</th>
                <th>Date</th>
                <th>Time Slot</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => (
                <tr key={booking.id}>
                  <td>
                    <strong>{booking.space?.name || 'Library Space'}</strong>
                  </td>
                  <td>
                    {booking.user?.name || 'Patron'} ({booking.user?.email})
                  </td>
                  <td>{formatBookingDate(booking.bookingDate)}</td>
                  <td>
                    {booking.startTime} &ndash; {booking.endTime}
                  </td>
                  <td>
                    <span
                      className={`status-pill status-pill-${booking.status.toLowerCase()}`}
                    >
                      {booking.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
