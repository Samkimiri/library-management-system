import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BooksService } from './books.service';

function prismaKnownError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('Prisma error', {
    code,
    clientVersion: '6.19.3',
  });
}

describe('BooksService', () => {
  let service: BooksService;
  const mockPrisma = {
    genre: {
      findUnique: jest.fn(),
    },
    book: {
      create: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BooksService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<BooksService>(BooksService);
  });

  it('creates a book with its related genre when genreId exists', async () => {
    const dto = {
      title: 'Clean Architecture',
      author: 'Robert C. Martin',
      isbn: '9780134494166',
      totalCopies: 3,
      genreId: 'g-cs',
    };
    const created = {
      id: 'b1',
      ...dto,
      genre: { id: 'g-cs', name: 'Computer Science' },
    };
    mockPrisma.genre.findUnique.mockResolvedValue({ id: 'g-cs' });
    mockPrisma.book.create.mockResolvedValue(created);

    const result = await service.create(dto);
    expect(result).toEqual(created);
    expect(mockPrisma.book.create).toHaveBeenCalledWith({
      data: {
        title: dto.title,
        author: dto.author,
        isbn: dto.isbn,
        totalCopies: dto.totalCopies,
        genreId: dto.genreId,
        description: undefined,
        publishedYear: undefined,
      },
      include: { genre: true },
    });
  });

  it('throws NotFoundException when creating a book with missing genre', async () => {
    mockPrisma.genre.findUnique.mockResolvedValue(null);

    await expect(
      service.create({
        title: 'Test',
        author: 'Author',
        isbn: '9780134494166',
        totalCopies: 1,
        genreId: 'missing-genre',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws ConflictException on duplicate ISBN', async () => {
    mockPrisma.genre.findUnique.mockResolvedValue({ id: 'g-cs' });
    mockPrisma.book.create.mockRejectedValue(prismaKnownError('P2002'));

    await expect(
      service.create({
        title: 'Test',
        author: 'Author',
        isbn: '9780134494166',
        totalCopies: 1,
        genreId: 'g-cs',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('builds dynamic where clause, applies pagination, and returns metadata', async () => {
    const books = [{ id: 'b1', title: 'Dune', author: 'Frank Herbert' }];
    mockPrisma.book.count.mockResolvedValue(12);
    mockPrisma.book.findMany.mockResolvedValue(books);

    const result = await service.findAll({
      genreId: 'g-scifi',
      search: 'dune',
      page: 2,
      limit: 5,
    });

    expect(mockPrisma.book.count).toHaveBeenCalledWith({
      where: {
        genreId: 'g-scifi',
        OR: [
          { title: { contains: 'dune', mode: 'insensitive' } },
          { author: { contains: 'dune', mode: 'insensitive' } },
        ],
      },
    });
    expect(mockPrisma.book.findMany).toHaveBeenCalledWith({
      where: {
        genreId: 'g-scifi',
        OR: [
          { title: { contains: 'dune', mode: 'insensitive' } },
          { author: { contains: 'dune', mode: 'insensitive' } },
        ],
      },
      skip: 5,
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { genre: true },
    });
    expect(result).toEqual({
      data: books,
      total: 12,
      page: 2,
      limit: 5,
      totalPages: 3,
    });
  });

  it('uses sensible pagination defaults and rejects invalid values', async () => {
    mockPrisma.book.count.mockResolvedValue(0);
    mockPrisma.book.findMany.mockResolvedValue([]);

    const defaults = await service.findAll();
    expect(defaults).toEqual({
      data: [],
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 0,
    });

    await expect(service.findAll({ page: 0 })).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.findAll({ limit: 101 })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws NotFoundException when book is not found', async () => {
    mockPrisma.book.findUnique.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });

  it('updates and deletes books with error handling', async () => {
    const updated = { id: 'b1', title: 'Updated', totalCopies: 4 };
    mockPrisma.genre.findUnique.mockResolvedValue({ id: 'g1' });
    mockPrisma.book.update.mockResolvedValueOnce(updated);

    await expect(
      service.update('b1', { genreId: 'g1', totalCopies: 4 }),
    ).resolves.toEqual(updated);

    mockPrisma.book.update.mockRejectedValueOnce(prismaKnownError('P2025'));
    await expect(service.update('missing', { title: 'X' })).rejects.toThrow(
      NotFoundException,
    );

    mockPrisma.book.delete.mockResolvedValueOnce(updated);
    await expect(service.remove('b1')).resolves.toEqual(updated);

    mockPrisma.book.delete.mockRejectedValueOnce(prismaKnownError('P2025'));
    await expect(service.remove('missing')).rejects.toThrow(NotFoundException);
  });
});
