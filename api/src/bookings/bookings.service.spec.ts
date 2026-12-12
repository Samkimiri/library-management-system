import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BookingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BookingsService } from './bookings.service';

describe('BookingsService', () => {
  let service: BookingsService;

  const mockTx = {
    space: {
      findUnique: jest.fn(),
    },
    booking: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  };

  const mockPrisma = {
    space: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    booking: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(
      async (callback: (tx: typeof mockTx) => Promise<unknown>) =>
        callback(mockTx),
    ),
  };

  const futureDate = '2099-12-20';

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
  });

  it('lists active spaces ordered by name', async () => {
    const spaces = [{ id: 's1', name: 'Quiet Study Room', isActive: true }];
    mockPrisma.space.findMany.mockResolvedValue(spaces);

    const result = await service.findActiveSpaces();
    expect(result).toEqual(spaces);
    expect(mockPrisma.space.findMany).toHaveBeenCalledWith({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  });

  it('creates a PENDING booking inside a Serializable transaction with extended timeouts and preserves user/space response', async () => {
    const space = {
      id: 's1',
      name: 'Quiet Study Room',
      capacity: 4,
      isActive: true,
    };
    mockTx.space.findUnique.mockResolvedValue(space);
    mockTx.booking.findFirst.mockResolvedValue(null);
    const created = {
      id: 'bk1',
      userId: 'u1',
      spaceId: 's1',
      status: BookingStatus.PENDING,
      startTime: '09:00',
      endTime: '10:00',
      user: {
        id: 'u1',
        name: 'Test Patron',
        email: 'patron@example.com',
        role: 'PATRON',
      },
    };
    mockTx.booking.create.mockResolvedValue(created);

    const result = await service.create('u1', {
      spaceId: 's1',
      date: futureDate,
      startTime: '09:00',
      endTime: '10:00',
    });

    expect(result).toEqual({
      ...created,
      space,
    });
    expect(mockPrisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 10000,
      timeout: 20000,
    });
    expect(mockTx.booking.findFirst).toHaveBeenCalledWith({
      where: {
        spaceId: 's1',
        bookingDate: new Date('2099-12-20T00:00:00.000Z'),
        status: { not: BookingStatus.CANCELLED },
        startTime: { lt: '10:00' },
        endTime: { gt: '09:00' },
      },
      select: { id: true },
    });
    expect(mockTx.booking.create).toHaveBeenCalledWith({
      data: {
        userId: 'u1',
        spaceId: 's1',
        bookingDate: new Date('2099-12-20T00:00:00.000Z'),
        startTime: '09:00',
        endTime: '10:00',
        status: BookingStatus.PENDING,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });
  });

  it('throws ConflictException (409) when an overlapping non-cancelled booking exists', async () => {
    mockTx.space.findUnique.mockResolvedValue({
      id: 's1',
      name: 'Quiet Study Room',
      isActive: true,
    });
    mockTx.booking.findFirst.mockResolvedValue({ id: 'existing-booking' });

    await expect(
      service.create('u1', {
        spaceId: 's1',
        date: futureDate,
        startTime: '09:30',
        endTime: '10:30',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws ConflictException (409) when Serializable transaction hits P2034 or 40001 conflict', async () => {
    mockPrisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Write conflict', {
        code: 'P2034',
        clientVersion: '6.19.3',
      }),
    );

    await expect(
      service.create('u1', {
        spaceId: 's1',
        date: futureDate,
        startTime: '10:00',
        endTime: '11:00',
      }),
    ).rejects.toThrow(ConflictException);

    mockPrisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientUnknownRequestError(
        'ERROR: could not serialize access due to concurrent update (40001)',
        { clientVersion: '6.19.3' },
      ),
    );

    await expect(
      service.create('u1', {
        spaceId: 's1',
        date: futureDate,
        startTime: '10:00',
        endTime: '11:00',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('does not convert transient connectivity or transaction timeout errors (P1001/P1017/P2024/P2028) into 409 Conflict', async () => {
    for (const code of ['P1001', 'P1017', 'P2024', 'P2028']) {
      const transientError = new Prisma.PrismaClientKnownRequestError(
        `Simulated transient Prisma error ${code}`,
        {
          code,
          clientVersion: '6.19.3',
        },
      );
      mockPrisma.$transaction.mockRejectedValueOnce(transientError);

      await expect(
        service.create('u1', {
          spaceId: 's1',
          date: futureDate,
          startTime: '11:00',
          endTime: '12:00',
        }),
      ).rejects.toMatchObject({ code });
    }
  });

  it('handles two concurrent overlapping booking submissions deterministically (one succeeds, competing request gets 409 Conflict)', async () => {
    const space = {
      id: 's1',
      name: 'Quiet Study Room',
      capacity: 4,
      isActive: true,
    };
    mockTx.space.findUnique.mockResolvedValue(space);
    mockTx.booking.findFirst.mockResolvedValue(null);
    const created = {
      id: 'bk-concurrent-1',
      userId: 'u1',
      spaceId: 's1',
      status: BookingStatus.PENDING,
      startTime: '12:00',
      endTime: '13:00',
      user: {
        id: 'u1',
        name: 'Patron One',
        email: 'patron1@example.com',
        role: 'PATRON',
      },
    };
    mockTx.booking.create.mockResolvedValueOnce(created);

    // First concurrent call commits inside $transaction; second concurrent call hits P2034 write conflict
    mockPrisma.$transaction
      .mockImplementationOnce(
        async (callback: (tx: typeof mockTx) => Promise<unknown>) =>
          callback(mockTx),
      )
      .mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('Write conflict', {
          code: 'P2034',
          clientVersion: '6.19.3',
        }),
      );

    const outcomes = await Promise.allSettled([
      service.create('u1', {
        spaceId: 's1',
        date: futureDate,
        startTime: '12:00',
        endTime: '13:00',
      }),
      service.create('u2', {
        spaceId: 's1',
        date: futureDate,
        startTime: '12:00',
        endTime: '13:00',
      }),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
    const rejected = outcomes.filter((o) => o.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(fulfilled[0].value).toEqual({ ...created, space });
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(ConflictException);
  });

  it('rejects past dates, invalid calendar dates, and endTime <= startTime', async () => {
    await expect(
      service.create('u1', {
        spaceId: 's1',
        date: '2020-01-01',
        startTime: '09:00',
        endTime: '10:00',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create('u1', {
        spaceId: 's1',
        date: '2099-02-30',
        startTime: '09:00',
        endTime: '10:00',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create('u1', {
        spaceId: 's1',
        date: futureDate,
        startTime: '10:00',
        endTime: '10:00',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException for missing space and BadRequestException for inactive space', async () => {
    mockTx.space.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.create('u1', {
        spaceId: 'missing',
        date: futureDate,
        startTime: '09:00',
        endTime: '10:00',
      }),
    ).rejects.toThrow(NotFoundException);

    mockTx.space.findUnique.mockResolvedValueOnce({
      id: 's-inactive',
      name: 'Closed Room',
      isActive: false,
    });
    await expect(
      service.create('u1', {
        spaceId: 's-inactive',
        date: futureDate,
        startTime: '09:00',
        endTime: '10:00',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('lists all bookings ordered by date and time', async () => {
    mockPrisma.booking.findMany.mockResolvedValue([{ id: 'bk1' }]);
    const result = await service.findAll();
    expect(result).toEqual([{ id: 'bk1' }]);
    expect(mockPrisma.booking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [
          { bookingDate: 'asc' },
          { startTime: 'asc' },
          { createdAt: 'desc' },
        ],
      }),
    );
  });

  describe('getAvailability', () => {
    it('returns exactly seven days, queries only the selected space excluding CANCELLED, and omits PII/IDs', async () => {
      mockPrisma.space.findUnique.mockResolvedValue({
        id: 's1',
        name: 'Quiet Study Room',
        isActive: true,
      });
      mockPrisma.booking.findMany.mockResolvedValue([
        {
          id: 'should-be-stripped',
          userId: 'user-secret',
          user: { name: 'Secret Patron', email: 'secret@example.com' },
          spaceId: 's1',
          bookingDate: new Date('2026-12-15T00:00:00.000Z'),
          startTime: '09:00',
          endTime: '10:00',
          status: BookingStatus.CONFIRMED,
        },
      ]);

      const result = await service.getAvailability({
        spaceId: 's1',
        weekStart: '2026-12-14',
      });

      expect(result.days).toEqual([
        '2026-12-14',
        '2026-12-15',
        '2026-12-16',
        '2026-12-17',
        '2026-12-18',
        '2026-12-19',
        '2026-12-20',
      ]);
      expect(result.days).toHaveLength(7);
      expect(result.weekStart).toBe('2026-12-14');
      expect(result.weekEnd).toBe('2026-12-20');
      expect(result.bookings).toEqual([
        {
          spaceId: 's1',
          bookingDate: '2026-12-15',
          startTime: '09:00',
          endTime: '10:00',
          status: BookingStatus.CONFIRMED,
        },
      ]);
      expect(Object.keys(result.bookings[0]).sort()).toEqual([
        'bookingDate',
        'endTime',
        'spaceId',
        'startTime',
        'status',
      ]);
      expect(mockPrisma.booking.findMany).toHaveBeenCalledWith({
        where: {
          spaceId: 's1',
          bookingDate: {
            gte: new Date('2026-12-14T00:00:00.000Z'),
            lte: new Date('2026-12-20T00:00:00.000Z'),
          },
          status: { not: BookingStatus.CANCELLED },
        },
        select: {
          spaceId: true,
          bookingDate: true,
          startTime: true,
          endTime: true,
          status: true,
        },
        orderBy: [{ bookingDate: 'asc' }, { startTime: 'asc' }],
      });
    });

    it('rejects non-Monday, malformed, or invalid calendar weekStart values', async () => {
      // 2026-12-15 is a Tuesday
      await expect(
        service.getAvailability({ spaceId: 's1', weekStart: '2026-12-15' }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.getAvailability({ spaceId: 's1', weekStart: 'not-a-date' }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.getAvailability({ spaceId: 's1', weekStart: '2026-02-30' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException for unknown space and BadRequestException for inactive space', async () => {
      mockPrisma.space.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.getAvailability({ spaceId: 'missing', weekStart: '2026-12-14' }),
      ).rejects.toThrow(NotFoundException);

      mockPrisma.space.findUnique.mockResolvedValueOnce({
        id: 's-inactive',
        name: 'Closed Room',
        isActive: false,
      });
      await expect(
        service.getAvailability({
          spaceId: 's-inactive',
          weekStart: '2026-12-14',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateStatus', () => {
    it('allows librarian status updates to CONFIRMED and CANCELLED', async () => {
      mockPrisma.booking.findUnique.mockResolvedValueOnce({
        id: 'bk1',
        spaceId: 's1',
        bookingDate: new Date('2099-12-20T00:00:00.000Z'),
        startTime: '09:00',
        endTime: '10:00',
        status: BookingStatus.PENDING,
      });
      mockPrisma.booking.update.mockResolvedValueOnce({
        id: 'bk1',
        status: BookingStatus.CONFIRMED,
      });

      const confirmed = await service.updateStatus('bk1', {
        status: BookingStatus.CONFIRMED,
      });
      expect(confirmed.status).toBe(BookingStatus.CONFIRMED);

      mockPrisma.booking.findUnique.mockResolvedValueOnce({
        id: 'bk1',
        spaceId: 's1',
        bookingDate: new Date('2099-12-20T00:00:00.000Z'),
        startTime: '09:00',
        endTime: '10:00',
        status: BookingStatus.CONFIRMED,
      });
      mockPrisma.booking.update.mockResolvedValueOnce({
        id: 'bk1',
        status: BookingStatus.CANCELLED,
      });

      const cancelled = await service.updateStatus('bk1', {
        status: BookingStatus.CANCELLED,
      });
      expect(cancelled.status).toBe(BookingStatus.CANCELLED);
    });

    it('rejects unknown booking ID and invalid target status', async () => {
      mockPrisma.booking.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.updateStatus('missing', { status: BookingStatus.CONFIRMED }),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.updateStatus('bk1', { status: BookingStatus.PENDING }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects re-confirming a cancelled booking if another active booking occupies the slot', async () => {
      mockPrisma.booking.findUnique.mockResolvedValueOnce({
        id: 'bk1',
        spaceId: 's1',
        bookingDate: new Date('2099-12-20T00:00:00.000Z'),
        startTime: '09:00',
        endTime: '10:00',
        status: BookingStatus.CANCELLED,
      });
      mockPrisma.booking.findFirst.mockResolvedValueOnce({ id: 'bk2' });

      await expect(
        service.updateStatus('bk1', { status: BookingStatus.CONFIRMED }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findMine', () => {
    it('returns only the authenticated patron bookings with space details ordered newest first', async () => {
      const patronBookings = [
        {
          id: 'bk-2',
          userId: 'user-patron-1',
          spaceId: 's1',
          space: { id: 's1', name: 'Quiet Study Room' },
          bookingDate: new Date('2099-12-22T00:00:00.000Z'),
          startTime: '11:00',
          endTime: '12:00',
          status: BookingStatus.CONFIRMED,
        },
      ];
      mockPrisma.booking.findMany.mockResolvedValueOnce(patronBookings);

      const result = await service.findMine('user-patron-1');

      expect(result).toEqual(patronBookings);
      expect(mockPrisma.booking.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-patron-1' },
        orderBy: [{ createdAt: 'desc' }, { bookingDate: 'desc' }],
        include: {
          space: true,
        },
      });
    });
  });
});
