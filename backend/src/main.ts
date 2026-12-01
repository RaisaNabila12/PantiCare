import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { AppModule } from './app.module.js';
import express from 'express';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Alamat frontend yang diizinkan mengakses backend
  const allowedOrigins = [
    'http://localhost:3001',
    'http://localhost:3000',
    ...(process.env.FRONTEND_URLS || '')
      .split(',')
      .map((url) => url.trim())
      .filter(Boolean),
  ];

  // Konfigurasi CORS
  const corsOptions: CorsOptions = {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };

  app.enableCors(corsOptions);

  // Folder uploads untuk file lokal lama
  app.use(
    '/uploads',
    express.static(join(process.cwd(), 'uploads')),
  );

  // Validasi request
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Jalankan server
  await app.listen(process.env.PORT ?? 3000);
}

await bootstrap();