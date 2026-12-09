import { Controller, Get, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SMARTWATER_CONSTANTS } from '@smartwater/config';
import { PrismaService } from '../prisma/prisma.module';
import { RedisService } from '../redis/redis.module';
import { Public } from '../common/decorators/auth.decorators';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  @Public()
  async check() {
    let dbStatus: 'UP' | 'DOWN' = 'DOWN';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbStatus = 'UP';
    } catch {
      dbStatus = 'DOWN';
    }
    const redisStatus = await this.redis.ping();

    return {
      status: dbStatus === 'UP' && redisStatus === 'UP' ? 'ok' : 'degraded',
      database: dbStatus,
      redis: redisStatus,
      version: SMARTWATER_CONSTANTS.VERSION,
      environment: process.env.APP_ENV ?? process.env.NODE_ENV ?? 'development',
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  controllers: [HealthController],
})
export class HealthModule {}
