import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildWeekDays,
  getMondayIso,
  getTodayLocalIso,
  shiftIsoDate,
} from '../components/WeeklyBookingCalendar';
import { AuthProvider } from '../context/AuthContext';
import SpaceBookingPage from './SpaceBookingPage';

const SPACES = [
  { id: 'space-1', name: 'Computer Workstation', capacity: 1 },
  { id: 'space-2', name: 'Quiet Study Room', capacity: 4 },
];

function jsonResponse(body, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
}

function renderSpaceBooking() {
  return render(
    <AuthProvider>
      <SpaceBookingPage />
    </AuthProvider>,
  );
}

describe('SpaceBookingPage', () => {
  const currentMonday = getMondayIso(getTodayLocalIso());
  const nextMonday = shiftIsoDate(currentMonday, 7);

  beforeEach(() => {
    localStorage.setItem('access_token', 'patron-jwt-token');
    localStorage.setItem(
      'user',
      JSON.stringify({ id: 'u1', name: 'Patron', role: 'PATRON' }),
    );
  });

  it('loads study spaces, fetches availability, switches spaces, pre-fills slot, submits booking, and refreshes calendar', async () => {
    const user = userEvent.setup();
    let bookingsStore = [];

    const fetchMock = vi.fn((url, options = {}) => {
      const targetUrl = String(url);

      if (targetUrl.endsWith('/bookings/spaces')) {
        return jsonResponse(SPACES, 200);
      }

      if (targetUrl.includes('/bookings/availability')) {
        const parsed = new URL(targetUrl);
        const reqSpaceId = parsed.searchParams.get('spaceId');
        const reqWeekStart = parsed.searchParams.get('weekStart');
        return jsonResponse(
          {
            spaceId: reqSpaceId,
            weekStart: reqWeekStart,
            weekEnd: shiftIsoDate(reqWeekStart, 6),
            days: buildWeekDays(reqWeekStart),
            bookings: bookingsStore.filter((b) => b.spaceId === reqSpaceId),
          },
          200,
        );
      }

      if (targetUrl.endsWith('/bookings') && options.method === 'POST') {
        const payload = JSON.parse(options.body);
        bookingsStore = [
          ...bookingsStore,
          {
            spaceId: payload.spaceId,
            bookingDate: payload.date,
            startTime: payload.startTime,
            endTime: payload.endTime,
            status: 'PENDING',
          },
        ];
        return jsonResponse(
          {
            id: 'booking-new-1',
            spaceId: payload.spaceId,
            bookingDate: payload.date,
            startTime: payload.startTime,
            endTime: payload.endTime,
            status: 'PENDING',
            space: SPACES.find((s) => s.id === payload.spaceId),
          },
          201,
        );
      }

      return jsonResponse({ message: 'Not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderSpaceBooking();

    const spaceSelect = await screen.findByLabelText('Library Space');
    await waitFor(() => {
      expect(spaceSelect).toHaveValue('space-1');
    });

    expect(
      screen.getByRole('option', { name: 'Computer Workstation (Capacity: 1)' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Quiet Study Room (Capacity: 4)' }),
    ).toBeInTheDocument();

    // Switch active space to Quiet Study Room
    await user.selectOptions(spaceSelect, 'space-2');
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('spaceId=space-2'),
        expect.objectContaining({
          headers: { Authorization: 'Bearer patron-jwt-token' },
        }),
      );
    });

    // Navigate to next week so slots are strictly in the future
    await user.click(screen.getByRole('button', { name: /Next Week/i }));
    const slotButton = await screen.findByRole('button', {
      name: `${nextMonday} 10:00 to 11:00: Available`,
    });

    await user.click(slotButton);

    expect(screen.getByLabelText('Booking Date')).toHaveValue(nextMonday);
    expect(screen.getByLabelText('Start Time')).toHaveValue('10:00');
    expect(screen.getByLabelText('End Time')).toHaveValue('11:00');

    await user.click(
      screen.getByRole('button', { name: 'Submit Booking Request' }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Space booking submitted',
    );
    expect(screen.getByRole('status')).toHaveTextContent('booking-new-1');

    // Calendar refreshes automatically and shows newly created booking as disabled Pending
    const bookedSlot = await screen.findByRole('button', {
      name: `${nextMonday} 10:00 to 11:00: Pending`,
    });
    expect(bookedSlot).toBeDisabled();
  });

  it('displays HTTP 409 conflict and HTTP 503 database-unavailable alerts cleanly', async () => {
    const user = userEvent.setup();
    let mode = '409';

    const fetchMock = vi.fn((url, options = {}) => {
      const targetUrl = String(url);
      if (targetUrl.endsWith('/bookings/spaces')) {
        return jsonResponse(SPACES, 200);
      }
      if (targetUrl.includes('/bookings/availability')) {
        const parsed = new URL(targetUrl);
        const reqWeekStart = parsed.searchParams.get('weekStart');
        return jsonResponse(
          {
            spaceId: 'space-1',
            weekStart: reqWeekStart,
            weekEnd: shiftIsoDate(reqWeekStart, 6),
            days: buildWeekDays(reqWeekStart),
            bookings: [],
          },
          200,
        );
      }
      if (targetUrl.endsWith('/bookings') && options.method === 'POST') {
        if (mode === '409') {
          return jsonResponse(
            {
              statusCode: 409,
              message: 'The selected time slot overlaps with an existing booking',
            },
            409,
          );
        }
        return jsonResponse(
          {
            statusCode: 503,
            error: 'Service Unavailable',
            message:
              'Database temporarily unavailable. Please retry your request shortly.',
          },
          503,
        );
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderSpaceBooking();

    await waitFor(() => {
      expect(screen.getByLabelText('Library Space')).toHaveValue('space-1');
    });

    await user.click(screen.getByRole('button', { name: /Next Week/i }));
    await user.click(
      await screen.findByRole('button', {
        name: `${nextMonday} 10:00 to 11:00: Available`,
      }),
    );

    const availCallsBefore = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/bookings/availability'),
    ).length;

    await user.click(
      screen.getByRole('button', { name: 'Submit Booking Request' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The selected time slot overlaps with an existing booking',
    );
    await waitFor(() => {
      const availCallsAfter = fetchMock.mock.calls.filter(([u]) =>
        String(u).includes('/bookings/availability'),
      ).length;
      expect(availCallsAfter).toBeGreaterThan(availCallsBefore);
    });

    mode = '503';
    await user.click(
      screen.getByRole('button', { name: 'Submit Booking Request' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Database temporarily unavailable. Please retry your request shortly.',
    );
  });

  it('handles loading, empty spaces, and spaces fetch errors with retry', async () => {
    const user = userEvent.setup();
    let shouldFailSpaces = true;

    const fetchMock = vi.fn((url) => {
      const targetUrl = String(url);
      if (targetUrl.endsWith('/bookings/spaces')) {
        if (shouldFailSpaces) {
          return jsonResponse({}, 503);
        }
        return jsonResponse([], 200);
      }
      return jsonResponse({}, 200);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderSpaceBooking();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to load study spaces (status 503).',
    );

    shouldFailSpaces = false;
    await user.click(screen.getByRole('button', { name: 'Retry Spaces' }));

    expect(
      await screen.findByText(
        'Select an active library space above to view its weekly availability.',
      ),
    ).toBeInTheDocument();
  });
});
