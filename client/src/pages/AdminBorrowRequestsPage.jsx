import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { formatCalendarDate, formatNairobiDate } from './MyActivityPage';

const API_URL = import.meta.env.VITE_API_URL;
const STATUS_OPTIONS = [
  'PENDING',
  'APPROVED',
  'BORROWED',
  'RETURNED',
  'REJECTED',
];

// Due dates are calendar dates (stored as 23:59:59Z on the chosen day), so
// they are rendered from their YYYY-MM-DD part to avoid a one-day shift in
// Africa/Nairobi. Created/returned values are real timestamps in Nairobi time.
function formatDueDateDisplay(value) {
  return formatCalendarDate(value) || '—';
}

function formatDateDisplay(value) {
  return formatNairobiDate(value) || '—';
}

function toDateInputValue(value) {
  if (!value) {
    return '';
  }
  return String(value).slice(0, 10);
}

function formatFine(fineAmount) {
  const numeric = Number(fineAmount ?? 0);
  if (!Number.isFinite(numeric)) {
    return 'KSh 0.00';
  }
  return `KSh ${numeric.toFixed(2)}`;
}

export default function AdminBorrowRequestsPage() {
  const { token } = useAuth();

  const [requests, setRequests] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [savingId, setSavingId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!API_URL) {
      setLoading(false);
      setError('VITE_API_URL is not configured.');
      return;
    }

    const controller = new AbortController();

    async function fetchRequests() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_URL}/borrow-requests`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `Unable to load borrow requests (status ${response.status}).`,
          );
        }

        const data = await response.json();
        const items = Array.isArray(data) ? data : [];
        setRequests(items);

        const initialDrafts = {};
        for (const item of items) {
          initialDrafts[item.id] = {
            status: item.status,
            dueDate: toDateInputValue(item.dueDate),
          };
        }
        setDrafts(initialDrafts);
      } catch (err) {
        if (err.name === 'AbortError') {
          return;
        }
        setError(
          err.message ||
            'An unexpected error occurred while loading borrow requests.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchRequests();

    return () => {
      controller.abort();
    };
  }, [token, retryCount]);

  const handleDraftChange = (id, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {}),
        [field]: value,
      },
    }));
  };

  const handleUpdate = async (requestItem) => {
    const draft = drafts[requestItem.id] || {
      status: requestItem.status,
      dueDate: toDateInputValue(requestItem.dueDate),
    };

    setSavingId(requestItem.id);
    setFeedback(null);

    try {
      const body = { status: draft.status };
      if (draft.dueDate) {
        body.dueDate = new Date(`${draft.dueDate}T23:59:59.000Z`).toISOString();
      }

      const response = await fetch(
        `${API_URL}/borrow-requests/${encodeURIComponent(requestItem.id)}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        },
      );

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const apiMessage = Array.isArray(payload.message)
          ? payload.message.join(' ')
          : payload.message;
        setFeedback({
          type: 'error',
          message:
            apiMessage ||
            `Failed to update request (status ${response.status}).`,
        });
        return;
      }

      setRequests((prev) =>
        prev.map((item) => (item.id === payload.id ? payload : item)),
      );
      setDrafts((prev) => ({
        ...prev,
        [payload.id]: {
          status: payload.status,
          dueDate: toDateInputValue(payload.dueDate),
        },
      }));
      setFeedback({
        type: 'success',
        message: `Updated request ${payload.id} to ${payload.status} (Fine: ${formatFine(payload.fineAmount)}).`,
      });
    } catch {
      setFeedback({
        type: 'error',
        message: 'Network error while updating borrow request.',
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section aria-labelledby="admin-borrows-heading">
      <div className="page-header-row">
        <div>
          <h1 id="admin-borrows-heading" className="catalog-title">
            Admin: Borrow Requests
          </h1>
          <p className="catalog-subtitle">
            Review patron borrow requests, assign due dates, and record returns
            with overdue fines.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={
            feedback.type === 'error'
              ? 'form-alert form-alert-error'
              : 'form-alert form-alert-success'
          }
          role={feedback.type === 'error' ? 'alert' : 'status'}
        >
          {feedback.message}
        </div>
      )}

      {loading && (
        <p className="loading-banner" role="status">
          Loading borrow requests...
        </p>
      )}

      {!loading && error && (
        <section className="status-card status-card-error" role="alert">
          <h2 className="status-title">Could not load borrow requests</h2>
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

      {!loading && !error && requests.length === 0 && (
        <section className="status-card" aria-live="polite">
          <h2 className="status-title">No borrow requests yet</h2>
          <p className="status-message">
            Patron borrow requests submitted from reading lists will appear
            here.
          </p>
        </section>
      )}

      {!loading && !error && requests.length > 0 && (
        <div className="admin-list">
          {requests.map((item) => {
            const draft = drafts[item.id] || {
              status: item.status,
              dueDate: toDateInputValue(item.dueDate),
            };
            const isTerminal =
              item.status === 'RETURNED' || item.status === 'REJECTED';

            return (
              <article key={item.id} className="admin-card">
                <div className="admin-card-header">
                  <div>
                    <h2 className="admin-card-title">
                      {item.user?.name || 'Patron'} ({item.user?.email})
                    </h2>
                    <p className="admin-card-meta">
                      Request ID: {item.id} &middot; Created:{' '}
                      {formatDateDisplay(item.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`status-pill status-pill-${item.status.toLowerCase()}`}
                  >
                    {item.status}
                  </span>
                </div>

                <div className="admin-books-list">
                  <strong>Books ({item.books?.length || 0}):</strong>{' '}
                  {(item.books || []).map((book) => book.title).join(', ')}
                </div>

                <dl className="admin-meta-row">
                  <div>
                    <dt>Due Date</dt>
                    <dd>{formatDueDateDisplay(item.dueDate)}</dd>
                  </div>
                  <div>
                    <dt>Returned At</dt>
                    <dd>{formatDateDisplay(item.returnedAt)}</dd>
                  </div>
                  <div>
                    <dt>Fine Amount</dt>
                    <dd>{formatFine(item.fineAmount)}</dd>
                  </div>
                </dl>

                {!isTerminal && (
                  <div className="admin-controls-row">
                    <div className="control-group">
                      <label
                        htmlFor={`status-${item.id}`}
                        className="control-label"
                      >
                        Status
                      </label>
                      <select
                        id={`status-${item.id}`}
                        className="select-input"
                        value={draft.status}
                        onChange={(event) =>
                          handleDraftChange(
                            item.id,
                            'status',
                            event.target.value,
                          )
                        }
                      >
                        {STATUS_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="control-group">
                      <label
                        htmlFor={`due-${item.id}`}
                        className="control-label"
                      >
                        Due Date
                      </label>
                      <input
                        id={`due-${item.id}`}
                        type="date"
                        className="text-input"
                        value={draft.dueDate}
                        onChange={(event) =>
                          handleDraftChange(
                            item.id,
                            'dueDate',
                            event.target.value,
                          )
                        }
                      />
                    </div>

                    <button
                      type="button"
                      className="button button-primary"
                      disabled={savingId === item.id}
                      onClick={() => handleUpdate(item)}
                    >
                      {savingId === item.id ? 'Updating...' : 'Update Status'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
