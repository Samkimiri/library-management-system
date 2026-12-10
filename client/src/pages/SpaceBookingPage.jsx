import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const SPACE_OPTIONS = [
  'Quiet Study Room',
  'Group Discussion Room',
  'Computer Workstation',
];

function getTodayLocalIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function SpaceBookingPage() {
  const { user } = useAuth();
  const todayIso = getTodayLocalIso();

  const [space, setSpace] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [submittedRequest, setSubmittedRequest] = useState(null);

  const validateForm = () => {
    const errors = {};
    const currentToday = getTodayLocalIso();

    if (!space) {
      errors.space = 'Please select a library space.';
    }

    if (!date) {
      errors.date = 'Booking date is required.';
    } else if (date < currentToday) {
      errors.date = 'Booking date cannot be in the past.';
    }

    if (!startTime) {
      errors.startTime = 'Start time is required.';
    }

    if (!endTime) {
      errors.endTime = 'End time is required.';
    } else if (startTime && endTime <= startTime) {
      errors.endTime = 'End time must be later than start time.';
    }

    return errors;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setSubmittedRequest(null);

    const errors = validateForm();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmittedRequest({
      space,
      date,
      startTime,
      endTime,
      requestedBy: user?.name || user?.email || 'Authenticated Patron',
    });
  };

  const handleReset = () => {
    setSpace('');
    setDate('');
    setStartTime('');
    setEndTime('');
    setFieldErrors({});
    setSubmittedRequest(null);
  };

  return (
    <section className="form-page" aria-labelledby="space-booking-heading">
      <div className="form-card form-card-wide">
        <h1 id="space-booking-heading" className="form-title">
          Space Booking
        </h1>
        <p className="form-subtitle">
          Request a study room or computer workstation at LibraryHub.
        </p>

        <div className="form-alert form-alert-info" role="note">
          <strong>Backend Integration Notice:</strong> The current backend API
          does not yet expose a space-booking endpoint. Submitting this form
          validates your request client-side only and does not store a
          reservation on the server.
        </div>

        {submittedRequest && (
          <div className="form-alert form-alert-success" role="status">
            <p className="alert-heading">
              Booking request validated (pending backend integration)
            </p>
            <p className="alert-body">
              <strong>Space:</strong> {submittedRequest.space} &middot;{' '}
              <strong>Date:</strong> {submittedRequest.date} &middot;{' '}
              <strong>Time:</strong> {submittedRequest.startTime} &ndash;{' '}
              {submittedRequest.endTime}
            </p>
            <p className="alert-note">
              Requested by {submittedRequest.requestedBy}. This request has not
              been persisted because no server booking endpoint exists yet.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="auth-form">
          <div className="form-field">
            <label htmlFor="booking-space" className="control-label">
              Library Space
            </label>
            <select
              id="booking-space"
              className="select-input"
              value={space}
              onChange={(event) => setSpace(event.target.value)}
              required
            >
              <option value="">Select a space...</option>
              {SPACE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            {fieldErrors.space && (
              <p className="field-error" role="alert">
                {fieldErrors.space}
              </p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="booking-date" className="control-label">
              Booking Date
            </label>
            <input
              id="booking-date"
              type="date"
              className="text-input"
              min={todayIso}
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
            {fieldErrors.date && (
              <p className="field-error" role="alert">
                {fieldErrors.date}
              </p>
            )}
          </div>

          <div className="form-row-two">
            <div className="form-field">
              <label htmlFor="booking-start-time" className="control-label">
                Start Time
              </label>
              <input
                id="booking-start-time"
                type="time"
                className="text-input"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                required
              />
              {fieldErrors.startTime && (
                <p className="field-error" role="alert">
                  {fieldErrors.startTime}
                </p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="booking-end-time" className="control-label">
                End Time
              </label>
              <input
                id="booking-end-time"
                type="time"
                className="text-input"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                required
              />
              {fieldErrors.endTime && (
                <p className="field-error" role="alert">
                  {fieldErrors.endTime}
                </p>
              )}
            </div>
          </div>

          <div className="form-actions-row">
            <button type="submit" className="button button-primary">
              Submit Booking Request
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={handleReset}
            >
              Reset
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
