import { useEffect, useState } from 'react';
import WeeklyBookingCalendar, {
  buildWeekDays,
  getMondayIso,
  getTodayLocalIso,
} from '../components/WeeklyBookingCalendar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const API_URL = import.meta.env.VITE_API_URL;

function formatBookingDate(dateValue) {
  if (!dateValue) {
    return '';
  }
  return String(dateValue).slice(0, 10);
}

export default function SpaceBookingPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const todayIso = getTodayLocalIso();

  const [spaces, setSpaces] = useState([]);
  const [spacesLoading, setSpacesLoading] = useState(true);
  const [spacesError, setSpacesError] = useState(null);
  const [spacesRetry, setSpacesRetry] = useState(0);

  const [spaceId, setSpaceId] = useState('');
  const [weekStart, setWeekStart] = useState(() => getMondayIso(todayIso));
  const [availability, setAvailability] = useState({
    days: [],
    bookings: [],
  });
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState(null);
  const [availabilityRefresh, setAvailabilityRefresh] = useState(0);

  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdBooking, setCreatedBooking] = useState(null);

  useEffect(() => {
    if (!API_URL) {
      setSpacesLoading(false);
      setSpacesError('VITE_API_URL is not configured.');
      return;
    }

    const controller = new AbortController();

    async function fetchSpaces() {
      setSpacesLoading(true);
      setSpacesError(null);

      try {
        const response = await fetch(`${API_URL}/bookings/spaces`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `Unable to load study spaces (status ${response.status}).`,
          );
        }

        const data = await response.json();
        const activeSpaces = Array.isArray(data) ? data : [];
        setSpaces(activeSpaces);
        setSpaceId((currentSpaceId) => {
          if (
            currentSpaceId &&
            activeSpaces.some((space) => space.id === currentSpaceId)
          ) {
            return currentSpaceId;
          }
          return activeSpaces[0]?.id || '';
        });
      } catch (err) {
        if (err.name === 'AbortError') {
          return;
        }
        setSpacesError(
          err.message || 'An unexpected error occurred while loading spaces.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setSpacesLoading(false);
        }
      }
    }

    fetchSpaces();

    return () => {
      controller.abort();
    };
  }, [token, spacesRetry]);

  useEffect(() => {
    if (!API_URL || !spaceId || !token) {
      setAvailability({
        days: buildWeekDays(weekStart),
        bookings: [],
      });
      setAvailabilityLoading(false);
      setAvailabilityError(null);
      return;
    }

    const controller = new AbortController();

    async function fetchAvailability() {
      setAvailabilityLoading(true);
      setAvailabilityError(null);

      try {
        const params = new URLSearchParams({
          spaceId,
          weekStart,
        });
        const response = await fetch(
          `${API_URL}/bookings/availability?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          },
        );

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          const apiMessage = Array.isArray(payload.message)
            ? payload.message.join(' ')
            : payload.message;
          throw new Error(
            apiMessage ||
              `Unable to load weekly availability (status ${response.status}).`,
          );
        }

        setAvailability({
          days: Array.isArray(payload.days)
            ? payload.days
            : buildWeekDays(weekStart),
          bookings: Array.isArray(payload.bookings) ? payload.bookings : [],
        });
      } catch (err) {
        if (err.name === 'AbortError') {
          return;
        }
        setAvailabilityError(
          err.message ||
            'An unexpected error occurred while loading weekly availability.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setAvailabilityLoading(false);
        }
      }
    }

    fetchAvailability();

    return () => {
      controller.abort();
    };
  }, [spaceId, weekStart, token, availabilityRefresh]);

  const selectedSpace =
    spaces.find((space) => space.id === spaceId) || null;

  const handleSlotSelect = (slotDate, slotStart, slotEnd) => {
    setDate(slotDate);
    setStartTime(slotStart);
    setEndTime(slotEnd);
    setSubmitError(null);
    setCreatedBooking(null);
    setFieldErrors((prev) => ({
      ...prev,
      date: undefined,
      startTime: undefined,
      endTime: undefined,
    }));
  };

  const validateForm = () => {
    const errors = {};
    const currentToday = getTodayLocalIso();

    if (!spaceId) {
      errors.spaceId = 'Please select a library space.';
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

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError(null);
    setCreatedBooking(null);

    const errors = validateForm();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    if (!API_URL) {
      setSubmitError('VITE_API_URL is not configured.');
      return;
    }

    if (submitting) {
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          spaceId,
          date,
          startTime,
          endTime,
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const apiMessage = Array.isArray(payload.message)
          ? payload.message.join(' ')
          : payload.message;

        if (response.status === 409) {
          setSubmitError(
            apiMessage ||
              'This time slot conflicts with an existing booking. Please choose a different time or space.',
          );
          setAvailabilityRefresh((count) => count + 1);
        } else {
          setSubmitError(
            apiMessage ||
              `Unable to create booking (status ${response.status}).`,
          );
        }
        return;
      }

      setCreatedBooking(payload);
      showToast(`Study space booked (${payload.status || 'PENDING'})`);
      const bookedMonday = getMondayIso(date);
      if (bookedMonday !== weekStart) {
        setWeekStart(bookedMonday);
      }
      setAvailabilityRefresh((count) => count + 1);
    } catch {
      setSubmitError(
        'Network error while submitting your space booking request.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setDate('');
    setStartTime('');
    setEndTime('');
    setFieldErrors({});
    setSubmitError(null);
    setCreatedBooking(null);
  };

  return (
    <section
      className="booking-workspace"
      aria-labelledby="space-booking-heading"
    >
      <div className="form-card form-card-full">
        <h1 id="space-booking-heading" className="form-title">
          Space Booking
        </h1>
        <p className="form-subtitle">
          Select a library space and click an available one-hour slot on the
          weekly calendar, or enter custom reservation times below.
        </p>

        {spacesError && (
          <div className="form-alert form-alert-error" role="alert">
            <span>{spacesError}</span>{' '}
            <button
              type="button"
              className="button button-secondary button-sm"
              onClick={() => setSpacesRetry((count) => count + 1)}
            >
              Retry Spaces
            </button>
          </div>
        )}

        <div className="booking-space-selector">
          <div className="form-field">
            <label htmlFor="booking-space" className="control-label">
              Library Space
            </label>
            <select
              id="booking-space"
              className="select-input"
              value={spaceId}
              onChange={(event) => {
                setSpaceId(event.target.value);
                setSubmitError(null);
                setCreatedBooking(null);
                setFieldErrors((prev) => ({ ...prev, spaceId: undefined }));
              }}
              disabled={spacesLoading && spaces.length === 0}
              required
            >
              <option value="">
                {spacesLoading ? 'Loading spaces...' : 'Select a space...'}
              </option>
              {spaces.map((space) => (
                <option key={space.id} value={space.id}>
                  {space.name}
                  {space.capacity ? ` (Capacity: ${space.capacity})` : ''}
                </option>
              ))}
            </select>
            {fieldErrors.spaceId && (
              <p className="field-error" role="alert">
                {fieldErrors.spaceId}
              </p>
            )}
          </div>
        </div>

        <WeeklyBookingCalendar
          space={selectedSpace}
          weekStart={weekStart}
          days={availability.days}
          bookings={availability.bookings}
          loading={availabilityLoading}
          error={availabilityError}
          onRetry={() => setAvailabilityRefresh((count) => count + 1)}
          onWeekChange={(nextWeekStart) => setWeekStart(nextWeekStart)}
          selectedSlot={
            date && startTime && endTime
              ? { date, startTime, endTime }
              : null
          }
          onSlotSelect={handleSlotSelect}
          todayIso={todayIso}
        />

        {submitError && (
          <div className="form-alert form-alert-error" role="alert">
            {submitError}
          </div>
        )}

        {createdBooking && (
          <div className="form-alert form-alert-success" role="status">
            <p className="alert-heading">Space booking submitted</p>
            <p className="alert-body">
              <strong>Space:</strong>{' '}
              {createdBooking.space?.name || 'Library Space'} &middot;{' '}
              <strong>Date:</strong>{' '}
              {formatBookingDate(createdBooking.bookingDate)} &middot;{' '}
              <strong>Time:</strong> {createdBooking.startTime} &ndash;{' '}
              {createdBooking.endTime}
            </p>
            <p className="alert-note">
              Booking ID: {createdBooking.id} &middot; Status:{' '}
              <strong>{createdBooking.status}</strong>
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="auth-form booking-form-section">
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
            <button
              type="submit"
              className="button button-primary"
              disabled={submitting || spacesLoading}
            >
              {submitting ? 'Submitting Booking...' : 'Submit Booking Request'}
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={handleReset}
              disabled={submitting}
            >
              Reset
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
