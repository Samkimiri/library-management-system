import { ArgumentsHost, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaExceptionFilter } from './prisma-exception.filter';

describe('PrismaExceptionFilter', () => {
  let filter: PrismaExceptionFilter;
  let loggerSpy: jest.SpyInstance;

  const createHost = (method = 'POST', url = '/bookings?secret=omit') => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({ method, url }),
        getResponse: () => ({ status }),
      }),
    } as unknown as ArgumentsHost;

    return { host, status, json };
  };

  beforeEach(() => {
    filter = new PrismaExceptionFilter();
    loggerSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    loggerSpy.mockRestore();
  });

  it.each(['P1001', 'P1017', 'P2024', 'P2028'])(
    'returns 503 Service Unavailable for transient Prisma error code %s and logs safely',
    (code) => {
      const { host, status, json } = createHost('POST', '/bookings?token=abc');
      const error = new Prisma.PrismaClientKnownRequestError(
        'Database connection string postgresql://user:secret@host/db failed',
        {
          code,
          clientVersion: '6.19.3',
          meta: { modelName: 'Booking' },
        },
      );

      filter.catch(error, host);

      expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
      expect(json).toHaveBeenCalledWith({
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        error: 'Service Unavailable',
        message:
          'Database temporarily unavailable. Please retry your request shortly.',
      });
      expect(loggerSpy).toHaveBeenCalledTimes(1);
      const logged = String(loggerSpy.mock.calls[0][0]);
      expect(logged).toContain(`code=${code}`);
      expect(logged).toContain('path=/bookings');
      expect(logged).toContain('model=Booking');
      expect(logged).toContain('transient=true');
      expect(logged).not.toContain('secret');
      expect(logged).not.toContain('token=abc');
    },
  );

  it('returns 503 Service Unavailable for PrismaClientInitializationError', () => {
    const { host, status, json } = createHost('POST', '/auth/login');
    const error = new Prisma.PrismaClientInitializationError(
      'Can not reach database server',
      '6.19.3',
      'P1001',
    );

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.SERVICE_UNAVAILABLE,
      error: 'Service Unavailable',
      message:
        'Database temporarily unavailable. Please retry your request shortly.',
    });
  });

  it('returns 500 Internal Server Error for non-transient Prisma errors', () => {
    const { host, status, json } = createHost('POST', '/books');
    const error = new Prisma.PrismaClientKnownRequestError(
      'Foreign key constraint failed',
      {
        code: 'P2003',
        clientVersion: '6.19.3',
      },
    );

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
    const logged = String(loggerSpy.mock.calls[0][0]);
    expect(logged).toContain('code=P2003');
    expect(logged).toContain('transient=false');
  });
});
