import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import WeeklyBookingCalendar from './WeeklyBookingCalendar';

const SAMPLE_SPACE = {
  id: 'space-1',
  name: 'Quiet Study Room',
  capacity: 4,
};

const WEEK_DAYS = [
  '2026-12-07',
  '2026-12-08',
  '2026-12-09',
  '2026-12-10',
  '2026-12-11',
  '2026-12-12',
  '2026-12-13',
];

describe('WeeklyBookingCalendar', () => {
  it('renders Monday through Sunday headers and hourly slots from 08:00 to 20:00', () => {
    render(
      <WeeklyBookingCalendar
        space={SAMPLE_SPACE}
        weekStart="2026-12-07"
        days={WEEK_DAYS}
        bookings={[]}
        onWeekChange={vi.fn()}
        onSlotSelect={vi.fn()}
        todayIso="2026-12-10"
      />,
    );

    expect(screen.getByText('Mon')).toBeInTheDocument();
    expect(screen.getByText('Tue')).toBeInTheDocument();
    expect(screen.getByText('Wed')).toBeInTheDocument();
    expect(screen.getByText('Thu')).toBeInTheDocument();
    expect(screen.getByText('Fri')).toBeInTheDocument();
    expect(screen.getByText('Sat')).toBeInTheDocument();
    expect(screen.getByText('Sun')).toBeInTheDocument();

    expect(
      screen.getByRole('rowheader', { name: '08:00 - 09:00' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('rowheader', { name: '19:00 - 20:00' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(13);
  });

  it('triggers Previous Week, Current Week, and Next Week navigation callbacks', async () => {
    const user = userEvent.setup();
    const onWeekChange = vi.fn();

    const { rerender } = render(
      <WeeklyBookingCalendar
        space={SAMPLE_SPACE}
        weekStart="2026-12-07"
        days={WEEK_DAYS}
        bookings={[]}
        onWeekChange={onWeekChange}
        onSlotSelect={vi.fn()}
        todayIso="2026-12-10"
      />,
    );

    expect(screen.getByRole('button', { name: 'Current Week' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /Previous Week/i }));
    expect(onWeekChange).toHaveBeenCalledWith('2026-11-30');

    await user.click(screen.getByRole('button', { name: /Next Week/i }));
    expect(onWeekChange).toHaveBeenCalledWith('2026-12-14');

    rerender(
      <WeeklyBookingCalendar
        space={SAMPLE_SPACE}
        weekStart="2026-12-14"
        bookings={[]}
        onWeekChange={onWeekChange}
        onSlotSelect={vi.fn()}
        todayIso="2026-12-10"
      />,
    );

    const currentWeekBtn = screen.getByRole('button', {
      name: 'Current Week',
    });
    expect(currentWeekBtn).toBeEnabled();
    await user.click(currentWeekBtn);
    expect(onWeekChange).toHaveBeenCalledWith('2026-12-07');
  });

  it('distinguishes available, selected, pending, confirmed, past, and cancelled slots cleanly', async () => {
    const user = userEvent.setup();
    const onSlotSelect = vi.fn();

    render(
      <WeeklyBookingCalendar
        space={SAMPLE_SPACE}
        weekStart="2026-12-07"
        days={WEEK_DAYS}
        bookings={[
          {
            spaceId: 'space-1',
            bookingDate: '2026-12-11',
            startTime: '09:00',
            endTime: '10:00',
            status: 'PENDING',
          },
          {
            spaceId: 'space-1',
            bookingDate: '2026-12-11',
            startTime: '10:00',
            endTime: '11:00',
            status: 'CONFIRMED',
          },
          {
            spaceId: 'space-1',
            bookingDate: '2026-12-11',
            startTime: '11:00',
            endTime: '12:00',
            status: 'CANCELLED',
          },
        ]}
        selectedSlot={{
          date: '2026-12-12',
          startTime: '14:00',
          endTime: '15:00',
        }}
        onWeekChange={vi.fn()}
        onSlotSelect={onSlotSelect}
        todayIso="2026-12-10"
      />,
    );

    // Past date (2026-12-08 < 2026-12-10) is disabled
    const pastSlot = screen.getByRole('button', {
      name: '2026-12-08 09:00 to 10:00: Past',
    });
    expect(pastSlot).toBeDisabled();

    // PENDING booking is disabled and not clickable
    const pendingSlot = screen.getByRole('button', {
      name: '2026-12-11 09:00 to 10:00: Pending',
    });
    expect(pendingSlot).toBeDisabled();
    await user.click(pendingSlot);
    expect(onSlotSelect).not.toHaveBeenCalled();

    // CONFIRMED booking is disabled and not clickable
    const confirmedSlot = screen.getByRole('button', {
      name: '2026-12-11 10:00 to 11:00: Confirmed',
    });
    expect(confirmedSlot).toBeDisabled();
    await user.click(confirmedSlot);
    expect(onSlotSelect).not.toHaveBeenCalled();

    // Selected available slot exposes pressed state
    const selectedSlotBtn = screen.getByRole('button', {
      name: '2026-12-12 14:00 to 15:00: Selected',
    });
    expect(selectedSlotBtn).toBeEnabled();
    expect(selectedSlotBtn).toHaveAttribute('aria-pressed', 'true');

    // CANCELLED booking does not block the slot and remains selectable
    const freedSlotBtn = screen.getByRole('button', {
      name: '2026-12-11 11:00 to 12:00: Available',
    });
    expect(freedSlotBtn).toBeEnabled();
    await user.click(freedSlotBtn);
    expect(onSlotSelect).toHaveBeenCalledWith('2026-12-11', '11:00', '12:00');
  });

  it('renders empty, loading, and error retry states', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const { rerender } = render(
      <WeeklyBookingCalendar
        space={null}
        weekStart="2026-12-07"
        onWeekChange={vi.fn()}
        todayIso="2026-12-10"
      />,
    );
    expect(
      screen.getByText(
        'Select an active library space above to view its weekly availability.',
      ),
    ).toBeInTheDocument();

    rerender(
      <WeeklyBookingCalendar
        space={SAMPLE_SPACE}
        weekStart="2026-12-07"
        loading
        onWeekChange={vi.fn()}
        todayIso="2026-12-10"
      />,
    );
    expect(
      screen.getByText('Loading weekly availability for Quiet Study Room...'),
    ).toBeInTheDocument();

    rerender(
      <WeeklyBookingCalendar
        space={SAMPLE_SPACE}
        weekStart="2026-12-07"
        error="Database temporarily unavailable."
        onRetry={onRetry}
        onWeekChange={vi.fn()}
        todayIso="2026-12-10"
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Database temporarily unavailable.',
    );
    await user.click(screen.getByRole('button', { name: 'Retry Availability' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
