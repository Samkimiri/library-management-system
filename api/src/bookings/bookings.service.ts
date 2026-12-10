import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const BOOKING_INCLUDE = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
  space: true,
} as const;

function getTodayLocalIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async findActiveSpaces() {
    return this.prisma.space.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async findAll() {
    return this.prisma.booking.findMany({
      orderBy: [
        { bookingDate: 'asc' },
        { startTime: 'asc' },
        { createdAt: 'desc' },
      ],
      include: BOOKING_INCLUDE,
    });
  }

  async create(userId: string, dto: CreateBookingDto) {
    const bookingDate = this.parseAndValidateBookingDate(dto.date);
    this.validateTimeRange(dto.startTime, dto.endTime);

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const space = await tx.space.findUnique({
            where: { id: dto.spaceId },
          });

          if (!space) {
            throw new NotFoundException(
              `Space with ID "${dto.spaceId}" not found`,
            );
          }

          if (!space.isActive) {
            throw new BadRequestException(
              `Space "${space.name}" is currently inactive`,
            );
          }

          const conflictingBooking = await tx.booking.findFirst({
            where: {
              spaceId: dto.spaceId,
              bookingDate,
              status: { not: BookingStatus.CANCELLED },
              startTime: { lt: dto.endTime },
              endTime: { gt: dto.startTime },
            },
          });

          if (conflictingBooking) {
            throw new ConflictException(
              'The selected time slot overlaps with an existing booking',
            );
          }

          return tx.booking.create({
            data: {
              userId,
              spaceId: dto.spaceId,
              bookingDate,
              startTime: dto.startTime,
              endTime: dto.endTime,
              status: BookingStatus.PENDING,
            },
            include: BOOKING_INCLUDE,
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error: unknown) {
      if (this.isSerializationConflict(error)) {
        throw new ConflictException(
          'The selected time slot is no longer available due to a concurrent booking',
        );
      }
      throw error;
    }
  }

  private parseAndValidateBookingDate(dateStr: string): Date {
    const match = DATE_PATTERN.exec(dateStr);
    if (!match) {
      throw new BadRequestException('date must be in YYYY-MM-DD format');
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(Date.UTC(year, month - 1, day));

    if (
      parsed.getUTCFullYear() !== year ||
      parsed.getUTCMonth() !== month - 1 ||
      parsed.getUTCDate() !== day
    ) {
      throw new BadRequestException('date is not a valid calendar date');
    }

    if (dateStr < getTodayLocalIso()) {
      throw new BadRequestException('Booking date cannot be in the past');
    }

    return parsed;
  }

  private validateTimeRange(startTime: string, endTime: string): void {
    if (!TIME_PATTERN.test(startTime) || !TIME_PATTERN.test(endTime)) {
      throw new BadRequestException(
        'startTime and endTime must use 24-hour HH:mm format',
      );
    }

    if (endTime <= startTime) {
      throw new BadRequestException('endTime must be later than startTime');
    }
  }

  private isSerializationConflict(error: unknown): boolean {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2034'
    ) {
      return true;
    }
    if (
      error instanceof Prisma.PrismaClientUnknownRequestError &&
      error.message.includes('40001')
    ) {
      return true;
    }
    return false;
  }
}
