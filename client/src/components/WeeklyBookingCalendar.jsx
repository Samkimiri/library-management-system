/**
 * Library space operating hours and slot granularity configuration.
 * All calendar slots represent consecutive one-hour (60-minute) intervals
 * from 08:00 through 20:00 (12 slots per day).
 */
export const OPERATING_START_HOUR = 8;
export const OPERATING_END_HOUR = 20;
export const SLOT_INTERVAL_HOURS = 1;

export function getTodayLocalIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftIsoDate(isoDate, deltaDays) {
  const [yearStr, monthStr, dayStr] = String(isoDate).split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!year || !month || !day) {
    return isoDate;
  }

  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return shifted.toISOString().slice(0, 10);
}

export function getMondayIso(dateStr = getTodayLocalIso()) {
  const [yearStr, monthStr, dayStr] = String(dateStr).split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!year || !month || !day) {
    return getMondayIso(getTodayLocalIso());
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const dayOfWeek = utcDate.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  return shiftIsoDate(dateStr, diffToMonday);
}

export function buildWeekDays(weekStart) {
  const days = [];
  for (let offset = 0; offset < 7; offset += 1) {
    days.push(shiftIsoDate(weekStart, offset));
  }
  return days;
}

function buildHourlySlots() {
  const slots = [];
  for (
    let hour = OPERATING_START_HOUR;
    hour < OPERATING_END_HOUR;
    hour += SLOT_INTERVAL_HOURS
  ) {
    const start = `${String(hour).padStart(2, '0')}:00`;
    const end = `${String(hour + SLOT_INTERVAL_HOURS).padStart(2, '0')}:00`;
    slots.push({
      start,
      end,
      label: `${start} - ${end}`,
    });
  }
  return slots;
}

const HOURLY_SLOTS = buildHourlySlots();

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  timeZone: 'UTC',
});

const MONTH_DAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const RANGE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

function parseIsoUtc(isoDate) {
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  return new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr)));
}

function formatDayHeading(isoDate) {
  const date = parseIsoUtc(isoDate);
  return {
    weekday: WEEKDAY_FORMATTER.format(date),
    shortDate: MONTH_DAY_FORMATTER.format(date),
  };
}

function formatWeekRangeLabel(weekDays) {
  if (!weekDays || weekDays.length === 0) {
    return '';
  }
  const first = parseIsoUtc(weekDays[0]);
  const last = parseIsoUtc(weekDays[weekDays.length - 1]);
  return `${MONTH_DAY_FORMATTER.format(first)} – ${RANGE_FORMATTER.format(last)}`;
}

function findOverlappingBookingStatus(bookings, day, slotStart, slotEnd) {
  const matching = (bookings || []).filter(
    (booking) =>
      booking.status !== 'CANCELLED' &&
      booking.bookingDate === day &&
      booking.startTime < slotEnd &&
      booking.endTime > slotStart,
  );

  if (matching.length === 0) {
    return null;
  }

  if (matching.some((booking) => booking.status === 'CONFIRMED')) {
    return 'CONFIRMED';
  }

  return 'PENDING';
}

export default function WeeklyBookingCalendar({
  space,
  weekStart,
  days,
  bookings = [],
  loading = false,
  error = null,
  onRetry,
  onWeekChange,
  selectedSlot = null,
  onSlotSelect,
  todayIso = getTodayLocalIso(),
}) {
  const currentWeekMonday = getMondayIso(todayIso);
  const weekDays =
    Array.isArray(days) && days.length === 7 ? days : buildWeekDays(weekStart);

  return (
    <section
      className="weekly-calendar"
      aria-labelledby="weekly-calendar-heading"
    >
      <div className="calendar-toolbar">
        <div>
          <h2 id="weekly-calendar-heading" className="calendar-heading">
            Weekly Space Availability
          </h2>
          <p className="calendar-subheading">
            {space
              ? `${space.name}${space.capacity ? ` (Capacity: ${space.capacity})` : ''} · `
              : ''}
            {formatWeekRangeLabel(weekDays)} · Operating hours 08:00–20:00 (1-hour
            slots)
          </p>
        </div>

        <div
          className="calendar-nav-group"
          role="group"
          aria-label="Weekly calendar navigation"
        >
          <button
            type="button"
            className="button button-secondary button-sm"
            onClick={() => onWeekChange(shiftIsoDate(weekStart, -7))}
          >
            &larr; Previous Week
          </button>
          <button
            type="button"
            className="button button-secondary button-sm"
            onClick={() => onWeekChange(currentWeekMonday)}
            disabled={weekStart === currentWeekMonday}
          >
            Current Week
          </button>
          <button
            type="button"
            className="button button-secondary button-sm"
            onClick={() => onWeekChange(shiftIsoDate(weekStart, 7))}
          >
            Next Week &rarr;
          </button>
        </div>
      </div>

      <div className="calendar-legend" aria-label="Slot status legend">
        <span className="legend-item">
          <span className="legend-swatch legend-available" aria-hidden="true" />
          Available
        </span>
        <span className="legend-item">
          <span className="legend-swatch legend-selected" aria-hidden="true" />
          Selected
        </span>
        <span className="legend-item">
          <span className="legend-swatch legend-pending" aria-hidden="true" />
          Pending
        </span>
        <span className="legend-item">
          <span className="legend-swatch legend-confirmed" aria-hidden="true" />
          Confirmed
        </span>
        <span className="legend-item">
          <span className="legend-swatch legend-past" aria-hidden="true" />
          Past
        </span>
      </div>

      {!space && !loading && (
        <div className="calendar-empty" role="status">
          Select an active library space above to view its weekly availability.
        </div>
      )}

      {space && loading && (
        <p className="loading-banner" role="status">
          Loading weekly availability for {space.name}...
        </p>
      )}

      {space && !loading && error && (
        <div className="form-alert form-alert-error" role="alert">
          <span>{error}</span>{' '}
          {onRetry && (
            <button
              type="button"
              className="button button-secondary button-sm"
              onClick={onRetry}
            >
              Retry Availability
            </button>
          )}
        </div>
      )}

      {space && !loading && !error && (
        <div className="calendar-scroll">
          <table className="calendar-table">
            <thead>
              <tr>
                <th scope="col" className="calendar-time-col">
                  Time
                </th>
                {weekDays.map((day) => {
                  const heading = formatDayHeading(day);
                  const isToday = day === todayIso;
                  return (
                    <th
                      key={day}
                      scope="col"
                      className={`calendar-day-col${isToday ? ' calendar-day-today' : ''}`}
                    >
                      <span className="calendar-weekday">
                        {heading.weekday}
                      </span>
                      <span className="calendar-date-label">
                        {heading.shortDate}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {HOURLY_SLOTS.map((slot) => (
                <tr key={slot.start}>
                  <th scope="row" className="calendar-time-cell">
                    {slot.label}
                  </th>
                  {weekDays.map((day) => {
                    const bookedStatus = findOverlappingBookingStatus(
                      bookings,
                      day,
                      slot.start,
                      slot.end,
                    );
                    const isPast = day < todayIso;
                    const isSelected =
                      !bookedStatus &&
                      !isPast &&
                      selectedSlot?.date === day &&
                      selectedSlot?.startTime === slot.start &&
                      selectedSlot?.endTime === slot.end;

                    let slotClass = 'cal-slot-available';
                    let statusText = 'Available';
                    let disabled = false;

                    if (bookedStatus === 'CONFIRMED') {
                      slotClass = 'cal-slot-confirmed';
                      statusText = 'Confirmed';
                      disabled = true;
                    } else if (bookedStatus === 'PENDING') {
                      slotClass = 'cal-slot-pending';
                      statusText = 'Pending';
                      disabled = true;
                    } else if (isPast) {
                      slotClass = 'cal-slot-past';
                      statusText = 'Past';
                      disabled = true;
                    } else if (isSelected) {
                      slotClass = 'cal-slot-selected';
                      statusText = 'Selected';
                    }

                    return (
                      <td key={`${day}-${slot.start}`} className="calendar-cell">
                        <button
                          type="button"
                          className={`cal-slot ${slotClass}`}
                          disabled={disabled}
                          aria-pressed={!disabled ? isSelected : undefined}
                          aria-label={`${day} ${slot.start} to ${slot.end}: ${statusText}`}
                          onClick={() => {
                            if (!disabled && onSlotSelect) {
                              onSlotSelect(day, slot.start, slot.end);
                            }
                          }}
                        >
                          {statusText}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
