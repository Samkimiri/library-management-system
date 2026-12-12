import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;
export const AUTO_REFRESH_INTERVAL_MS = 30000;

const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})/;

/**
 * Formats a calendar date (such as bookingDate or dueDate) strictly from its
 * YYYY-MM-DD component in UTC so that timestamps like 2026-12-20T23:59:59.000Z
 * or 2026-12-20T00:00:00.000Z never shift by a day in Africa/Nairobi (UTC+3).
 */
export function formatCalendarDate(value) {
  if (!value) {
    return null;
  }

  const raw =
    value instanceof Date ? value.toISOString() : String(value).trim();
  const match = CALENDAR_DATE_PATTERN.exec(raw);
  if (!match) {
    return raw;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);
}

/**
 * Formats an exact timestamp (such as createdAt or returnedAt) in Africa/Nairobi.
 */
export function formatNairobiDate(value) {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    return String(value);
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Nairobi',
  }).format(date);
}

function formatNairobiTime(date) {
  if (!date) {
    return '';
  }
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Africa/Nairobi',
  }).format(date);
}

function formatFine(fineAmount) {
  const numeric = Number(fineAmount ?? 0);
  if (!Number.isFinite(numeric)) {
    return 'KSh 0.00';
  }
  return `KSh ${numeric.toFixed(2)}`;
}

async function fetchJsonWithAuth(url, token, signal) {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal,
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const apiMessage =
      payload && typeof payload === 'object'
        ? Array.isArray(payload.message)
          ? payload.message.join(' ')
          : payload.message
        : null;
    throw new Error(
      apiMessage || `Request failed with status ${response.status}.`,
    );
  }

  return Array.isArray(payload) ? payload : [];
}

export default function MyActivityPage() {
  const { token, user } = useAuth();

  const [borrowRequests, setBorrowRequests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [borrowError, setBorrowError] = useState(null);
  const [bookingError, setBookingError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const activeControllerRef = useRef(null);

  const loadActivity = useCallback(
    async ({ silent = false } = {}) => {
      if (!API_URL) {
        setLoading(false);
        setRefreshing(false);
        setBorrowError('VITE_API_URL is not configured.');
        setBookingError('VITE_API_URL is not configured.');
        return;
      }

      if (!token) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
      const controller = new AbortController();
      activeControllerRef.current = controller;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const [borrowResult, bookingResult] = await Promise.allSettled([
        fetchJsonWithAuth(
          `${API_URL}/borrow-requests/mine`,
          token,
          controller.signal,
        ),
        fetchJsonWithAuth(`${API_URL}/bookings/mine`, token, controller.signal),
      ]);

      if (controller.signal.aborted) {
        return;
      }

      if (borrowResult.status === 'fulfilled') {
        setBorrowRequests(borrowResult.value);
        setBorrowError(null);
      } else if (borrowResult.reason?.name !== 'AbortError') {
        setBorrowError(
          borrowResult.reason?.message ||
            'Unable to load your borrow requests.',
        );
      }

      if (bookingResult.status === 'fulfilled') {
        setBookings(bookingResult.value);
        setBookingError(null);
      } else if (bookingResult.reason?.name !== 'AbortError') {
        setBookingError(
          bookingResult.reason?.message ||
            'Unable to load your space bookings.',
        );
      }

      setLastUpdated(new Date());
      setLoading(false);
      setRefreshing(false);
    },
    [token],
  );

  useEffect(() => {
    loadActivity({ silent: false });

    const intervalId = setInterval(() => {
      loadActivity({ silent: true });
    }, AUTO_REFRESH_INTERVAL_MS);

    return () => {
      clearInterval(intervalId);
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
    };
  }, [loadActivity]);

  const handleManualRefresh = () => {
    loadActivity({ silent: true });
  };

  return (
    <section aria-labelledby="my-activity-heading">
      <div className="page-header-row">
        <div>
          <h1 id="my-activity-heading" className="catalog-title">
            My Activity
          </h1>
          <p className="catalog-subtitle">
            {user?.name
              ? `Track live borrowing request and study-space booking statuses for ${user.name}.`
              : 'Track your latest borrowing requests and study-space bookings.'}
          </p>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="button button-primary"
            onClick={handleManualRefresh}
            disabled={loading || refreshing}
          >
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="activity-meta-bar" role="status" aria-live="polite">
        <span>Auto-refreshes every 30 seconds</span>
        {lastUpdated && (
          <span>
            &middot; Last updated: {formatNairobiTime(lastUpdated)} (EAT)
          </span>
        )}
      </div>

      {loading ? (
        <p className="loading-banner" role="status">
          Loading your activity...
        </p>
      ) : (
        <div className="activity-sections">
          {/* Section A: My Borrow Requests */}
          <section
            className="activity-section"
            aria-labelledby="my-borrows-heading"
          >
            <div className="activity-section-header">
              <h2 id="my-borrows-heading" className="activity-section-title">
                My Borrow Requests
              </h2>
              <Link to="/reading-list" className="inline-link">
                Go to Reading List
              </Link>
            </div>

            {borrowError && (
              <div className="status-card status-card-error" role="alert">
                <h3 className="status-title">
                  Could not load your borrow requests
                </h3>
                <p className="status-message">{borrowError}</p>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={handleManualRefresh}
                >
                  Try Again
                </button>
              </div>
            )}

            {!borrowError && borrowRequests.length === 0 && (
              <div className="status-card" aria-live="polite">
                <h3 className="status-title">No borrow requests yet</h3>
                <p className="status-message">
                  Add books from the catalog to your reading list and submit a
                  borrow request to track its status here.
                </p>
                <Link to="/" className="button button-primary">
                  Browse Catalog
                </Link>
              </div>
            )}

            {!borrowError && borrowRequests.length > 0 && (
              <div className="admin-list">
                {borrowRequests.map((item) => {
                  const statusLower = String(
                    item.status || 'PENDING',
                  ).toLowerCase();
                  const bookTitles = (item.books || [])
                    .map((book) => book.title)
                    .filter(Boolean);

                  return (
                    <article key={item.id} className="admin-card">
                      <div className="admin-card-header">
                        <div>
                          <h3 className="admin-card-title">
                            {bookTitles.length > 0
                              ? bookTitles.join(', ')
                              : 'Requested Books'}
                          </h3>
                          <p className="admin-card-meta">
                            Request ID: <strong>{item.id}</strong> &middot;
                            Requested:{' '}
                            {formatNairobiDate(item.createdAt) || '—'}
                          </p>
                        </div>
                        <span
                          className={`status-pill status-pill-${statusLower}`}
                        >
                          {item.status}
                        </span>
                      </div>

                      <dl className="admin-meta-row">
                        <div>
                          <dt>Due Date</dt>
                          <dd>
                            {formatCalendarDate(item.dueDate) || 'Not assigned'}
                          </dd>
                        </div>
                        <div>
                          <dt>Return Date</dt>
                          <dd>
                            {formatNairobiDate(item.returnedAt) ||
                              'Not returned yet'}
                          </dd>
                        </div>
                        <div>
                          <dt>Fine Amount</dt>
                          <dd>{formatFine(item.fineAmount)}</dd>
                        </div>
                      </dl>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section B: My Space Bookings */}
          <section
            className="activity-section"
            aria-labelledby="my-bookings-heading"
          >
            <div className="activity-section-header">
              <h2 id="my-bookings-heading" className="activity-section-title">
                My Space Bookings
              </h2>
              <Link to="/space-booking" className="inline-link">
                Book a Study Space
              </Link>
            </div>

            {bookingError && (
              <div className="status-card status-card-error" role="alert">
                <h3 className="status-title">
                  Could not load your space bookings
                </h3>
                <p className="status-message">{bookingError}</p>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={handleManualRefresh}
                >
                  Try Again
                </button>
              </div>
            )}

            {!bookingError && bookings.length === 0 && (
              <div className="status-card" aria-live="polite">
                <h3 className="status-title">No space bookings yet</h3>
                <p className="status-message">
                  Reserve a quiet study room, discussion room, or computer
                  workstation to track your reservations here.
                </p>
                <Link to="/space-booking" className="button button-primary">
                  Book a Space
                </Link>
              </div>
            )}

            {!bookingError && bookings.length > 0 && (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Library Space</th>
                      <th>Booking Date</th>
                      <th>Time Slot</th>
                      <th>Status</th>
                      <th>Booking Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((booking) => {
                      const statusLower = String(
                        booking.status || 'PENDING',
                      ).toLowerCase();

                      return (
                        <tr key={booking.id}>
                          <td>
                            <strong>
                              {booking.space?.name || 'Library Space'}
                            </strong>
                          </td>
                          <td>
                            {formatCalendarDate(booking.bookingDate) || '—'}
                          </td>
                          <td>
                            {booking.startTime} &ndash; {booking.endTime}
                          </td>
                          <td>
                            <span
                              className={`status-pill status-pill-${statusLower}`}
                            >
                              {booking.status}
                            </span>
                          </td>
                          <td>
                            <code>{booking.id}</code>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
