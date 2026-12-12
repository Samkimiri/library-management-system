import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BorrowStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BorrowRequestsService } from './borrow-requests.service';

describe('BorrowRequestsService', () => {
  let service: BorrowRequestsService;
  const mockPrisma = {
    book: {
      findMany: jest.fn(),
    },
    borrowRequest: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const originalFineRate = process.env.FINE_RATE_PER_DAY;

  beforeEach(async () => {
    jest.clearAllMocks();
    delete process.env.FINE_RATE_PER_DAY;
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BorrowRequestsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<BorrowRequestsService>(BorrowRequestsService);
  });

  afterEach(() => {
    if (originalFineRate === undefined) {
      delete process.env.FINE_RATE_PER_DAY;
    } else {
      process.env.FINE_RATE_PER_DAY = originalFineRate;
    }
  });

  it('creates a PENDING borrow request linked to authenticated user and multiple books', async () => {
    mockPrisma.book.findMany.mockResolvedValue([{ id: 'b1' }, { id: 'b2' }]);
    const created = {
      id: 'br1',
      userId: 'u1',
      status: BorrowStatus.PENDING,
      fineAmount: 0,
      user: { id: 'u1', name: 'Patron', email: 'p@test.com', role: Role.PATRON },
      books: [{ id: 'b1' }, { id: 'b2' }],
    };
    mockPrisma.borrowRequest.create.mockResolvedValue(created);

    const result = await service.create('u1', { bookIds: ['b1', 'b2'] });
    expect(result).toEqual(created);
    expect(mockPrisma.borrowRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: 'u1',
          status: BorrowStatus.PENDING,
          fineAmount: 0,
          books: { connect: [{ id: 'b1' }, { id: 'b2' }] },
        },
      }),
    );
  });

  it('throws NotFoundException when any requested book does not exist', async () => {
    mockPrisma.book.findMany.mockResolvedValue([{ id: 'b1' }]);

    await expect(
      service.create('u1', { bookIds: ['b1', 'missing-book'] }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws BadRequestException on duplicate or blank bookIds', async () => {
    await expect(
      service.create('u1', { bookIds: ['b1', 'b1'] }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create('u1', { bookIds: ['   '] }),
    ).rejects.toThrow(BadRequestException);
  });

  it('lists all borrow requests ordered by createdAt desc', async () => {
    mockPrisma.borrowRequest.findMany.mockResolvedValue([{ id: 'br1' }]);
    const result = await service.findAll();
    expect(result).toEqual([{ id: 'br1' }]);
    expect(mockPrisma.borrowRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: 'desc' },
      }),
    );
  });

  it('calculates fine on RETURNED using existing dueDate and saves fineAmount', async () => {
    const dueDate = new Date('2026-12-10T12:00:00.000Z');
    const returnedAt = '2026-12-13T12:00:00.000Z';
    mockPrisma.borrowRequest.findUnique.mockResolvedValue({
      id: 'br1',
      status: BorrowStatus.BORROWED,
      dueDate,
    });
    mockPrisma.borrowRequest.update.mockImplementation(
      (args: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'br1', ...args.data }),
    );

    const updated = await service.updateStatus('br1', {
      status: BorrowStatus.RETURNED,
      returnedAt,
    });

    expect(updated.status).toBe(BorrowStatus.RETURNED);
    expect(updated.fineAmount).toBe(150);
  });

  it('sets zero fine on on-time RETURNED and rejects RETURNED without dueDate', async () => {
    const dueDate = new Date('2026-12-10T12:00:00.000Z');
    mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
      id: 'br1',
      status: BorrowStatus.APPROVED,
      dueDate,
    });
    mockPrisma.borrowRequest.update.mockImplementationOnce(
      (args: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'br1', ...args.data }),
    );

    const onTime = await service.updateStatus('br1', {
      status: BorrowStatus.RETURNED,
      returnedAt: '2026-12-10T10:00:00.000Z',
    });
    expect(onTime.fineAmount).toBe(0);

    mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
      id: 'br2',
      status: BorrowStatus.PENDING,
      dueDate: null,
    });
    await expect(
      service.updateStatus('br2', { status: BorrowStatus.RETURNED }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when updating missing borrow request and rejects terminal transitions', async () => {
    mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.updateStatus('missing', { status: BorrowStatus.APPROVED }),
    ).rejects.toThrow(NotFoundException);

    mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
      id: 'br3',
      status: BorrowStatus.RETURNED,
      dueDate: new Date(),
    });
    await expect(
      service.updateStatus('br3', { status: BorrowStatus.APPROVED }),
    ).rejects.toThrow(BadRequestException);
  });

  describe('status transitions and fine edge cases', () => {
    it('supports PENDING -> APPROVED (with dueDate), PENDING -> REJECTED, and APPROVED -> BORROWED', async () => {
      mockPrisma.borrowRequest.update.mockImplementation(
        (args: { data: Record<string, unknown> }) =>
          Promise.resolve({ id: 'br-flow', ...args.data }),
      );

      mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
        id: 'br-flow',
        status: BorrowStatus.PENDING,
        dueDate: null,
      });
      const approved = await service.updateStatus('br-flow', {
        status: BorrowStatus.APPROVED,
        dueDate: '2026-12-20T12:00:00.000Z',
      });
      expect(approved.status).toBe(BorrowStatus.APPROVED);
      expect(approved.dueDate).toEqual(new Date('2026-12-20T12:00:00.000Z'));

      mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
        id: 'br-reject',
        status: BorrowStatus.PENDING,
        dueDate: null,
      });
      const rejected = await service.updateStatus('br-reject', {
        status: BorrowStatus.REJECTED,
      });
      expect(rejected.status).toBe(BorrowStatus.REJECTED);

      mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
        id: 'br-flow',
        status: BorrowStatus.APPROVED,
        dueDate: new Date('2026-12-20T12:00:00.000Z'),
      });
      const borrowed = await service.updateStatus('br-flow', {
        status: BorrowStatus.BORROWED,
      });
      expect(borrowed.status).toBe(BorrowStatus.BORROWED);
    });

    it('treats REJECTED and RETURNED as terminal states and blocks BORROWED -> PENDING', async () => {
      mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
        id: 'br-rej',
        status: BorrowStatus.REJECTED,
        dueDate: null,
      });
      await expect(
        service.updateStatus('br-rej', { status: BorrowStatus.APPROVED }),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
        id: 'br-ret',
        status: BorrowStatus.RETURNED,
        dueDate: new Date('2026-12-10T12:00:00.000Z'),
      });
      await expect(
        service.updateStatus('br-ret', { status: BorrowStatus.BORROWED }),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
        id: 'br-bor',
        status: BorrowStatus.BORROWED,
        dueDate: new Date('2026-12-20T12:00:00.000Z'),
      });
      await expect(
        service.updateStatus('br-bor', { status: BorrowStatus.PENDING }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects invalid dueDate/returnedAt dates and returnedAt on non-RETURNED updates', async () => {
      mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
        id: 'br-1',
        status: BorrowStatus.PENDING,
        dueDate: null,
      });
      await expect(
        service.updateStatus('br-1', {
          status: BorrowStatus.APPROVED,
          dueDate: 'not-a-valid-date',
        }),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
        id: 'br-2',
        status: BorrowStatus.BORROWED,
        dueDate: new Date('2026-12-10T12:00:00.000Z'),
      });
      await expect(
        service.updateStatus('br-2', {
          status: BorrowStatus.RETURNED,
          returnedAt: 'invalid-return-date',
        }),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
        id: 'br-3',
        status: BorrowStatus.PENDING,
        dueDate: null,
      });
      await expect(
        service.updateStatus('br-3', {
          status: BorrowStatus.APPROVED,
          returnedAt: '2026-12-12T12:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('applies custom FINE_RATE_PER_DAY and rounds partial overdue hours up on BORROWED -> RETURNED', async () => {
      process.env.FINE_RATE_PER_DAY = '75';
      mockPrisma.borrowRequest.findUnique.mockResolvedValueOnce({
        id: 'br-late',
        status: BorrowStatus.BORROWED,
        dueDate: new Date('2026-12-10T12:00:00.000Z'),
      });
      mockPrisma.borrowRequest.update.mockImplementationOnce(
        (args: { data: Record<string, unknown> }) =>
          Promise.resolve({ id: 'br-late', ...args.data }),
      );

      // 25 hours late -> 2 full overdue days * 75 KSh = 150
      const updated = await service.updateStatus('br-late', {
        status: BorrowStatus.RETURNED,
        returnedAt: '2026-12-11T13:00:00.000Z',
      });

      expect(updated.status).toBe(BorrowStatus.RETURNED);
      expect(updated.fineAmount).toBe(150);
    });
  });

  describe('findMine', () => {
    it('returns only the authenticated patron borrow requests ordered newest first', async () => {
      const patronRequests = [
        {
          id: 'br-2',
          userId: 'user-patron-1',
          status: BorrowStatus.APPROVED,
          books: [{ id: 'b2', title: 'Neuromancer' }],
          fineAmount: 0,
        },
        {
          id: 'br-1',
          userId: 'user-patron-1',
          status: BorrowStatus.RETURNED,
          books: [{ id: 'b1', title: 'Dune' }],
          fineAmount: 100,
        },
      ];
      mockPrisma.borrowRequest.findMany.mockResolvedValueOnce(patronRequests);

      const result = await service.findMine('user-patron-1');

      expect(result).toEqual(patronRequests);
      expect(mockPrisma.borrowRequest.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-patron-1' },
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
            },
          },
          books: {
            include: {
              genre: true,
            },
          },
        },
      });
    });
  });
});
