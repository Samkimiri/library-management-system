import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import MyActivityPage, {
  AUTO_REFRESH_INTERVAL_MS,
  formatCalendarDate,
} from './MyActivityPage';

function jsonResponse(body, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

function renderWithAuth() {
  localStorage.setItem('access_token', 'patron-jwt-token');
  localStorage.setItem(
    'user',
    JSON.stringify({
      id: 'user-patron-1',
      name: 'Grace Wanjiku',
      email: 'grace@example.com',
      role: 'PATRON',
    }),
  );

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/my-activity']}>
        <MyActivityPage />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('MyActivityPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('formats calendar dates without Africa/Nairobi one-day shifts', () => {
    expect(formatCalendarDate('2026-12-20T23:59:59.000Z')).toBe('20 Dec 2026');
    expect(formatCalendarDate('2026-12-20T00:00:00.000Z')).toBe('20 Dec 2026');
    expect(formatCalendarDate('2026-12-20')).toBe('20 Dec 2026');
    expect(formatCalendarDate(null)).toBeNull();
  });

  it('displays loading state, then renders borrow requests and space bookings with accurate dates and fines', async () => {
    let resolveBorrows;
    let resolveBookings;
    const borrowsPromise = new Promise((resolve) => {
      resolveBorrows = resolve;
    });
    const bookingsPromise = new Promise((resolve) => {
      resolveBookings = resolve;
    });

    const fetchMock = vi.fn((url) => {
      if (String(url).endsWith('/borrow-requests/mine')) {
        return borrowsPromise;
      }
      if (String(url).endsWith('/bookings/mine')) {
        return bookingsPromise;
      }
      return jsonResponse([]);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithAuth();

    expect(screen.getByText(/Loading your activity/i)).toBeInTheDocument();

    resolveBorrows(
      jsonResponse([
        {
          id: 'br-101',
          status: 'RETURNED',
          createdAt: '2026-12-10T09:00:00.000Z',
          dueDate: '2026-12-15T23:59:59.000Z',
          returnedAt: '2026-12-17T10:00:00.000Z',
          fineAmount: 100,
          books: [
            { id: 'b1', title: 'Dune' },
            { id: 'b2', title: 'Clean Code' },
          ],
        },
      ]),
    );
    resolveBookings(
      jsonResponse([
        {
          id: 'bk-201',
          bookingDate: '2026-12-22T00:00:00.000Z',
          startTime: '10:00',
          endTime: '11:00',
          status: 'CONFIRMED',
          space: { id: 's1', name: 'Quiet Study Room' },
        },
      ]),
    );

    expect(await screen.findByText('Dune, Clean Code')).toBeInTheDocument();
    expect(screen.getByText('br-101')).toBeInTheDocument();
    expect(screen.getByText('RETURNED')).toBeInTheDocument();
    expect(screen.getByText('15 Dec 2026')).toBeInTheDocument();
    expect(screen.getByText('KSh 100.00')).toBeInTheDocument();

    expect(screen.getByText('Quiet Study Room')).toBeInTheDocument();
    expect(screen.getByText('22 Dec 2026')).toBeInTheDocument();
    expect(screen.getByText(/10:00\s*–\s*11:00/)).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
    expect(screen.getByText('bk-201')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/borrow-requests\/mine$/),
      expect.objectContaining({
        headers: { Authorization: 'Bearer patron-jwt-token' },
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/bookings\/mine$/),
      expect.objectContaining({
        headers: { Authorization: 'Bearer patron-jwt-token' },
      }),
    );
  });

  it('updates status badges on manual Refresh and cleans up the 30-second auto-refresh interval on unmount', async () => {
    let borrowCall = 0;
    let bookingCall = 0;

    const fetchMock = vi.fn((url) => {
      if (String(url).endsWith('/borrow-requests/mine')) {
        borrowCall += 1;
        return jsonResponse([
          {
            id: 'br-500',
            status: borrowCall === 1 ? 'PENDING' : 'APPROVED',
            createdAt: '2026-12-12T08:00:00.000Z',
            dueDate: borrowCall === 1 ? null : '2026-12-26T23:59:59.000Z',
            returnedAt: null,
            fineAmount: 0,
            books: [{ id: 'b1', title: 'Neuromancer' }],
          },
        ]);
      }
      if (String(url).endsWith('/bookings/mine')) {
        bookingCall += 1;
        return jsonResponse([
          {
            id: 'bk-500',
            bookingDate: '2026-12-23T00:00:00.000Z',
            startTime: '14:00',
            endTime: '15:00',
            status: bookingCall === 1 ? 'PENDING' : 'CONFIRMED',
            space: { id: 's2', name: 'Group Discussion Room' },
          },
        ]);
      }
      return jsonResponse([]);
    });
    vi.stubGlobal('fetch', fetchMock);

    const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');
    const user = userEvent.setup();

    const { unmount } = renderWithAuth();

    expect(await screen.findByText('Neuromancer')).toBeInTheDocument();
    expect(screen.getAllByText('PENDING')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: /^Refresh$/i }));

    await waitFor(() => {
      expect(screen.getByText('APPROVED')).toBeInTheDocument();
      expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
    });
    expect(screen.getByText('26 Dec 2026')).toBeInTheDocument();

    unmount();
    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  it('auto-refreshes every 30 seconds while mounted', async () => {
    vi.useFakeTimers();

    let callRound = 0;
    const fetchMock = vi.fn((url) => {
      if (String(url).endsWith('/borrow-requests/mine')) {
        callRound += 1;
        return jsonResponse([
          {
            id: 'br-auto',
            status: callRound >= 2 ? 'BORROWED' : 'PENDING',
            createdAt: '2026-12-12T08:00:00.000Z',
            dueDate: '2026-12-24T23:59:59.000Z',
            returnedAt: null,
            fineAmount: 0,
            books: [{ id: 'b1', title: 'Sapiens' }],
          },
        ]);
      }
      return jsonResponse([]);
    });
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = renderWithAuth();

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByText('PENDING')).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(AUTO_REFRESH_INTERVAL_MS);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText('BORROWED')).toBeInTheDocument();
    unmount();
  });

  it('renders error and empty states cleanly', async () => {
    const fetchMock = vi.fn((url) => {
      if (String(url).endsWith('/borrow-requests/mine')) {
        return jsonResponse(
          { message: 'Database temporarily unavailable.' },
          503,
        );
      }
      return jsonResponse([]);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithAuth();

    expect(
      await screen.findByText(/Could not load your borrow requests/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Database temporarily unavailable\./i),
    ).toBeInTheDocument();
    expect(screen.getByText(/No space bookings yet/i)).toBeInTheDocument();
  });
});
