import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma, Role } from '@prisma/client';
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

interface StoredGenre {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredBook {
  id: string;
  title: string;
  author: string;
  isbn: string;
  description: string | null;
  publishedYear: number | null;
  totalCopies: number;
  genreId: string;
  createdAt: Date;
  updatedAt: Date;
}

function knownPrismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('Mock Prisma error', {
    code,
    clientVersion: '6.19.3',
  });
}

function createInMemoryPrisma(librarianHash: string) {
  let seq = 1;
  const users: StoredUser[] = [
    {
      id: 'user-librarian-1',
      name: 'Head Librarian',
      email: 'librarian@example.com',
      password: librarianHash,
      role: Role.LIBRARIAN,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];
  const genres: StoredGenre[] = [];
  const books: StoredBook[] = [];

  const matchesBookWhere = (
    book: StoredBook,
    where?: Prisma.BookWhereInput,
  ): boolean => {
    if (!where) return true;
    if (where.genreId && book.genreId !== where.genreId) return false;
    if (Array.isArray(where.OR) && where.OR.length > 0) {
      const matched = where.OR.some((clause) => {
        if (
          clause.title &&
          typeof clause.title === 'object' &&
          'contains' in clause.title &&
          typeof clause.title.contains === 'string'
        ) {
          return book.title
            .toLowerCase()
            .includes(clause.title.contains.toLowerCase());
        }
        if (
          clause.author &&
          typeof clause.author === 'object' &&
          'contains' in clause.author &&
          typeof clause.author.contains === 'string'
        ) {
          return book.author
            .toLowerCase()
            .includes(clause.author.contains.toLowerCase());
        }
        return false;
      });
      if (!matched) return false;
    }
    return true;
  };

  return {
    $connect: () => Promise.resolve(),
    $disconnect: () => Promise.resolve(),
    user: {
      findUnique: ({
        where,
        select,
      }: {
        where: { email?: string; id?: string };
        select?: Record<string, boolean>;
      }) => {
        const found = users.find(
          (u) =>
            (where.email && u.email === where.email) ||
            (where.id && u.id === where.id),
        );
        if (!found) return Promise.resolve(null);
        if (!select) return Promise.resolve({ ...found });
        const picked: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(select)) {
          if (v) picked[k] = found[k as keyof StoredUser];
        }
        return Promise.resolve(picked);
      },
      create: ({
        data,
        select,
      }: {
        data: { name: string; email: string; password: string; role: Role };
        select?: Record<string, boolean>;
      }) => {
        if (users.some((u) => u.email === data.email)) {
          return Promise.reject(knownPrismaError('P2002'));
        }
        const now = new Date();
        const created: StoredUser = {
          id: `user-${seq++}`,
          name: data.name,
          email: data.email,
          password: data.password,
          role: data.role,
          createdAt: now,
          updatedAt: now,
        };
        users.push(created);
        if (!select) return Promise.resolve({ ...created });
        const picked: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(select)) {
          if (v) picked[k] = created[k as keyof StoredUser];
        }
        return Promise.resolve(picked);
      },
    },
    genre: {
      create: ({
        data,
      }: {
        data: { name: string; description?: string };
      }) => {
        if (genres.some((g) => g.name === data.name)) {
          return Promise.reject(knownPrismaError('P2002'));
        }
        const now = new Date();
        const created: StoredGenre = {
          id: `genre-${seq++}`,
          name: data.name,
          description: data.description ?? null,
          createdAt: now,
          updatedAt: now,
        };
        genres.push(created);
        return Promise.resolve({ ...created });
      },
      findMany: () =>
        Promise.resolve(
          [...genres].sort((a, b) => a.name.localeCompare(b.name)),
        ),
      findUnique: ({
        where,
        include,
      }: {
        where: { id: string };
        include?: { books?: boolean };
      }) => {
        const found = genres.find((g) => g.id === where.id);
        if (!found) return Promise.resolve(null);
        if (include?.books) {
          return Promise.resolve({
            ...found,
            books: books.filter((b) => b.genreId === found.id),
          });
        }
        return Promise.resolve({ ...found });
      },
      update: ({
        where,
        data,
      }: {
        where: { id: string };
        data: { name?: string; description?: string };
      }) => {
        const idx = genres.findIndex((g) => g.id === where.id);
        if (idx === -1) return Promise.reject(knownPrismaError('P2025'));
        if (
          data.name !== undefined &&
          genres.some((g) => g.name === data.name && g.id !== where.id)
        ) {
          return Promise.reject(knownPrismaError('P2002'));
        }
        genres[idx] = {
          ...genres[idx],
          ...(data.name !== undefined && { name: data.name }),
          ...(data.description !== undefined && {
            description: data.description,
          }),
          updatedAt: new Date(),
        };
        return Promise.resolve({ ...genres[idx] });
      },
      delete: ({ where }: { where: { id: string } }) => {
        const idx = genres.findIndex((g) => g.id === where.id);
        if (idx === -1) return Promise.reject(knownPrismaError('P2025'));
        if (books.some((b) => b.genreId === where.id)) {
          return Promise.reject(knownPrismaError('P2003'));
        }
        const [removed] = genres.splice(idx, 1);
        return Promise.resolve({ ...removed });
      },
    },
    book: {
      create: ({
        data,
        include,
      }: {
        data: {
          title: string;
          author: string;
          isbn: string;
          totalCopies: number;
          genreId: string;
          description?: string;
          publishedYear?: number;
        };
        include?: { genre?: boolean };
      }) => {
        if (books.some((b) => b.isbn === data.isbn)) {
          return Promise.reject(knownPrismaError('P2002'));
        }
        const genre = genres.find((g) => g.id === data.genreId);
        if (!genre) return Promise.reject(knownPrismaError('P2003'));
        const now = new Date(Date.now() + seq);
        const created: StoredBook = {
          id: `book-${seq++}`,
          title: data.title,
          author: data.author,
          isbn: data.isbn,
          description: data.description ?? null,
          publishedYear: data.publishedYear ?? null,
          totalCopies: data.totalCopies,
          genreId: data.genreId,
          createdAt: now,
          updatedAt: now,
        };
        books.push(created);
        return Promise.resolve(
          include?.genre ? { ...created, genre: { ...genre } } : { ...created },
        );
      },
      count: ({ where }: { where?: Prisma.BookWhereInput }) =>
        Promise.resolve(
          books.filter((b) => matchesBookWhere(b, where)).length,
        ),
      findMany: ({
        where,
        skip = 0,
        take = 10,
        include,
      }: {
        where?: Prisma.BookWhereInput;
        skip?: number;
        take?: number;
        include?: { genre?: boolean };
      }) => {
        const filtered = books
          .filter((b) => matchesBookWhere(b, where))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(skip, skip + take)
          .map((b) => {
            if (!include?.genre) return { ...b };
            const genre = genres.find((g) => g.id === b.genreId) ?? null;
            return { ...b, genre };
          });
        return Promise.resolve(filtered);
      },
      findUnique: ({
        where,
        include,
      }: {
        where: { id: string };
        include?: { genre?: boolean };
      }) => {
        const found = books.find((b) => b.id === where.id);
        if (!found) return Promise.resolve(null);
        if (!include?.genre) return Promise.resolve({ ...found });
        const genre = genres.find((g) => g.id === found.genreId) ?? null;
        return Promise.resolve({ ...found, genre });
      },
      update: ({
        where,
        data,
        include,
      }: {
        where: { id: string };
        data: Partial<StoredBook>;
        include?: { genre?: boolean };
      }) => {
        const idx = books.findIndex((b) => b.id === where.id);
        if (idx === -1) return Promise.reject(knownPrismaError('P2025'));
        if (
          data.isbn !== undefined &&
          books.some((b) => b.isbn === data.isbn && b.id !== where.id)
        ) {
          return Promise.reject(knownPrismaError('P2002'));
        }
        books[idx] = {
          ...books[idx],
          ...data,
          updatedAt: new Date(),
        };
        const genre = genres.find((g) => g.id === books[idx].genreId) ?? null;
        return Promise.resolve(
          include?.genre ? { ...books[idx], genre } : { ...books[idx] },
        );
      },
      delete: ({
        where,
        include,
      }: {
        where: { id: string };
        include?: { genre?: boolean };
      }) => {
        const idx = books.findIndex((b) => b.id === where.id);
        if (idx === -1) return Promise.reject(knownPrismaError('P2025'));
        const [removed] = books.splice(idx, 1);
        const genre = genres.find((g) => g.id === removed.genreId) ?? null;
        return Promise.resolve(
          include?.genre ? { ...removed, genre } : { ...removed },
        );
      },
    },
    __users: users,
  };
}

describe('Assignment 2 Backend Core (e2e)', () => {
  let app: INestApplication<App>;
  let mockPrisma: ReturnType<typeof createInMemoryPrisma>;
  let patronToken: string;
  let librarianToken: string;
  let genreSciFiId: string;
  let genreHistoryId: string;
  let tempGenreId: string;
  let createdBookId: string;

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'e2e-fallback-jwt-secret';
    const librarianHash = await bcrypt.hash('LibrarianPass123!', 10);
    mockPrisma = createInMemoryPrisma(librarianHash);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
      }),
    );
    app.enableCors();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('validates DTOs and strips extra properties on registration (never allowing LIBRARIAN self-assignment)', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ name: '', email: 'not-an-email', password: '123' })
      .expect(400);

    const registerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'Patron User',
        email: 'patron@example.com',
        password: 'PatronPass123!',
        role: 'LIBRARIAN',
      })
      .expect(201);

    expect(registerRes.body.role).toBe(Role.PATRON);
    expect(registerRes.body.password).toBeUndefined();

    const storedUser = mockPrisma.__users.find(
      (u) => u.email === 'patron@example.com',
    );
    expect(storedUser).toBeDefined();
    expect(storedUser?.password).not.toBe('PatronPass123!');
    await expect(
      bcrypt.compare('PatronPass123!', storedUser!.password),
    ).resolves.toBe(true);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'Duplicate',
        email: 'patron@example.com',
        password: 'PatronPass123!',
      })
      .expect(409);
  });

  it('authenticates users via POST /auth/login and rejects invalid credentials', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'patron@example.com', password: 'WrongPassword!' })
      .expect(401);

    const patronLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'patron@example.com', password: 'PatronPass123!' })
      .expect(200);
    expect(typeof patronLogin.body.access_token).toBe('string');
    expect(patronLogin.body.user.role).toBe(Role.PATRON);
    expect(patronLogin.body.user.password).toBeUndefined();
    patronToken = patronLogin.body.access_token as string;

    const librarianLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'librarian@example.com', password: 'LibrarianPass123!' })
      .expect(200);
    expect(typeof librarianLogin.body.access_token).toBe('string');
    expect(librarianLogin.body.user.role).toBe(Role.LIBRARIAN);
    librarianToken = librarianLogin.body.access_token as string;
  });

  it('supports public Genre GET and enforces LIBRARIAN-only Genre mutations with validation and error handling', async () => {
    await request(app.getHttpServer())
      .post('/genres')
      .send({ name: 'Unauthenticated Genre' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/genres')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ name: 'Patron Genre' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/genres')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ name: '' })
      .expect(400);

    const sciFi = await request(app.getHttpServer())
      .post('/genres')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ name: 'Science Fiction', description: 'Sci-fi books' })
      .expect(201);
    genreSciFiId = sciFi.body.id as string;

    const history = await request(app.getHttpServer())
      .post('/genres')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ name: 'History', description: 'History books' })
      .expect(201);
    genreHistoryId = history.body.id as string;

    const tempGenre = await request(app.getHttpServer())
      .post('/genres')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ name: 'Temporary Genre' })
      .expect(201);
    tempGenreId = tempGenre.body.id as string;

    await request(app.getHttpServer())
      .post('/genres')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ name: 'History' })
      .expect(409);

    const listRes = await request(app.getHttpServer()).get('/genres').expect(200);
    expect(listRes.body).toHaveLength(3);

    const oneRes = await request(app.getHttpServer())
      .get(`/genres/${genreSciFiId}`)
      .expect(200);
    expect(oneRes.body.name).toBe('Science Fiction');

    await request(app.getHttpServer())
      .get('/genres/does-not-exist')
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/genres/${tempGenreId}`)
      .send({ description: 'Unauthorized update' })
      .expect(401);

    await request(app.getHttpServer())
      .patch(`/genres/${tempGenreId}`)
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ description: 'Patron update' })
      .expect(403);

    const patchRes = await request(app.getHttpServer())
      .patch(`/genres/${tempGenreId}`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ description: 'Updated description' })
      .expect(200);
    expect(patchRes.body.description).toBe('Updated description');

    await request(app.getHttpServer())
      .patch('/genres/does-not-exist')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ description: 'Missing genre' })
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/genres/${tempGenreId}`)
      .expect(401);

    await request(app.getHttpServer())
      .delete(`/genres/${tempGenreId}`)
      .set('Authorization', `Bearer ${patronToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/genres/${tempGenreId}`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/genres/${tempGenreId}`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .expect(404);
  });

  it('rejects unauthenticated and PATRON book mutations, but allows LIBRARIAN', async () => {
    const bookPayload = {
      title: 'Dune',
      author: 'Frank Herbert',
      isbn: '9780441172719',
      totalCopies: 5,
      genreId: genreSciFiId,
    };

    await request(app.getHttpServer())
      .post('/books')
      .send(bookPayload)
      .expect(401);

    await request(app.getHttpServer())
      .post('/books')
      .set('Authorization', `Bearer ${patronToken}`)
      .send(bookPayload)
      .expect(403);

    await request(app.getHttpServer())
      .post('/books')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ ...bookPayload, totalCopies: 0 })
      .expect(400);

    const createdRes = await request(app.getHttpServer())
      .post('/books')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send(bookPayload)
      .expect(201);
    createdBookId = createdRes.body.id as string;
    expect(createdRes.body.genre.name).toBe('Science Fiction');

    await request(app.getHttpServer())
      .post('/books')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({
        title: 'Neuromancer',
        author: 'William Gibson',
        isbn: '9780441569595',
        totalCopies: 3,
        genreId: genreSciFiId,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/books')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({
        title: 'Sapiens',
        author: 'Yuval Noah Harari',
        isbn: '9780062316097',
        totalCopies: 4,
        genreId: genreHistoryId,
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/books/${createdBookId}`)
      .send({ totalCopies: 10 })
      .expect(401);

    await request(app.getHttpServer())
      .patch(`/books/${createdBookId}`)
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ totalCopies: 10 })
      .expect(403);

    const updatedRes = await request(app.getHttpServer())
      .patch(`/books/${createdBookId}`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ totalCopies: 7 })
      .expect(200);
    expect(updatedRes.body.totalCopies).toBe(7);

    await request(app.getHttpServer())
      .delete(`/books/${createdBookId}`)
      .expect(401);

    await request(app.getHttpServer())
      .delete(`/books/${createdBookId}`)
      .set('Authorization', `Bearer ${patronToken}`)
      .expect(403);
  });

  it('supports public Book GET, case-insensitive title/author search, genre filtering, and pagination', async () => {
    const titleSearch = await request(app.getHttpServer())
      .get('/books?search=DUNE')
      .expect(200);
    expect(titleSearch.body.total).toBe(1);
    expect(titleSearch.body.data[0].title).toBe('Dune');

    const authorSearch = await request(app.getHttpServer())
      .get('/books?search=harari')
      .expect(200);
    expect(authorSearch.body.total).toBe(1);
    expect(authorSearch.body.data[0].title).toBe('Sapiens');

    const genreFiltered = await request(app.getHttpServer())
      .get(`/books?genreId=${genreSciFiId}&page=1&limit=1`)
      .expect(200);
    expect(genreFiltered.body.total).toBe(2);
    expect(genreFiltered.body.page).toBe(1);
    expect(genreFiltered.body.limit).toBe(1);
    expect(genreFiltered.body.totalPages).toBe(2);
    expect(genreFiltered.body.data).toHaveLength(1);
    expect(genreFiltered.body.data[0].genre.id).toBe(genreSciFiId);

    const page2 = await request(app.getHttpServer())
      .get(`/books?genreId=${genreSciFiId}&page=2&limit=1`)
      .expect(200);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.data[0].id).not.toBe(genreFiltered.body.data[0].id);

    await request(app.getHttpServer())
      .get('/books?page=0')
      .expect(400);

    const bookDetail = await request(app.getHttpServer())
      .get(`/books/${createdBookId}`)
      .expect(200);
    expect(bookDetail.body.genre.name).toBe('Science Fiction');

    await request(app.getHttpServer())
      .delete(`/books/${createdBookId}`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/books/${createdBookId}`)
      .expect(404);
  });
});
