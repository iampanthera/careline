import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/access';
import { Database } from './database/database.module';

@Controller()
export class HealthController {
  constructor(private readonly db: Database) {}
  @Public()
  @Get('health')
  async health() {
    await this.db.$queryRaw`SELECT 1`;
    return { ok: true };
  }
}
