import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

type PrismaUnhandledException =
  | Prisma.PrismaClientKnownRequestError
  | Prisma.PrismaClientUnknownRequestError
  | Prisma.PrismaClientInitializationError
  | Prisma.PrismaClientRustPanicError;

const TRANSIENT_PRISMA_CODES = new Set([
  'P1001',
  'P1002',
  'P1008',
  'P1017',
  'P2024',
  'P2028',
]);

@Catch(
  Prisma.PrismaClientKnownRequestError,
  Prisma.PrismaClientUnknownRequestError,
  Prisma.PrismaClientInitializationError,
  Prisma.PrismaClientRustPanicError,
)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: PrismaUnhandledException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const method = request?.method ?? 'UNKNOWN';
    const path = (request?.url ?? '/').split('?')[0];
    const errorName = exception.name || 'PrismaError';

    const errorCode = this.extractErrorCode(exception);
    const modelName = this.extractModelName(exception);
    const isTransient = this.isTransientConnectionError(exception, errorCode);

    const contextParts = [
      `method=${method}`,
      `path=${path}`,
      `type=${errorName}`,
      ...(errorCode ? [`code=${errorCode}`] : []),
      ...(modelName ? [`model=${modelName}`] : []),
      `transient=${String(isTransient)}`,
    ];

    this.logger.error(`Prisma error (${contextParts.join(' ')})`);

    if (isTransient) {
      response.status(HttpStatus.SERVICE_UNAVAILABLE).json({
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        error: 'Service Unavailable',
        message:
          'Database temporarily unavailable. Please retry your request shortly.',
      });
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
  }

  private extractErrorCode(
    exception: PrismaUnhandledException,
  ): string | undefined {
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return exception.code;
    }
    if (exception instanceof Prisma.PrismaClientInitializationError) {
      return exception.errorCode;
    }
    return undefined;
  }

  private extractModelName(
    exception: PrismaUnhandledException,
  ): string | undefined {
    if (
      exception instanceof Prisma.PrismaClientKnownRequestError &&
      typeof exception.meta?.modelName === 'string'
    ) {
      return exception.meta.modelName;
    }
    return undefined;
  }

  private isTransientConnectionError(
    exception: PrismaUnhandledException,
    errorCode?: string,
  ): boolean {
    if (exception instanceof Prisma.PrismaClientInitializationError) {
      return true;
    }
    if (errorCode && TRANSIENT_PRISMA_CODES.has(errorCode)) {
      return true;
    }
    return false;
  }
}
