import { Module } from '@nestjs/common';
import { ConfigModule } from './config';
import { HealthController } from './health.controller';
import { AuthModule } from './auth/auth.module';
import { PatientsModule } from './patients/patients.module';
import { DatabaseModule } from './database/database.module';

@Module({
  imports: [ConfigModule, DatabaseModule, AuthModule, PatientsModule],
  controllers: [HealthController],
})
export class AppModule {}
