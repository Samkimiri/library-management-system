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
    },
    booking: {
      findMany: jest.fn(),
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

  it('creates a PENDING booking inside a Serializable transaction when no overlap exists', async () => {
    mockTx.space.findUnique.mockResolvedValue({
      id: 's1',
      name: 'Quiet Study Room',
      isActive: true,
    });
    mockTx.booking.findFirst.mockResolvedValue(null);
    const created = {
      id: 'bk1',
      userId: 'u1',
      spaceId: 's1',
      status: BookingStatus.PENDING,
      startTime: '09:00',
      endTime: '10:00',
    };
    mockTx.booking.create.mockResolvedValue(created);

    const result = await service.create('u1', {
      spaceId: 's1',
      date: futureDate,
      startTime: '09:00',
      endTime: '10:00',
    });

    expect(result).toEqual(created);
    expect(mockPrisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(mockTx.booking.findFirst).toHaveBeenCalledWith({
      where: {
        spaceId: 's1',
        bookingDate: new Date('2099-12-20T00:00:00.000Z'),
        status: { not: BookingStatus.CANCELLED },
        startTime: { lt: '10:00' },
        endTime: { gt: '09:00' },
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

  it('throws ConflictException (409) when Serializable transaction hits P2034 conflict', async () => {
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
});
