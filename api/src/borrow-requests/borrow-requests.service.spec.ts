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

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BorrowRequestsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<BorrowRequestsService>(BorrowRequestsService);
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
});
