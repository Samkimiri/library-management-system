import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import AdminBookingsPage from './AdminBookingsPage';

const INITIAL_BOOKING = {
  id: 'booking-1',
  bookingDate: '2026-12-14T00:00:00.000Z',
  startTime: '10:00',
  endTime: '11:00',
  status: 'PENDING',
  space: { id: 'space-1', name: 'Quiet Study Room' },
  user: {
    id: 'user-1',
    name: 'Alice Patron',
    email: 'alice@example.com',
    role: 'PATRON',
  },
};

function jsonResponse(body, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
}

function renderAdminBookings() {
  return render(
    <AuthProvider>
      <AdminBookingsPage />
    </AuthProvider>,
  );
}

describe('AdminBookingsPage', () => {
  beforeEach(() => {
    localStorage.setItem('access_token', 'librarian-jwt-token');
    localStorage.setItem(
      'user',
      JSON.stringify({ id: 'lib-1', name: 'Librarian', role: 'LIBRARIAN' }),
    );
  });

  it('fetches and lists bookings with Bearer Authorization header and shows loading/empty states', async () => {
    const fetchMock = vi.fn(() => jsonResponse([], 200));
    vi.stubGlobal('fetch', fetchMock);

    renderAdminBookings();

    expect(screen.getByText('Loading bookings...')).toBeInTheDocument();
    expect(
      await screen.findByText('No space bookings yet'),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/bookings',
      expect.objectContaining({
        headers: { Authorization: 'Bearer librarian-jwt-token' },
      }),
    );
  });

  it('displays loading errors and supports Retry via Try Again', async () => {
    const user = userEvent.setup();
    let fail = true;

    const fetchMock = vi.fn(() =>
      fail ? jsonResponse({}, 503) : jsonResponse([INITIAL_BOOKING], 200),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderAdminBookings();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to load bookings (status 503).',
    );

    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try Again' }));

    expect(await screen.findByText('Quiet Study Room')).toBeInTheDocument();
    expect(
      screen.getByText('Alice Patron (alice@example.com)'),
    ).toBeInTheDocument();
  });

  it('disables row buttons while updating, confirms a booking, and cancels a booking', async () => {
    const user = userEvent.setup();
    let resolvePatch;

    const fetchMock = vi.fn((url, options = {}) => {
      const targetUrl = String(url);
      if (targetUrl.endsWith('/bookings') && !options.method) {
        return jsonResponse([INITIAL_BOOKING], 200);
      }

      if (
        targetUrl.endsWith('/bookings/booking-1/status') &&
        options.method === 'PATCH'
      ) {
        const body = JSON.parse(options.body);
        if (body.status === 'CONFIRMED') {
          return new Promise((resolve) => {
            resolvePatch = resolve;
          });
        }
        return jsonResponse({ ...INITIAL_BOOKING, status: 'CANCELLED' }, 200);
      }

      return jsonResponse({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderAdminBookings();

    await screen.findByText('Quiet Study Room');

    const confirmBtn = screen.getByRole('button', { name: 'Confirm' });
    await user.click(confirmBtn);

    // Buttons should disable and show Updating... while PATCH is in flight
    await waitFor(() => {
      const updatingButtons = screen.getAllByRole('button', {
        name: 'Updating...',
      });
      expect(updatingButtons).toHaveLength(2);
      expect(updatingButtons[0]).toBeDisabled();
      expect(updatingButtons[1]).toBeDisabled();
    });

    resolvePatch({
      ok: true,
      status: 200,
      json: async () => ({ ...INITIAL_BOOKING, status: 'CONFIRMED' }),
    });

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Booking for Quiet Study Room updated to CONFIRMED.',
    );
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();

    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    expect(cancelBtn).toBeEnabled();
    await user.click(cancelBtn);

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Booking for Quiet Study Room updated to CANCELLED.',
    );
    expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/bookings/booking-1/status',
      expect.objectContaining({
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer librarian-jwt-token',
        },
        body: JSON.stringify({ status: 'CONFIRMED' }),
      }),
    );
  });

  it('displays API error banners cleanly when status updates fail', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn((url, options = {}) => {
      const targetUrl = String(url);
      if (targetUrl.endsWith('/bookings') && !options.method) {
        return jsonResponse([INITIAL_BOOKING], 200);
      }
      if (targetUrl.endsWith('/bookings/booking-1/status')) {
        return jsonResponse(
          {
            statusCode: 503,
            message:
              'Database temporarily unavailable. Please retry your request shortly.',
          },
          503,
        );
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderAdminBookings();

    await screen.findByText('Quiet Study Room');
    await user.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Database temporarily unavailable. Please retry your request shortly.',
    );
    expect(screen.getByText('PENDING')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();
  });
});
