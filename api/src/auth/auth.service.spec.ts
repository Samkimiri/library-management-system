import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };
  const mockJwtService = {
    signAsync: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('registers a user with bcrypt-hashed password, PATRON role, and omits password', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockImplementation(
      (args: {
        data: { name: string; email: string; password: string; role: Role };
      }) =>
        Promise.resolve({
          id: 'u1',
          name: args.data.name,
          email: args.data.email,
          role: args.data.role,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
    );

    const result = await service.register({
      name: 'Alice Reader',
      email: 'ALICE@Example.com',
      password: 'Password123!',
    });

    expect(result.role).toBe(Role.PATRON);
    expect(result.email).toBe('alice@example.com');
    expect((result as Record<string, unknown>).password).toBeUndefined();

    const createArgs = mockPrisma.user.create.mock.calls[0][0] as {
      data: { password: string; role: Role };
    };
    expect(createArgs.data.role).toBe(Role.PATRON);
    expect(createArgs.data.password).not.toBe('Password123!');
    await expect(
      bcrypt.compare('Password123!', createArgs.data.password),
    ).resolves.toBe(true);
  });

  it('rejects duplicate registration email with ConflictException', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: 'existing' });

    await expect(
      service.register({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('authenticates valid user credentials and signs a JWT without returning password', async () => {
    const hashedPassword = await bcrypt.hash('Password123!', 10);
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      name: 'Alice',
      email: 'alice@example.com',
      password: hashedPassword,
      role: Role.LIBRARIAN,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockJwtService.signAsync.mockResolvedValue('signed.jwt.token');

    const result = await service.login({
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(mockJwtService.signAsync).toHaveBeenCalledWith({
      sub: 'u1',
      email: 'alice@example.com',
      role: Role.LIBRARIAN,
    });
    expect(result.access_token).toBe('signed.jwt.token');
    expect(result.user.role).toBe(Role.LIBRARIAN);
    expect((result.user as Record<string, unknown>).password).toBeUndefined();
  });

  it('rejects invalid credentials with UnauthorizedException', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.login({ email: 'missing@example.com', password: 'Password123!' }),
    ).rejects.toThrow(UnauthorizedException);

    const hashedPassword = await bcrypt.hash('Password123!', 10);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'u1',
      name: 'Alice',
      email: 'alice@example.com',
      password: hashedPassword,
      role: Role.PATRON,
    });
    await expect(
      service.login({ email: 'alice@example.com', password: 'WrongPassword!' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
