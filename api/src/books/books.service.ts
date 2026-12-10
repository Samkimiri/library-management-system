import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookDto } from './dto/create-book.dto';
import { QueryBooksDto } from './dto/query-books.dto';
import { UpdateBookDto } from './dto/update-book.dto';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

@Injectable()
export class BooksService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createBookDto: CreateBookDto) {
    await this.ensureGenreExists(createBookDto.genreId);

    try {
      return await this.prisma.book.create({
        data: {
          title: createBookDto.title,
          author: createBookDto.author,
          isbn: createBookDto.isbn,
          totalCopies: createBookDto.totalCopies,
          genreId: createBookDto.genreId,
          description: createBookDto.description,
          publishedYear: createBookDto.publishedYear,
        },
        include: { genre: true },
      });
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async findAll(query: QueryBooksDto = {}) {
    const page = this.parsePaginationValue(
      query.page,
      DEFAULT_PAGE,
      1,
      undefined,
      'page',
    );
    const limit = this.parsePaginationValue(
      query.limit,
      DEFAULT_LIMIT,
      1,
      MAX_LIMIT,
      'limit',
    );

    const where: Prisma.BookWhereInput = {};
    const genreId = query.genreId?.trim();
    if (genreId) {
      where.genreId = genreId;
    }

    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { author: { contains: search, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;
    const total = await this.prisma.book.count({ where });
    const data = await this.prisma.book.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { genre: true },
    });

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      total,
      page,
      limit,
      totalPages,
    };
  }

  async findOne(id: string) {
    const book = await this.prisma.book.findUnique({
      where: { id },
      include: { genre: true },
    });

    if (!book) {
      throw new NotFoundException(`Book with ID "${id}" not found`);
    }

    return book;
  }

  async update(id: string, updateBookDto: UpdateBookDto) {
    if (updateBookDto.genreId !== undefined) {
      await this.ensureGenreExists(updateBookDto.genreId);
    }

    try {
      return await this.prisma.book.update({
        where: { id },
        data: {
          ...(updateBookDto.title !== undefined && {
            title: updateBookDto.title,
          }),
          ...(updateBookDto.author !== undefined && {
            author: updateBookDto.author,
          }),
          ...(updateBookDto.isbn !== undefined && { isbn: updateBookDto.isbn }),
          ...(updateBookDto.totalCopies !== undefined && {
            totalCopies: updateBookDto.totalCopies,
          }),
          ...(updateBookDto.genreId !== undefined && {
            genreId: updateBookDto.genreId,
          }),
          ...(updateBookDto.description !== undefined && {
            description: updateBookDto.description,
          }),
          ...(updateBookDto.publishedYear !== undefined && {
            publishedYear: updateBookDto.publishedYear,
          }),
        },
        include: { genre: true },
      });
    } catch (error: unknown) {
      this.handlePrismaError(error, id);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.book.delete({
        where: { id },
        include: { genre: true },
      });
    } catch (error: unknown) {
      this.handlePrismaError(error, id);
    }
  }

  private async ensureGenreExists(genreId: string): Promise<void> {
    const genre = await this.prisma.genre.findUnique({
      where: { id: genreId },
      select: { id: true },
    });

    if (!genre) {
      throw new NotFoundException(`Genre with ID "${genreId}" not found`);
    }
  }

  private parsePaginationValue(
    raw: number | string | undefined,
    defaultValue: number,
    min: number,
    max: number | undefined,
    fieldName: string,
  ): number {
    if (raw === undefined || raw === '') {
      return defaultValue;
    }

    const parsed = typeof raw === 'number' ? raw : Number(raw);
    if (!Number.isInteger(parsed) || parsed < min) {
      throw new BadRequestException(
        `${fieldName} must be an integer greater than or equal to ${min}`,
      );
    }
    if (max !== undefined && parsed > max) {
      throw new BadRequestException(
        `${fieldName} must be less than or equal to ${max}`,
      );
    }

    return parsed;
  }

  private handlePrismaError(error: unknown, id?: string): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('A book with this ISBN already exists');
      }
      if (error.code === 'P2025') {
        throw new NotFoundException(
          id ? `Book with ID "${id}" not found` : 'Book not found',
        );
      }
      if (error.code === 'P2003') {
        throw new NotFoundException('Referenced genre not found');
      }
    }
    throw error;
  }
}
