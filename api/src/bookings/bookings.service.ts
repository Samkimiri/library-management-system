import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { GetAvailabilityDto } from './dto/get-availability.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const BOOKING_TX_OPTIONS = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  maxWait: 10000,
  timeout: 20000,
} as const;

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

  async findMine(userId: string) {
    return this.prisma.booking.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { bookingDate: 'desc' }],
      include: {
        space: true,
      },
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

  async getAvailability(dto: GetAvailabilityDto) {
    const weekStartDate = this.parseCalendarDate(dto.weekStart, 'weekStart');
    if (weekStartDate.getUTCDay() !== 1) {
      throw new BadRequestException('weekStart must be a Monday');
    }

    const space = await this.prisma.space.findUnique({
      where: { id: dto.spaceId },
    });

    if (!space) {
      throw new NotFoundException(`Space with ID "${dto.spaceId}" not found`);
    }

    if (!space.isActive) {
      throw new BadRequestException(
        `Space "${space.name}" is currently inactive`,
      );
    }

    const startYear = weekStartDate.getUTCFullYear();
    const startMonth = weekStartDate.getUTCMonth();
    const startDay = weekStartDate.getUTCDate();

    const days: string[] = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const dayDate = new Date(
        Date.UTC(startYear, startMonth, startDay + offset),
      );
      days.push(this.formatUtcDateIso(dayDate));
    }

    const weekEndDate = new Date(Date.UTC(startYear, startMonth, startDay + 6));

    const rawBookings = await this.prisma.booking.findMany({
      where: {
        spaceId: dto.spaceId,
        bookingDate: {
          gte: weekStartDate,
          lte: weekEndDate,
        },
        status: { not: BookingStatus.CANCELLED },
      },
      select: {
        spaceId: true,
        bookingDate: true,
        startTime: true,
        endTime: true,
        status: true,
      },
      orderBy: [{ bookingDate: 'asc' }, { startTime: 'asc' }],
    });

    const bookings = rawBookings.map((booking) => ({
      spaceId: booking.spaceId,
      bookingDate: this.formatUtcDateIso(booking.bookingDate),
      startTime: booking.startTime,
      endTime: booking.endTime,
      status: booking.status,
    }));

    return {
      spaceId: space.id,
      weekStart: days[0],
      weekEnd: days[6],
      days,
      bookings,
    };
  }

  async updateStatus(id: string, dto: UpdateBookingStatusDto) {
    if (
      dto.status !== BookingStatus.CONFIRMED &&
      dto.status !== BookingStatus.CANCELLED
    ) {
      throw new BadRequestException('status must be CONFIRMED or CANCELLED');
    }

    const existing = await this.prisma.booking.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Booking with ID "${id}" not found`);
    }

    if (
      existing.status === BookingStatus.CANCELLED &&
      dto.status === BookingStatus.CONFIRMED
    ) {
      const conflictingBooking = await this.prisma.booking.findFirst({
        where: {
          id: { not: id },
          spaceId: existing.spaceId,
          bookingDate: existing.bookingDate,
          status: { not: BookingStatus.CANCELLED },
          startTime: { lt: existing.endTime },
          endTime: { gt: existing.startTime },
        },
      });

      if (conflictingBooking) {
        throw new ConflictException(
          'Cannot confirm booking because the time slot overlaps with an active booking',
        );
      }
    }

    return this.prisma.booking.update({
      where: { id },
      data: { status: dto.status },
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
            select: { id: true },
          });

          if (conflictingBooking) {
            throw new ConflictException(
              'The selected time slot overlaps with an existing booking',
            );
          }

          const createdBooking = await tx.booking.create({
            data: {
              userId,
              spaceId: dto.spaceId,
              bookingDate,
              startTime: dto.startTime,
              endTime: dto.endTime,
              status: BookingStatus.PENDING,
            },
            include: {
              user: BOOKING_INCLUDE.user,
            },
          });

          return {
            ...createdBooking,
            space,
          };
        },
        BOOKING_TX_OPTIONS,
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

  private parseCalendarDate(dateStr: string, fieldName: string): Date {
    const match = DATE_PATTERN.exec(dateStr);
    if (!match) {
      throw new BadRequestException(
        `${fieldName} must be in YYYY-MM-DD format`,
      );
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
      throw new BadRequestException(
        `${fieldName} is not a valid calendar date`,
      );
    }

    return parsed;
  }

  private formatUtcDateIso(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private parseAndValidateBookingDate(dateStr: string): Date {
    const parsed = this.parseCalendarDate(dateStr, 'date');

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
