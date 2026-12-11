import { UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import { AuthModule } from './auth.module';
import { JwtAuthGuard } from './jwt-auth.guard';
import { JwtPayload, JwtStrategy } from './jwt.strategy';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';

describe('JwtStrategy and AuthModule JWT configuration', () => {
  const originalJwtSecret = process.env.JWT_SECRET;

  afterEach(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  it('throws on JwtStrategy initialization when JWT_SECRET is missing', () => {
    delete process.env.JWT_SECRET;

    expect(() => new JwtStrategy()).toThrow(
      'JWT_SECRET environment variable is required',
    );
  });

  it('throws on AuthModule compilation when JWT_SECRET is missing', async () => {
    delete process.env.JWT_SECRET;

    await expect(
      Test.createTestingModule({
        imports: [PrismaModule, AuthModule],
      })
        .overrideProvider(PrismaService)
        .useValue({ $connect: jest.fn(), $disconnect: jest.fn() })
        .compile(),
    ).rejects.toThrow('JWT_SECRET environment variable is required');
  });

  it('extracts userId, email, and role from valid PATRON and LIBRARIAN payloads', () => {
    process.env.JWT_SECRET = 'unit-test-generated-secret-patron-librarian';
    const strategy = new JwtStrategy();

    expect(
      strategy.validate({
        sub: 'user-1',
        email: 'patron@example.com',
        role: Role.PATRON,
      }),
    ).toEqual({
      userId: 'user-1',
      email: 'patron@example.com',
      role: Role.PATRON,
    });

    expect(
      strategy.validate({
        sub: 'user-2',
        email: 'librarian@example.com',
        role: Role.LIBRARIAN,
      }),
    ).toEqual({
      userId: 'user-2',
      email: 'librarian@example.com',
      role: Role.LIBRARIAN,
    });
  });

  it('rejects JWT payloads missing sub, email, or role claims', () => {
    process.env.JWT_SECRET = 'unit-test-generated-secret-claims';
    const strategy = new JwtStrategy();

    expect(() =>
      strategy.validate({
        sub: '',
        email: 'patron@example.com',
        role: Role.PATRON,
      }),
    ).toThrow(UnauthorizedException);

    expect(() =>
      strategy.validate({
        sub: 'user-1',
        email: '',
        role: Role.PATRON,
      }),
    ).toThrow(UnauthorizedException);

    expect(() =>
      strategy.validate({
        sub: 'user-1',
        email: 'patron@example.com',
      } as unknown as JwtPayload),
    ).toThrow(UnauthorizedException);
  });

  it('instantiates JwtAuthGuard properly', () => {
    const guard = new JwtAuthGuard();
    expect(guard).toBeDefined();
    expect(typeof guard.canActivate).toBe('function');
  });
});
