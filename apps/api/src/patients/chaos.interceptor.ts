import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
  ServiceUnavailableException,
} from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config';
import type { Request } from 'express';
import { setTimeout as delay } from 'node:timers/promises';

@Injectable()
export class ChaosInterceptor implements NestInterceptor {
  constructor(@Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'chaosEnabled'>) {}
  async intercept(context: ExecutionContext, next: CallHandler) {
    const req = context.switchToHttp().getRequest<Request>();
    if (this.config.chaosEnabled && req.get('x-no-chaos') !== 'true') {
      await delay(150 + Math.floor(Math.random() * 301));
      if (Math.random() < 0.1)
        throw new ServiceUnavailableException('Temporary interruption. Please try again.');
    }
    return next.handle();
  }
}
