import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GenresService } from './genres.service';

function prismaKnownError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('Prisma error', {
    code,
    clientVersion: '6.19.3',
  });
}

describe('GenresService', () => {
  let service: GenresService;
  const mockPrisma = {
    genre: {
      create: jest.fn(),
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
        GenresService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<GenresService>(GenresService);
  });

  it('creates a genre', async () => {
    const genre = {
      id: 'g1',
      name: 'History',
      description: 'World history',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockPrisma.genre.create.mockResolvedValue(genre);

    const result = await service.create({
      name: 'History',
      description: 'World history',
    });
    expect(result).toEqual(genre);
    expect(mockPrisma.genre.create).toHaveBeenCalledWith({
      data: { name: 'History', description: 'World history' },
    });
  });

  it('throws ConflictException on duplicate genre name', async () => {
    mockPrisma.genre.create.mockRejectedValue(prismaKnownError('P2002'));

    await expect(service.create({ name: 'Fiction' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('returns all genres ordered by name', async () => {
    const genres = [{ id: 'g1', name: 'Fiction' }];
    mockPrisma.genre.findMany.mockResolvedValue(genres);

    const result = await service.findAll();
    expect(result).toEqual(genres);
    expect(mockPrisma.genre.findMany).toHaveBeenCalledWith({
      orderBy: { name: 'asc' },
    });
  });

  it('throws NotFoundException when genre is missing', async () => {
    mockPrisma.genre.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });

  it('updates a genre and handles missing or duplicate errors', async () => {
    const updated = { id: 'g1', name: 'Updated', description: null };
    mockPrisma.genre.update.mockResolvedValueOnce(updated);
    await expect(service.update('g1', { name: 'Updated' })).resolves.toEqual(
      updated,
    );

    mockPrisma.genre.update.mockRejectedValueOnce(prismaKnownError('P2025'));
    await expect(service.update('missing', { name: 'X' })).rejects.toThrow(
      NotFoundException,
    );

    mockPrisma.genre.update.mockRejectedValueOnce(prismaKnownError('P2002'));
    await expect(service.update('g1', { name: 'Duplicate' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('removes a genre and handles missing or FK restrict errors', async () => {
    const deleted = { id: 'g1', name: 'History' };
    mockPrisma.genre.delete.mockResolvedValueOnce(deleted);
    await expect(service.remove('g1')).resolves.toEqual(deleted);

    mockPrisma.genre.delete.mockRejectedValueOnce(prismaKnownError('P2025'));
    await expect(service.remove('missing')).rejects.toThrow(NotFoundException);

    mockPrisma.genre.delete.mockRejectedValueOnce(prismaKnownError('P2003'));
    await expect(service.remove('g1')).rejects.toThrow(ConflictException);

    mockPrisma.genre.delete.mockRejectedValueOnce(
      new Prisma.PrismaClientUnknownRequestError(
        'PostgresError { code: "23001", message: "update or delete on table \\"Genre\\" violates RESTRICT setting of foreign key constraint" }',
        { clientVersion: '6.19.3' },
      ),
    );
    await expect(service.remove('g1')).rejects.toThrow(ConflictException);
  });
});
