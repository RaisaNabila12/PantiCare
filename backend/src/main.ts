import { LoggingInterceptor } from './common/interceptors/logging.interceptor.js';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { AppModule } from './app.module.js';
import { CustomLogger } from './common/logger/custom.logger.js';
import express from 'express';
import { join } from 'path';

async function bootstrap() {
  const logger = new CustomLogger();

  logger.log('Starting NestJS application...', 'Bootstrap');

  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  app.useLogger(logger);
  app.useGlobalInterceptors(new LoggingInterceptor());

  logger.log('NestJS application created', 'Bootstrap');

  const allowedOrigins = [
    'http://localhost:3001',
    'http://localhost:3000',
    ...(process.env.FRONTEND_URLS || '')
      .split(',')
      .map((url) => url.trim())
      .filter(Boolean),
  ];

  const corsOptions: CorsOptions = {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        logger.warn(`Origin not allowed: ${origin}`, 'CORS');
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };

  app.enableCors(corsOptions);
  logger.log('CORS configured', 'Bootstrap');

  app.use('/uploads', express.static(join(process.cwd(), 'uploads')));
  logger.log('Static uploads configured', 'Bootstrap');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  logger.log('ValidationPipe configured', 'Bootstrap');

  const port = process.env.PORT ?? 3000;

  await app.listen(port);

  logger.log(`NestJS server started on port ${port}`, 'Bootstrap');
}

bootstrap().catch((error) => {
  const logger = new CustomLogger();

  logger.error(
    'NestJS failed to start',
    error instanceof Error ? error.stack : String(error),
    'Bootstrap',
  );

  throw error;
});
