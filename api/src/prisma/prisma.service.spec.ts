import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { PrismaModule } from './prisma.module';
import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  let service: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [PrismaModule],
    }).compile();

    service = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should be resolved through AppModule', async () => {
    const appModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const appPrismaService = appModule.get<PrismaService>(PrismaService);
    expect(appPrismaService).toBeDefined();
    expect(typeof appPrismaService.onModuleInit).toBe('function');
    expect(typeof appPrismaService.onModuleDestroy).toBe('function');
    expect(typeof appPrismaService.$connect).toBe('function');
    expect(typeof appPrismaService.$disconnect).toBe('function');
    expect(appPrismaService.user).toBeDefined();
    expect(appPrismaService.genre).toBeDefined();
    expect(appPrismaService.book).toBeDefined();

    const disconnectSpy = jest
      .spyOn(appPrismaService, '$disconnect')
      .mockResolvedValue(undefined);
    await appModule.close();
    disconnectSpy.mockRestore();
  });

  it('should connect on module init', async () => {
    const connectSpy = jest
      .spyOn(service, '$connect')
      .mockResolvedValue(undefined);

    await service.onModuleInit();

    expect(connectSpy).toHaveBeenCalledTimes(1);
    connectSpy.mockRestore();
  });

  it('should disconnect on module destroy', async () => {
    const disconnectSpy = jest
      .spyOn(service, '$disconnect')
      .mockResolvedValue(undefined);

    await service.onModuleDestroy();

    expect(disconnectSpy).toHaveBeenCalledTimes(1);
    disconnectSpy.mockRestore();
  });
});
