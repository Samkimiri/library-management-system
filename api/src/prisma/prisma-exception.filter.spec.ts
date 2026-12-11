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

  it.each(['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2028'])(
    'returns 503 Service Unavailable for transient Prisma error code %s and logs safely',
    (code) => {
      const { host, status, json } = createHost(
        'POST',
        '/bookings?token=abc&password=leaked',
      );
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
      expect(logged).not.toContain('postgresql://');
      expect(logged).not.toContain('token=abc');
      expect(logged).not.toContain('password=leaked');
    },
  );

  it('returns 503 Service Unavailable for PrismaClientInitializationError with or without errorCode', () => {
    const first = createHost('POST', '/auth/login?secret=top');
    filter.catch(
      new Prisma.PrismaClientInitializationError(
        'Can not reach database server postgresql://user:pass@host/db',
        '6.19.3',
        'P1001',
      ),
      first.host,
    );

    expect(first.status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
    expect(first.json).toHaveBeenCalledWith({
      statusCode: HttpStatus.SERVICE_UNAVAILABLE,
      error: 'Service Unavailable',
      message:
        'Database temporarily unavailable. Please retry your request shortly.',
    });
    expect(String(loggerSpy.mock.calls[0][0])).not.toContain('pass');
    expect(String(loggerSpy.mock.calls[0][0])).not.toContain('secret=top');

    const second = createHost('GET', '/bookings/spaces');
    filter.catch(
      new Prisma.PrismaClientInitializationError(
        'Initialization failed without code',
        '6.19.3',
      ),
      second.host,
    );
    expect(second.status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
  });

  it('returns 500 Internal Server Error for non-transient known, unknown, and rust panic errors', () => {
    const known = createHost('POST', '/books');
    filter.catch(
      new Prisma.PrismaClientKnownRequestError('Foreign key constraint failed', {
        code: 'P2003',
        clientVersion: '6.19.3',
      }),
      known.host,
    );
    expect(known.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(known.json).toHaveBeenCalledWith({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
    expect(String(loggerSpy.mock.calls[0][0])).toContain('code=P2003');
    expect(String(loggerSpy.mock.calls[0][0])).toContain('transient=false');

    const unknown = createHost('POST', '/books?password=hidden');
    filter.catch(
      new Prisma.PrismaClientUnknownRequestError(
        'Unexpected SQL error with token=xyz',
        { clientVersion: '6.19.3' },
      ),
      unknown.host,
    );
    expect(unknown.status).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    expect(String(loggerSpy.mock.calls[1][0])).toContain(
      'type=PrismaClientUnknownRequestError',
    );
    expect(String(loggerSpy.mock.calls[1][0])).not.toContain('password=hidden');
    expect(String(loggerSpy.mock.calls[1][0])).not.toContain('token=xyz');

    const panic = createHost('GET', '/genres');
    filter.catch(
      new Prisma.PrismaClientRustPanicError('Engine panic secret-sql', '6.19.3'),
      panic.host,
    );
    expect(panic.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(String(loggerSpy.mock.calls[2][0])).toContain(
      'type=PrismaClientRustPanicError',
    );
    expect(String(loggerSpy.mock.calls[2][0])).not.toContain('secret-sql');
  });
});
