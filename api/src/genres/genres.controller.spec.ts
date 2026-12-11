import 'reflect-metadata';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { GenresController } from './genres.controller';
import { GenresService } from './genres.service';

const GUARDS_METADATA = '__guards__';

function getMethodHandler(
  methodName: 'create' | 'findAll' | 'findOne' | 'update' | 'remove',
) {
  return Object.getOwnPropertyDescriptor(GenresController.prototype, methodName)
    ?.value as object;
}

describe('GenresController', () => {
  let controller: GenresController;
  const mockGenresService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new GenresController(
      mockGenresService as unknown as GenresService,
    );
  });

  it('protects POST, PATCH, and DELETE with JwtAuthGuard followed by RolesGuard and Role.LIBRARIAN', () => {
    for (const method of ['create', 'update', 'remove'] as const) {
      const handler = getMethodHandler(method);
      const guards = Reflect.getMetadata(GUARDS_METADATA, handler) as unknown;
      const roles = Reflect.getMetadata(ROLES_KEY, handler) as unknown;

      expect(guards).toEqual([JwtAuthGuard, RolesGuard]);
      expect(roles).toEqual([Role.LIBRARIAN]);
    }
  });

  it('keeps GET endpoints public without guards or role restrictions', () => {
    for (const method of ['findAll', 'findOne'] as const) {
      const handler = getMethodHandler(method);
      const guards = Reflect.getMetadata(GUARDS_METADATA, handler) as unknown;
      const roles = Reflect.getMetadata(ROLES_KEY, handler) as unknown;

      expect(guards).toBeUndefined();
      expect(roles).toBeUndefined();
    }
  });

  it('delegates CRUD calls to GenresService', async () => {
    const sample = { id: 'g1', name: 'History', description: 'World history' };
    mockGenresService.create.mockResolvedValue(sample);
    mockGenresService.findAll.mockResolvedValue([sample]);
    mockGenresService.findOne.mockResolvedValue({ ...sample, books: [] });
    mockGenresService.update.mockResolvedValue({ ...sample, name: 'Modern' });
    mockGenresService.remove.mockResolvedValue(sample);

    await expect(
      controller.create({ name: 'History', description: 'World history' }),
    ).resolves.toEqual(sample);
    await expect(controller.findAll()).resolves.toEqual([sample]);
    await expect(controller.findOne('g1')).resolves.toEqual({
      ...sample,
      books: [],
    });
    await expect(controller.update('g1', { name: 'Modern' })).resolves.toEqual({
      ...sample,
      name: 'Modern',
    });
    await expect(controller.remove('g1')).resolves.toEqual(sample);
  });
});
