import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { APP_CONFIG, type AppConfig } from './config';
import { AppModule } from './app.module';
import { configure } from './common/http';

async function bootstrap() {
  const app = configure(await NestFactory.create(AppModule));
  app.enableShutdownHooks();
  await app.listen(app.get<AppConfig>(APP_CONFIG).port, '0.0.0.0');
}
void bootstrap();
