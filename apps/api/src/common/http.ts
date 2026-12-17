import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { STATUS_CODES } from 'node:http';
import type { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';

function responseStatus(error: unknown) {
  if (error instanceof HttpException) return error.getStatus();
  if (error instanceof Error && 'type' in error && error.type === 'entity.too.large')
    return HttpStatus.PAYLOAD_TOO_LARGE;
  return HttpStatus.INTERNAL_SERVER_ERROR;
}

@Catch()
class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>(),
      res = http.getResponse<Response>();
    const statusCode = responseStatus(exception);
    const payload = exception instanceof HttpException ? exception.getResponse() : null;
    const error = STATUS_CODES[statusCode] ?? 'Error';
    const message =
      typeof payload === 'string'
        ? payload
        : payload && 'message' in payload
          ? payload.message
          : error;
    if (statusCode >= 500 && !(exception instanceof HttpException)) {
      // Exclude raw messages and stacks, which can include parameters or patient data.
      console.error(
        JSON.stringify({
          event: 'request.failed',
          requestId: res.getHeader('x-request-id'),
          errorType: exception instanceof Error ? exception.constructor.name : 'UnknownError',
        }),
      );
    }
    res.status(statusCode).json({
      statusCode,
      error,
      message,
      timestamp: new Date().toISOString(),
      path: req.path,
      requestId: res.getHeader('x-request-id'),
    });
  }
}

export function configure(app: INestApplication) {
  app.use(helmet());
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = randomUUID(),
      start = performance.now();
    res.setHeader('x-request-id', requestId);
    res.setHeader('cache-control', 'no-store');
    res.on('finish', () => {
      if (process.env.NODE_ENV !== 'test')
        console.info(
          JSON.stringify({
            requestId,
            method: req.method,
            path: req.path,
            status: res.statusCode,
            duration: Math.round(performance.now() - start),
          }),
        );
    });
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  return app;
}
