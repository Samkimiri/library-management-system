import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

interface GenreSeed {
  name: string;
  description: string;
}

interface BookSeed {
  title: string;
  author: string;
  isbn: string;
  description: string;
  publishedYear: number;
  genreName: string;
}

interface SpaceSeed {
  name: string;
  description: string;
  capacity: number;
  isActive: boolean;
}

const genresData: GenreSeed[] = [
  {
    name: 'Fiction',
    description:
      'Literary and classic fiction exploring human experience and society.',
  },
  {
    name: 'Science Fiction',
    description:
      'Speculative works focused on future technology, space, and alternate societies.',
  },
  {
    name: 'Non-Fiction',
    description:
      'Factual works covering history, biography, psychology, and ideas.',
  },
  {
    name: 'Mystery & Thriller',
    description:
      'Suspenseful stories centered on investigations, puzzles, and crime.',
  },
  {
    name: 'Computer Science',
    description:
      'Software engineering, distributed systems, algorithms, and programming craft.',
  },
];

const booksData: BookSeed[] = [
  {
    title: 'To Kill a Mockingbird',
    author: 'Harper Lee',
    isbn: '9780061120084',
    description:
      'A coming-of-age novel addressing racial injustice in the American South.',
    publishedYear: 1960,
    genreName: 'Fiction',
  },
  {
    title: '1984',
    author: 'George Orwell',
    isbn: '9780451524935',
    description:
      'A dystopian story about totalitarian surveillance and control of truth.',
    publishedYear: 1949,
    genreName: 'Fiction',
  },
  {
    title: 'The Great Gatsby',
    author: 'F. Scott Fitzgerald',
    isbn: '9780743273565',
    description:
      'A portrait of ambition, wealth, and illusion during the Jazz Age.',
    publishedYear: 1925,
    genreName: 'Fiction',
  },
  {
    title: 'Beloved',
    author: 'Toni Morrison',
    isbn: '9781400033416',
    description:
      'A haunting exploration of memory, family, and the legacy of slavery.',
    publishedYear: 1987,
    genreName: 'Fiction',
  },
  {
    title: 'Dune',
    author: 'Frank Herbert',
    isbn: '9780441172719',
    description:
      'An epic tale of politics, ecology, and survival on the desert planet Arrakis.',
    publishedYear: 1965,
    genreName: 'Science Fiction',
  },
  {
    title: 'Neuromancer',
    author: 'William Gibson',
    isbn: '9780441569595',
    description:
      'A seminal cyberpunk novel following a washed-up hacker hired for a final job.',
    publishedYear: 1984,
    genreName: 'Science Fiction',
  },
  {
    title: 'The Left Hand of Darkness',
    author: 'Ursula K. Le Guin',
    isbn: '9780441478125',
    description:
      'An envoy navigates diplomacy and culture on the icy world of Gethen.',
    publishedYear: 1969,
    genreName: 'Science Fiction',
  },
  {
    title: 'Sapiens: A Brief History of Humankind',
    author: 'Yuval Noah Harari',
    isbn: '9780062316097',
    description:
      'A sweeping overview of human evolution, culture, and societal revolutions.',
    publishedYear: 2011,
    genreName: 'Non-Fiction',
  },
  {
    title: 'Educated',
    author: 'Tara Westover',
    isbn: '9780399590504',
    description:
      'A memoir of self-invention through education after an isolated upbringing.',
    publishedYear: 2018,
    genreName: 'Non-Fiction',
  },
  {
    title: 'Thinking, Fast and Slow',
    author: 'Daniel Kahneman',
    isbn: '9780374533557',
    description:
      'An examination of the two systems of thought that shape human judgment.',
    publishedYear: 2011,
    genreName: 'Non-Fiction',
  },
  {
    title: 'Murder on the Orient Express',
    author: 'Agatha Christie',
    isbn: '9780062693662',
    description:
      'Detective Hercule Poirot investigates a murder aboard a snowbound train.',
    publishedYear: 1934,
    genreName: 'Mystery & Thriller',
  },
  {
    title: 'The Girl with the Dragon Tattoo',
    author: 'Stieg Larsson',
    isbn: '9780307454546',
    description:
      'A journalist and a hacker uncover buried secrets in a decades-old disappearance.',
    publishedYear: 2005,
    genreName: 'Mystery & Thriller',
  },
  {
    title: 'Gone Girl',
    author: 'Gillian Flynn',
    isbn: '9780307588371',
    description:
      'A psychological thriller dissecting a sudden disappearance and a troubled marriage.',
    publishedYear: 2012,
    genreName: 'Mystery & Thriller',
  },
  {
    title: 'Clean Code',
    author: 'Robert C. Martin',
    isbn: '9780132350884',
    description:
      'Practical principles and patterns for writing readable, maintainable software.',
    publishedYear: 2008,
    genreName: 'Computer Science',
  },
  {
    title: 'Designing Data-Intensive Applications',
    author: 'Martin Kleppmann',
    isbn: '9781449373320',
    description:
      'An in-depth guide to the architecture of reliable, scalable, and maintainable data systems.',
    publishedYear: 2017,
    genreName: 'Computer Science',
  },
  {
    title: 'The Pragmatic Programmer',
    author: 'David Thomas & Andrew Hunt',
    isbn: '9780135957059',
    description:
      'Timeless practices for effective software design, tooling, and engineering.',
    publishedYear: 1999,
    genreName: 'Computer Science',
  },
];

const spacesData: SpaceSeed[] = [
  {
    name: 'Quiet Study Room',
    description:
      'Enclosed quiet study room designed for focused individual reading and research.',
    capacity: 4,
    isActive: true,
  },
  {
    name: 'Group Discussion Room',
    description:
      'Collaborative study room equipped with a shared table for group projects.',
    capacity: 8,
    isActive: true,
  },
  {
    name: 'Computer Workstation',
    description:
      'Dedicated desktop workstation for catalog research and academic software.',
    capacity: 1,
    isActive: true,
  },
];

async function main(): Promise<void> {
  const genreIdsByName = new Map<string, string>();

  for (const genre of genresData) {
    const upsertedGenre = await prisma.genre.upsert({
      where: { name: genre.name },
      update: { description: genre.description },
      create: {
        name: genre.name,
        description: genre.description,
      },
    });
    genreIdsByName.set(upsertedGenre.name, upsertedGenre.id);
  }

  for (const book of booksData) {
    const genreId = genreIdsByName.get(book.genreName);
    if (!genreId) {
      throw new Error(
        `Missing genre "${book.genreName}" for book "${book.title}"`,
      );
    }

    await prisma.book.upsert({
      where: { isbn: book.isbn },
      update: {
        title: book.title,
        author: book.author,
        description: book.description,
        publishedYear: book.publishedYear,
        genreId,
      },
      create: {
        title: book.title,
        author: book.author,
        isbn: book.isbn,
        description: book.description,
        publishedYear: book.publishedYear,
        genreId,
      },
    });
  }

  for (const space of spacesData) {
    await prisma.space.upsert({
      where: { name: space.name },
      update: {
        description: space.description,
        capacity: space.capacity,
        isActive: space.isActive,
      },
      create: {
        name: space.name,
        description: space.description,
        capacity: space.capacity,
        isActive: space.isActive,
      },
    });
  }

  const demoAccounts = [
    {
      name: 'Demo Patron',
      email: 'patron.demo@libraryhub.edu',
      password: 'DemoPatron123!',
      role: Role.PATRON,
    },
    {
      name: 'Demo Librarian',
      email: 'librarian.demo@libraryhub.edu',
      password: 'DemoLibrarian123!',
      role: Role.LIBRARIAN,
    },
  ];

  for (const account of demoAccounts) {
    const hashedPassword = await bcrypt.hash(account.password, 10);
    await prisma.user.upsert({
      where: { email: account.email },
      update: {
        name: account.name,
        password: hashedPassword,
        role: account.role,
      },
      create: {
        name: account.name,
        email: account.email,
        password: hashedPassword,
        role: account.role,
      },
    });
  }

  console.log(
    `Seed completed: upserted ${genresData.length} genres, ${booksData.length} books, ${spacesData.length} spaces, and ${demoAccounts.length} demo accounts.`,
  );
}

void main()
  .catch((error: unknown) => {
    console.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
