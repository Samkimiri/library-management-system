import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGenreDto } from './dto/create-genre.dto';
import { UpdateGenreDto } from './dto/update-genre.dto';

@Injectable()
export class GenresService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createGenreDto: CreateGenreDto) {
    try {
      return await this.prisma.genre.create({
        data: {
          name: createGenreDto.name,
          description: createGenreDto.description,
        },
      });
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async findAll() {
    return this.prisma.genre.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const genre = await this.prisma.genre.findUnique({
      where: { id },
      include: { books: true },
    });

    if (!genre) {
      throw new NotFoundException(`Genre with ID "${id}" not found`);
    }

    return genre;
  }

  async update(id: string, updateGenreDto: UpdateGenreDto) {
    try {
      return await this.prisma.genre.update({
        where: { id },
        data: {
          ...(updateGenreDto.name !== undefined && {
            name: updateGenreDto.name,
          }),
          ...(updateGenreDto.description !== undefined && {
            description: updateGenreDto.description,
          }),
        },
      });
    } catch (error: unknown) {
      this.handlePrismaError(error, id);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.genre.delete({
        where: { id },
      });
    } catch (error: unknown) {
      this.handlePrismaError(error, id);
    }
  }

  private handlePrismaError(error: unknown, id?: string): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('A genre with this name already exists');
      }
      if (error.code === 'P2025') {
        throw new NotFoundException(
          id ? `Genre with ID "${id}" not found` : 'Genre not found',
        );
      }
      if (error.code === 'P2003') {
        throw new ConflictException(
          'Cannot delete a genre that has associated books',
        );
      }
    }
    if (
      error instanceof Prisma.PrismaClientUnknownRequestError &&
      (error.message.includes('23001') || error.message.includes('RESTRICT'))
    ) {
      throw new ConflictException(
        'Cannot delete a genre that has associated books',
      );
    }
    throw error;
  }
}
