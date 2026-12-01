import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { AppModule } from './app.module.js';
import express from 'express';
import { join } from 'path';

async function bootstrap() {
  console.log('[BOOT] Starting NestJS application...');

  const app = await NestFactory.create(AppModule);

  console.log('[BOOT] NestJS application created');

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
        console.error('[CORS] Origin not allowed:', origin);
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };

  app.enableCors(corsOptions);

  console.log('[BOOT] CORS configured');

  app.use('/uploads', express.static(join(process.cwd(), 'uploads')));

  console.log('[BOOT] Static uploads configured');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  console.log('[BOOT] ValidationPipe configured');

  const port = process.env.PORT ?? 3000;

  console.log('[BOOT] Starting server on port:', port);

  await app.listen(port);

  console.log('[BOOT] NestJS server started successfully');
}

bootstrap().catch((error) => {
  console.error('[BOOT ERROR] NestJS failed to start:', error);
  throw error;
});