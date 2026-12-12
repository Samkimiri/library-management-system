import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BorrowStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto';
import { UpdateBorrowRequestStatusDto } from './dto/update-borrow-request-status.dto';
import { calculateFine, getConfiguredFineRate } from './fine-calculator';

const BORROW_REQUEST_INCLUDE = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
  books: {
    include: {
      genre: true,
    },
  },
} as const;

@Injectable()
export class BorrowRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, createBorrowRequestDto: CreateBorrowRequestDto) {
    const bookIds = createBorrowRequestDto.bookIds.map((id) => id.trim());
    if (bookIds.some((id) => !id)) {
      throw new BadRequestException('bookIds must contain non-empty book IDs');
    }
    if (new Set(bookIds).size !== bookIds.length) {
      throw new BadRequestException('bookIds must not contain duplicate IDs');
    }

    const existingBooks = await this.prisma.book.findMany({
      where: { id: { in: bookIds } },
      select: { id: true },
    });

    if (existingBooks.length !== bookIds.length) {
      const foundIds = new Set(existingBooks.map((book) => book.id));
      const missingIds = bookIds.filter((id) => !foundIds.has(id));
      throw new NotFoundException(
        `One or more requested books were not found: ${missingIds.join(', ')}`,
      );
    }

    return this.prisma.borrowRequest.create({
      data: {
        userId,
        status: BorrowStatus.PENDING,
        fineAmount: 0,
        books: {
          connect: bookIds.map((id) => ({ id })),
        },
      },
      include: BORROW_REQUEST_INCLUDE,
    });
  }

  async findMine(userId: string) {
    return this.prisma.borrowRequest.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: BORROW_REQUEST_INCLUDE,
    });
  }

  async findAll() {
    return this.prisma.borrowRequest.findMany({
      orderBy: { createdAt: 'desc' },
      include: BORROW_REQUEST_INCLUDE,
    });
  }

  async updateStatus(
    id: string,
    updateDto: UpdateBorrowRequestStatusDto,
  ) {
    const existing = await this.prisma.borrowRequest.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Borrow request with ID "${id}" not found`);
    }

    if (
      existing.status === BorrowStatus.RETURNED ||
      existing.status === BorrowStatus.REJECTED
    ) {
      throw new BadRequestException(
        `Cannot update a borrow request that is already ${existing.status}`,
      );
    }

    if (
      existing.status === BorrowStatus.BORROWED &&
      updateDto.status === BorrowStatus.PENDING
    ) {
      throw new BadRequestException(
        'Cannot transition a BORROWED borrow request back to PENDING',
      );
    }

    if (
      updateDto.returnedAt !== undefined &&
      updateDto.status !== BorrowStatus.RETURNED
    ) {
      throw new BadRequestException(
        'returnedAt can only be provided when setting status to RETURNED',
      );
    }

    const parsedDueDate =
      updateDto.dueDate !== undefined
        ? this.parseDateField(updateDto.dueDate, 'dueDate')
        : undefined;
    const parsedReturnedAt =
      updateDto.returnedAt !== undefined
        ? this.parseDateField(updateDto.returnedAt, 'returnedAt')
        : undefined;

    if (updateDto.status === BorrowStatus.RETURNED) {
      const effectiveDueDate = parsedDueDate ?? existing.dueDate;
      if (!effectiveDueDate) {
        throw new BadRequestException(
          'A dueDate is required before marking a borrow request as RETURNED',
        );
      }

      const effectiveReturnedAt = parsedReturnedAt ?? new Date();
      const fineAmount = calculateFine(
        effectiveDueDate,
        effectiveReturnedAt,
        getConfiguredFineRate(),
      );

      return this.prisma.borrowRequest.update({
        where: { id },
        data: {
          status: BorrowStatus.RETURNED,
          dueDate: effectiveDueDate,
          returnedAt: effectiveReturnedAt,
          fineAmount,
        },
        include: BORROW_REQUEST_INCLUDE,
      });
    }

    return this.prisma.borrowRequest.update({
      where: { id },
      data: {
        status: updateDto.status,
        ...(parsedDueDate !== undefined && { dueDate: parsedDueDate }),
      },
      include: BORROW_REQUEST_INCLUDE,
    });
  }

  private parseDateField(value: string, fieldName: string): Date {
    const parsed = new Date(value);
    if (!Number.isFinite(parsed.getTime())) {
      throw new BadRequestException(`Invalid ${fieldName} date`);
    }
    return parsed;
  }
}
