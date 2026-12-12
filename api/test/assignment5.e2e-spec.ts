import 'dotenv/config';
import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { BookingStatus, BorrowStatus, Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredBorrowRequest {
  id: string;
  userId: string;
  bookIds: string[];
  status: BorrowStatus;
  dueDate: Date | null;
  returnedAt: Date | null;
  fineAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredSpace {
  id: string;
  name: string;
  description: string | null;
  capacity: number | null;
  isActive: boolean;
}

interface StoredBooking {
  id: string;
  userId: string;
  spaceId: string;
  bookingDate: Date;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  createdAt: Date;
  updatedAt: Date;
}

function createAssignment5MockPrisma(
  patronHash: string,
  librarianHash: string,
) {
  let seq = 1;
  const users: StoredUser[] = [
    {
      id: 'user-patron-1',
      name: 'Test Patron',
      email: 'patron@example.com',
      password: patronHash,
      role: Role.PATRON,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'user-patron-2',
      name: 'Second Patron',
      email: 'patron2@example.com',
      password: patronHash,
      role: Role.PATRON,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'user-librarian-1',
      name: 'Test Librarian',
      email: 'librarian@example.com',
      password: librarianHash,
      role: Role.LIBRARIAN,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const genres = [{ id: 'genre-1', name: 'Science Fiction' }];
  const books = [
    {
      id: 'book-1',
      title: 'Dune',
      author: 'Frank Herbert',
      isbn: '9780441172719',
      genreId: 'genre-1',
      genre: genres[0],
    },
    {
      id: 'book-2',
      title: 'Neuromancer',
      author: 'William Gibson',
      isbn: '9780441569595',
      genreId: 'genre-1',
      genre: genres[0],
    },
  ];

  const spaces: StoredSpace[] = [
    {
      id: 'space-1',
      name: 'Quiet Study Room',
      description: 'Quiet room',
      capacity: 4,
      isActive: true,
    },
    {
      id: 'space-2',
      name: 'Inactive Room',
      description: 'Closed for maintenance',
      capacity: 2,
      isActive: false,
    },
  ];

  const borrowRequests: StoredBorrowRequest[] = [];
  const bookings: StoredBooking[] = [
    {
      id: 'booking-cancelled-1',
      userId: 'user-patron-1',
      spaceId: 'space-1',
      bookingDate: new Date('2099-12-20T00:00:00.000Z'),
      startTime: '14:00',
      endTime: '15:00',
      status: BookingStatus.CANCELLED,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const formatBorrowRequest = (br: StoredBorrowRequest) => {
    const user = users.find((u) => u.id === br.userId)!;
    return {
      id: br.id,
      userId: br.userId,
      status: br.status,
      dueDate: br.dueDate,
      returnedAt: br.returnedAt,
      fineAmount: br.fineAmount,
      createdAt: br.createdAt,
      updatedAt: br.updatedAt,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      books: br.bookIds.map((bid) => books.find((b) => b.id === bid)!),
    };
  };

  const formatBooking = (bk: StoredBooking) => {
    const user = users.find((u) => u.id === bk.userId)!;
    const space = spaces.find((s) => s.id === bk.spaceId)!;
    return {
      ...bk,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      space,
    };
  };

  const txClient = {
    space: {
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve(spaces.find((s) => s.id === where.id) ?? null),
    },
    booking: {
      findFirst: ({
        where,
      }: {
        where: {
          spaceId: string;
          bookingDate: Date;
          status: { not: BookingStatus };
          startTime: { lt: string };
          endTime: { gt: string };
        };
      }) => {
        const match = bookings.find(
          (b) =>
            b.spaceId === where.spaceId &&
            b.bookingDate.getTime() === where.bookingDate.getTime() &&
            b.status !== where.status.not &&
            b.startTime < where.startTime.lt &&
            b.endTime > where.endTime.gt,
        );
        return Promise.resolve(match ?? null);
      },
      create: ({
        data,
      }: {
        data: {
          userId: string;
          spaceId: string;
          bookingDate: Date;
          startTime: string;
          endTime: string;
          status: BookingStatus;
        };
      }) => {
        const now = new Date();
        const created: StoredBooking = {
          id: `booking-${seq++}`,
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        bookings.push(created);
        return Promise.resolve(formatBooking(created));
      },
    },
  };

  return {
    $connect: () => Promise.resolve(),
    $disconnect: () => Promise.resolve(),
    $transaction: (cb: (tx: typeof txClient) => Promise<unknown>) =>
      cb(txClient),
    user: {
      findUnique: ({ where }: { where: { email?: string; id?: string } }) =>
        Promise.resolve(
          users.find(
            (u) =>
              (where.email && u.email === where.email) ||
              (where.id && u.id === where.id),
          ) ?? null,
        ),
    },
    book: {
      findMany: ({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(
          books
            .filter((b) => where.id.in.includes(b.id))
            .map((b) => ({ id: b.id })),
        ),
    },
    borrowRequest: {
      create: ({
        data,
      }: {
        data: {
          userId: string;
          status: BorrowStatus;
          fineAmount: number;
          books: { connect: Array<{ id: string }> };
        };
      }) => {
        const now = new Date();
        const created: StoredBorrowRequest = {
          id: `br-${seq++}`,
          userId: data.userId,
          bookIds: data.books.connect.map((c) => c.id),
          status: data.status,
          dueDate: null,
          returnedAt: null,
          fineAmount: data.fineAmount,
          createdAt: now,
          updatedAt: now,
        };
        borrowRequests.push(created);
        return Promise.resolve(formatBorrowRequest(created));
      },
      findMany: (args?: { where?: { userId?: string } }) =>
        Promise.resolve(
          borrowRequests
            .filter((r) =>
              args?.where?.userId ? r.userId === args.where.userId : true,
            )
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .map(formatBorrowRequest),
        ),
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve(
          borrowRequests.find((br) => br.id === where.id) ?? null,
        ),
      update: ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<StoredBorrowRequest>;
      }) => {
        const idx = borrowRequests.findIndex((br) => br.id === where.id);
        borrowRequests[idx] = {
          ...borrowRequests[idx],
          ...data,
          updatedAt: new Date(),
        };
        return Promise.resolve(formatBorrowRequest(borrowRequests[idx]));
      },
    },
    space: {
      findMany: ({ where }: { where?: { isActive?: boolean } }) =>
        Promise.resolve(
          spaces.filter((s) =>
            where?.isActive !== undefined ? s.isActive === where.isActive : true,
          ),
        ),
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve(spaces.find((s) => s.id === where.id) ?? null),
    },
    booking: {
      findMany: (args?: {
        where?: {
          userId?: string;
          spaceId?: string;
          bookingDate?: { gte: Date; lte: Date };
          status?: { not: BookingStatus };
        };
        select?: Record<string, boolean>;
      }) => {
        let filtered = [...bookings];
        if (args?.where) {
          const w = args.where;
          filtered = filtered.filter((b) => {
            if (w.userId && b.userId !== w.userId) return false;
            if (w.spaceId && b.spaceId !== w.spaceId) return false;
            if (
              w.bookingDate &&
              (b.bookingDate.getTime() < w.bookingDate.gte.getTime() ||
                b.bookingDate.getTime() > w.bookingDate.lte.getTime())
            ) {
              return false;
            }
            if (w.status && b.status === w.status.not) return false;
            return true;
          });
        }
        if (args?.where?.userId) {
          filtered.sort(
            (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
          );
        }
        if (args?.select) {
          return Promise.resolve(
            filtered.map((b) => ({
              spaceId: b.spaceId,
              bookingDate: b.bookingDate,
              startTime: b.startTime,
              endTime: b.endTime,
              status: b.status,
            })),
          );
        }
        return Promise.resolve(filtered.map((b) => formatBooking(b)));
      },
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve(bookings.find((b) => b.id === where.id) ?? null),
      findFirst: ({
        where,
      }: {
        where: {
          id?: { not: string };
          spaceId: string;
          bookingDate: Date;
          status: { not: BookingStatus };
          startTime: { lt: string };
          endTime: { gt: string };
        };
      }) => {
        const match = bookings.find(
          (b) =>
            (!where.id || b.id !== where.id.not) &&
            b.spaceId === where.spaceId &&
            b.bookingDate.getTime() === where.bookingDate.getTime() &&
            b.status !== where.status.not &&
            b.startTime < where.startTime.lt &&
            b.endTime > where.endTime.gt,
        );
        return Promise.resolve(match ?? null);
      },
      update: ({
        where,
        data,
      }: {
        where: { id: string };
        data: { status: BookingStatus };
      }) => {
        const idx = bookings.findIndex((b) => b.id === where.id);
        bookings[idx] = {
          ...bookings[idx],
          ...data,
          updatedAt: new Date(),
        };
        return Promise.resolve(formatBooking(bookings[idx]));
      },
    },
  };
}

describe('Assignment 5 Borrow Tracking & Bookings (e2e)', () => {
  let app: INestApplication<App>;
  let mockPrisma: ReturnType<typeof createAssignment5MockPrisma>;
  let jwtService: JwtService;
  let patronToken: string;
  let librarianToken: string;

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'e2e-assignment5-secret';
    const patronHash = await bcrypt.hash('PatronPass123!', 10);
    const librarianHash = await bcrypt.hash('LibrarianPass123!', 10);
    mockPrisma = createAssignment5MockPrisma(patronHash, librarianHash);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
    jwtService = app.get(JwtService);

    const patronLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'patron@example.com', password: 'PatronPass123!' })
      .expect(200);
    patronToken = patronLogin.body.access_token as string;

    const librarianLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'librarian@example.com', password: 'LibrarianPass123!' })
      .expect(200);
    librarianToken = librarianLogin.body.access_token as string;
  });

  afterAll(async () => {
    await app.close();
  });

  it('handles borrow request creation, authorization, status updates, and fine calculation', async () => {
    await request(app.getHttpServer())
      .post('/borrow-requests')
      .send({ bookIds: ['book-1'] })
      .expect(401);

    const createRes = await request(app.getHttpServer())
      .post('/borrow-requests')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        bookIds: ['book-1', 'book-2'],
        userId: 'evil-override',
        status: 'APPROVED',
      })
      .expect(201);

    const requestId = createRes.body.id as string;
    expect(createRes.body.userId).toBe('user-patron-1');
    expect(createRes.body.status).toBe(BorrowStatus.PENDING);
    expect(createRes.body.fineAmount).toBe(0);
    expect(createRes.body.books).toHaveLength(2);
    expect(createRes.body.user.password).toBeUndefined();

    // PATRON cannot list or update status
    await request(app.getHttpServer())
      .get('/borrow-requests')
      .set('Authorization', `Bearer ${patronToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/borrow-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ status: BorrowStatus.APPROVED })
      .expect(403);

    // LIBRARIAN can list, approve with dueDate, and return late with calculated fine
    const listRes = await request(app.getHttpServer())
      .get('/borrow-requests')
      .set('Authorization', `Bearer ${librarianToken}`)
      .expect(200);
    expect(listRes.body).toHaveLength(1);

    const dueDate = '2026-12-10T12:00:00.000Z';
    const approveRes = await request(app.getHttpServer())
      .patch(`/borrow-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ status: BorrowStatus.APPROVED, dueDate })
      .expect(200);
    expect(approveRes.body.status).toBe(BorrowStatus.APPROVED);

    const lateReturnRes = await request(app.getHttpServer())
      .patch(`/borrow-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({
        status: BorrowStatus.RETURNED,
        returnedAt: '2026-12-12T12:00:00.000Z',
      })
      .expect(200);
    expect(lateReturnRes.body.status).toBe(BorrowStatus.RETURNED);
    expect(lateReturnRes.body.fineAmount).toBe(100);

    // Second request returned on time -> 0 fine; third request rejected
    const secondRes = await request(app.getHttpServer())
      .post('/borrow-requests')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ bookIds: ['book-1'] })
      .expect(201);

    const onTimeRes = await request(app.getHttpServer())
      .patch(`/borrow-requests/${secondRes.body.id}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({
        status: BorrowStatus.RETURNED,
        dueDate: '2026-12-10T12:00:00.000Z',
        returnedAt: '2026-12-10T11:00:00.000Z',
      })
      .expect(200);
    expect(onTimeRes.body.fineAmount).toBe(0);

    const thirdRes = await request(app.getHttpServer())
      .post('/borrow-requests')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ bookIds: ['book-2'] })
      .expect(201);

    const rejectRes = await request(app.getHttpServer())
      .patch(`/borrow-requests/${thirdRes.body.id}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ status: BorrowStatus.REJECTED })
      .expect(200);
    expect(rejectRes.body.status).toBe(BorrowStatus.REJECTED);
  });

  it('handles active spaces, booking validation, 409 conflicts, adjacent/cancelled slots, and RBAC', async () => {
    await request(app.getHttpServer()).get('/bookings/spaces').expect(401);

    const spacesRes = await request(app.getHttpServer())
      .get('/bookings/spaces')
      .set('Authorization', `Bearer ${patronToken}`)
      .expect(200);
    expect(spacesRes.body).toHaveLength(1);
    expect(spacesRes.body[0].name).toBe('Quiet Study Room');

    // Invalid date & endTime <= startTime
    await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId: 'space-1',
        date: '2020-01-01',
        startTime: '09:00',
        endTime: '10:00',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId: 'space-1',
        date: '2099-12-20',
        startTime: '11:00',
        endTime: '10:00',
      })
      .expect(400);

    // Valid booking 09:00-10:00
    const created = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId: 'space-1',
        date: '2099-12-20',
        startTime: '09:00',
        endTime: '10:00',
      })
      .expect(201);
    expect(created.body.status).toBe(BookingStatus.PENDING);
    expect(created.body.space).toEqual(
      expect.objectContaining({ id: 'space-1', name: 'Quiet Study Room' }),
    );
    expect(created.body.user).toEqual(
      expect.objectContaining({
        id: 'user-patron-1',
        email: 'patron@example.com',
      }),
    );
    expect(created.body.user.password).toBeUndefined();

    // Overlapping slot 09:30-10:30 -> 409 Conflict
    await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId: 'space-1',
        date: '2099-12-20',
        startTime: '09:30',
        endTime: '10:30',
      })
      .expect(409);

    // Adjacent slot 10:00-11:00 -> 201 Allowed
    await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId: 'space-1',
        date: '2099-12-20',
        startTime: '10:00',
        endTime: '11:00',
      })
      .expect(201);

    // Cancelled slot 14:00-15:00 does NOT block 14:00-15:00 -> 201 Allowed
    await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId: 'space-1',
        date: '2099-12-20',
        startTime: '14:00',
        endTime: '15:00',
      })
      .expect(201);

    // PATRON cannot view all bookings; LIBRARIAN can
    await request(app.getHttpServer())
      .get('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .expect(403);

    const adminList = await request(app.getHttpServer())
      .get('/bookings')
      .set('Authorization', `Bearer ${librarianToken}`)
      .expect(200);
    expect(adminList.body.length).toBeGreaterThanOrEqual(4);
  });

  it('supports weekly availability without PII and librarian booking status updates', async () => {
    // 2099-12-14 is a Monday; week covers 2099-12-14 through 2099-12-20
    const weekStart = '2099-12-14';

    // Unauthenticated availability request rejected
    await request(app.getHttpServer())
      .get('/bookings/availability')
      .query({ spaceId: 'space-1', weekStart })
      .expect(401);

    // Non-Monday weekStart rejected (2099-12-15 is Tuesday)
    await request(app.getHttpServer())
      .get('/bookings/availability')
      .set('Authorization', `Bearer ${patronToken}`)
      .query({ spaceId: 'space-1', weekStart: '2099-12-15' })
      .expect(400);

    // Unknown space rejected
    await request(app.getHttpServer())
      .get('/bookings/availability')
      .set('Authorization', `Bearer ${patronToken}`)
      .query({ spaceId: 'missing-space', weekStart })
      .expect(404);

    // Availability excludes CANCELLED (14:00-15:00 was cancelled initially, then booked at 14:00-15:00 above),
    // returns 7 days, and strips PII/booking IDs
    const availBefore = await request(app.getHttpServer())
      .get('/bookings/availability')
      .set('Authorization', `Bearer ${patronToken}`)
      .query({ spaceId: 'space-1', weekStart })
      .expect(200);

    expect(availBefore.body.spaceId).toBe('space-1');
    expect(availBefore.body.days).toHaveLength(7);
    expect(availBefore.body.days[0]).toBe('2099-12-14');
    expect(availBefore.body.days[6]).toBe('2099-12-20');
    expect(availBefore.body.bookings.length).toBeGreaterThanOrEqual(1);
    for (const item of availBefore.body.bookings as Array<
      Record<string, unknown>
    >) {
      expect(Object.keys(item).sort()).toEqual([
        'bookingDate',
        'endTime',
        'spaceId',
        'startTime',
        'status',
      ]);
      expect(item.id).toBeUndefined();
      expect(item.userId).toBeUndefined();
      expect(item.user).toBeUndefined();
    }

    // Create a booking for Monday 2099-12-14 15:00-16:00
    const mondayBooking = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId: 'space-1',
        date: '2099-12-14',
        startTime: '15:00',
        endTime: '16:00',
      })
      .expect(201);
    const bookingId = mondayBooking.body.id as string;

    // PATRON cannot update booking status
    await request(app.getHttpServer())
      .patch(`/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ status: BookingStatus.CONFIRMED })
      .expect(403);

    // Invalid target status rejected
    await request(app.getHttpServer())
      .patch(`/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ status: BookingStatus.PENDING })
      .expect(400);

    // LIBRARIAN confirms booking -> appears as CONFIRMED in availability
    const confirmRes = await request(app.getHttpServer())
      .patch(`/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ status: BookingStatus.CONFIRMED })
      .expect(200);
    expect(confirmRes.body.status).toBe(BookingStatus.CONFIRMED);

    const availConfirmed = await request(app.getHttpServer())
      .get('/bookings/availability')
      .set('Authorization', `Bearer ${patronToken}`)
      .query({ spaceId: 'space-1', weekStart })
      .expect(200);
    expect(availConfirmed.body.bookings).toContainEqual({
      spaceId: 'space-1',
      bookingDate: '2099-12-14',
      startTime: '15:00',
      endTime: '16:00',
      status: BookingStatus.CONFIRMED,
    });

    // LIBRARIAN cancels booking -> excluded from availability and slot can be booked again
    const cancelRes = await request(app.getHttpServer())
      .patch(`/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ status: BookingStatus.CANCELLED })
      .expect(200);
    expect(cancelRes.body.status).toBe(BookingStatus.CANCELLED);

    const availCancelled = await request(app.getHttpServer())
      .get('/bookings/availability')
      .set('Authorization', `Bearer ${patronToken}`)
      .query({ spaceId: 'space-1', weekStart })
      .expect(200);
    const stillPresent = (
      availCancelled.body.bookings as Array<{
        bookingDate: string;
        startTime: string;
      }>
    ).some((b) => b.bookingDate === '2099-12-14' && b.startTime === '15:00');
    expect(stillPresent).toBe(false);

    await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId: 'space-1',
        date: '2099-12-14',
        startTime: '15:00',
        endTime: '16:00',
      })
      .expect(201);
  });

  it('rejects missing, malformed, wrong-secret, expired, and incomplete-claim JWTs at HTTP level', async () => {
    // Missing Authorization header
    await request(app.getHttpServer()).get('/bookings/spaces').expect(401);

    // Malformed token
    await request(app.getHttpServer())
      .get('/bookings/spaces')
      .set('Authorization', 'Bearer not-a-valid-jwt')
      .expect(401);

    // Invalid signature
    const wrongSecretToken = await jwtService.signAsync(
      { sub: 'user-patron-1', email: 'patron@example.com', role: Role.PATRON },
      { secret: 'wrong-e2e-test-secret' },
    );
    await request(app.getHttpServer())
      .get('/bookings/spaces')
      .set('Authorization', `Bearer ${wrongSecretToken}`)
      .expect(401);

    // Expired JWT
    const expiredToken = await jwtService.signAsync(
      { sub: 'user-patron-1', email: 'patron@example.com', role: Role.PATRON },
      { expiresIn: -10 },
    );
    await request(app.getHttpServer())
      .get('/bookings/spaces')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);

    // Missing required claims inside otherwise validly signed JWT
    const incompleteClaimsToken = await jwtService.signAsync({
      sub: 'user-patron-1',
    });
    await request(app.getHttpServer())
      .get('/bookings/spaces')
      .set('Authorization', `Bearer ${incompleteClaimsToken}`)
      .expect(401);
  });

  it('maps transient Prisma errors to HTTP 503 and keeps non-transient Prisma errors as HTTP 500 via global APP_FILTER', async () => {
    const loggerSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const originalFindMany = mockPrisma.space.findMany;
    const originalTransaction = mockPrisma.$transaction;

    try {
      // Simulated transient P1001 on GET /bookings/spaces -> 503 Service Unavailable
      mockPrisma.space.findMany = () =>
        Promise.reject(
          new Prisma.PrismaClientKnownRequestError(
            'Simulated P1001 unreachable DB',
            { code: 'P1001', clientVersion: '6.19.3' },
          ),
        );

      const p1001Res = await request(app.getHttpServer())
        .get('/bookings/spaces')
        .set('Authorization', `Bearer ${patronToken}`)
        .expect(503);
      expect(p1001Res.body).toEqual({
        statusCode: 503,
        error: 'Service Unavailable',
        message:
          'Database temporarily unavailable. Please retry your request shortly.',
      });

      // Simulated transient P2028 on POST /bookings -> 503 Service Unavailable
      mockPrisma.$transaction = () =>
        Promise.reject(
          new Prisma.PrismaClientKnownRequestError(
            'Transaction API error: expired',
            { code: 'P2028', clientVersion: '6.19.3', meta: { modelName: 'Booking' } },
          ),
        );

      const p2028Res = await request(app.getHttpServer())
        .post('/bookings')
        .set('Authorization', `Bearer ${patronToken}`)
        .send({
          spaceId: 'space-1',
          date: '2099-12-21',
          startTime: '09:00',
          endTime: '10:00',
        })
        .expect(503);
      expect(p2028Res.body).toEqual({
        statusCode: 503,
        error: 'Service Unavailable',
        message:
          'Database temporarily unavailable. Please retry your request shortly.',
      });

      // Simulated non-transient PrismaClientKnownRequestError (P2003) -> 500 Internal Server Error
      mockPrisma.space.findMany = () =>
        Promise.reject(
          new Prisma.PrismaClientKnownRequestError(
            'Foreign key error',
            { code: 'P2003', clientVersion: '6.19.3' },
          ),
        );

      const p2003Res = await request(app.getHttpServer())
        .get('/bookings/spaces')
        .set('Authorization', `Bearer ${patronToken}`)
        .expect(500);
      expect(p2003Res.body).toEqual({
        statusCode: 500,
        message: 'Internal server error',
      });
    } finally {
      mockPrisma.space.findMany = originalFindMany;
      mockPrisma.$transaction = originalTransaction;
      loggerSpy.mockRestore();
    }
  });

  it('allows patrons to view only their own borrow requests and bookings with updated librarian statuses', async () => {
    // Unauthenticated requests to /mine endpoints are rejected
    await request(app.getHttpServer()).get('/borrow-requests/mine').expect(401);
    await request(app.getHttpServer()).get('/bookings/mine').expect(401);

    // Log in as second patron
    const patron2Login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'patron2@example.com', password: 'PatronPass123!' })
      .expect(200);
    const patron2Token = patron2Login.body.access_token as string;

    // Patron 1 creates a new borrow request that librarian will APPROVE, and another that librarian will REJECT
    const p1ApprovedReq = await request(app.getHttpServer())
      .post('/borrow-requests')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ bookIds: ['book-1'] })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/borrow-requests/${p1ApprovedReq.body.id}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({
        status: BorrowStatus.APPROVED,
        dueDate: '2026-12-25T23:59:59.000Z',
      })
      .expect(200);

    const p1RejectedReq = await request(app.getHttpServer())
      .post('/borrow-requests')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ bookIds: ['book-2'] })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/borrow-requests/${p1RejectedReq.body.id}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ status: BorrowStatus.REJECTED })
      .expect(200);

    // Patron 2 creates their own borrow request and booking
    const p2BorrowReq = await request(app.getHttpServer())
      .post('/borrow-requests')
      .set('Authorization', `Bearer ${patron2Token}`)
      .send({ bookIds: ['book-2'] })
      .expect(201);

    const p2Booking = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patron2Token}`)
      .send({
        spaceId: 'space-1',
        date: '2099-12-22',
        startTime: '11:00',
        endTime: '12:00',
      })
      .expect(201);

    // Librarian confirms Patron 2's booking
    await request(app.getHttpServer())
      .patch(`/bookings/${p2Booking.body.id}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ status: BookingStatus.CONFIRMED })
      .expect(200);

    // Patron 1 creates a booking and librarian cancels it
    const p1CancelledBooking = await request(app.getHttpServer())
      .post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({
        spaceId: 'space-1',
        date: '2099-12-22',
        startTime: '13:00',
        endTime: '14:00',
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/bookings/${p1CancelledBooking.body.id}/status`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ status: BookingStatus.CANCELLED })
      .expect(200);

    // Patron 1 GET /borrow-requests/mine returns only Patron 1's requests (including APPROVED, REJECTED, RETURNED)
    const p1Borrows = await request(app.getHttpServer())
      .get('/borrow-requests/mine')
      .set('Authorization', `Bearer ${patronToken}`)
      .expect(200);
    expect(p1Borrows.body.length).toBeGreaterThanOrEqual(3);
    expect(
      p1Borrows.body.every(
        (r: { userId: string }) => r.userId === 'user-patron-1',
      ),
    ).toBe(true);
    expect(
      p1Borrows.body.some(
        (r: { id: string }) => r.id === p2BorrowReq.body.id,
      ),
    ).toBe(false);
    const p1Statuses = p1Borrows.body.map(
      (r: { status: BorrowStatus }) => r.status,
    );
    expect(p1Statuses).toContain(BorrowStatus.APPROVED);
    expect(p1Statuses).toContain(BorrowStatus.REJECTED);
    expect(p1Statuses).toContain(BorrowStatus.RETURNED);

    // Patron 2 GET /borrow-requests/mine returns ONLY Patron 2's request
    const p2Borrows = await request(app.getHttpServer())
      .get('/borrow-requests/mine')
      .set('Authorization', `Bearer ${patron2Token}`)
      .expect(200);
    expect(p2Borrows.body).toHaveLength(1);
    expect(p2Borrows.body[0].id).toBe(p2BorrowReq.body.id);

    // Patron 1 GET /bookings/mine returns only Patron 1's bookings (including CANCELLED) and excludes Patron 2's booking
    const p1Bookings = await request(app.getHttpServer())
      .get('/bookings/mine')
      .set('Authorization', `Bearer ${patronToken}`)
      .expect(200);
    expect(
      p1Bookings.body.every(
        (b: { userId: string }) => b.userId === 'user-patron-1',
      ),
    ).toBe(true);
    expect(
      p1Bookings.body.some(
        (b: { id: string }) => b.id === p2Booking.body.id,
      ),
    ).toBe(false);
    expect(
      p1Bookings.body.some(
        (b: { id: string; status: BookingStatus }) =>
          b.id === p1CancelledBooking.body.id &&
          b.status === BookingStatus.CANCELLED,
      ),
    ).toBe(true);

    // Patron 2 GET /bookings/mine returns ONLY Patron 2's CONFIRMED booking with space info
    const p2Bookings = await request(app.getHttpServer())
      .get('/bookings/mine')
      .set('Authorization', `Bearer ${patron2Token}`)
      .expect(200);
    expect(p2Bookings.body).toHaveLength(1);
    expect(p2Bookings.body[0].id).toBe(p2Booking.body.id);
    expect(p2Bookings.body[0].status).toBe(BookingStatus.CONFIRMED);
    expect(p2Bookings.body[0].space.name).toBe('Quiet Study Room');

    // Librarian-only endpoints remain protected from patrons and continue to work for librarians
    await request(app.getHttpServer())
      .get('/borrow-requests')
      .set('Authorization', `Bearer ${patron2Token}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/bookings')
      .set('Authorization', `Bearer ${patron2Token}`)
      .expect(403);

    const librarianBorrows = await request(app.getHttpServer())
      .get('/borrow-requests')
      .set('Authorization', `Bearer ${librarianToken}`)
      .expect(200);
    expect(librarianBorrows.body.length).toBeGreaterThanOrEqual(4);
  });
});
