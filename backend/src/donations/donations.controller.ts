import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  ParseIntPipe,
  StreamableFile,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import { extname, basename, resolve, sep } from 'path';
import {
  existsSync,
  createReadStream,
} from 'fs';

import { DonationsService } from './donations.service.js';
import { CloudinaryService } from '../cloudinary/cloudinary.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';

interface AuthenticatedRequest {
  user: {
    id: number;
    role: string;
  };
}

@Controller('donations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DonationsController {
  constructor(
    private readonly donationsService: DonationsService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  @Get()
  @Roles('ADMIN', 'USER')
  findAll(@Req() req: AuthenticatedRequest) {
    return this.donationsService.findAll(
      req.user.id,
      req.user.role,
    );
  }

  @Get(':id')
  @Roles('ADMIN', 'USER')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.donationsService.findOne(
      id,
      req.user.id,
      req.user.role,
    );
  }

  @Post()
  @Roles('USER')
  create(
    @Req() req: AuthenticatedRequest,
    @Body() body: {
      amount: unknown;
      paymentMethod: unknown;
    },
  ) {
    const amount = Number(body?.amount);
    const paymentMethod =
      typeof body?.paymentMethod === 'string'
        ? body.paymentMethod.trim()
        : '';

    if (
      body?.amount === undefined ||
      body?.amount === null ||
      body?.amount === '' ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      throw new BadRequestException(
        'Nominal donasi harus berupa bilangan bulat lebih dari 0',
      );
    }

    if (!paymentMethod) {
      throw new BadRequestException(
        'Metode pembayaran wajib diisi',
      );
    }

    return this.donationsService.create(
      req.user.id,
      amount,
      paymentMethod,
    );
  }

  @Post(':id/proof')
  @Roles('USER')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
      fileFilter: (req, file, callback) => {
        const allowedMimeTypes = [
          'image/jpeg',
          'image/png',
          'application/pdf',
        ];

        if (!allowedMimeTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException(
              'Format file harus JPG, PNG, atau PDF',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  async uploadProof(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException(
        'File bukti donasi wajib diunggah',
      );
    }

    const extension = extname(
      file.originalname,
    ).toLowerCase();

    if (!['.jpg', '.jpeg', '.png', '.pdf'].includes(extension)) {
      throw new BadRequestException(
        'Format file harus JPG, PNG, atau PDF',
      );
    }

    const buffer = file.buffer;

    const isJpeg =
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;

    const isPng =
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([
          0x89, 0x50, 0x4e, 0x47,
          0x0d, 0x0a, 0x1a, 0x0a,
        ]),
      );

    const isPdf =
      buffer.length >= 5 &&
      buffer.subarray(0, 5).toString() === '%PDF-';

    const validFile =
      ['.jpg', '.jpeg'].includes(extension)
        ? isJpeg
        : extension === '.png'
          ? isPng
          : extension === '.pdf'
            ? isPdf
            : false;

    if (!validFile) {
      throw new BadRequestException(
        'Isi file tidak sesuai dengan format yang diizinkan',
      );
    }

    // Pastikan pengguna memang boleh mengunggah bukti.
    await this.donationsService.assertCanUploadProof(
      id,
      req.user.id,
    );

    const resourceType = extension === '.pdf' ? 'raw' : 'image';

    const uploadedFile = await this.cloudinaryService.uploadFile(
      file,
      'donations',
      resourceType,
    );

    try {
      return await this.donationsService.uploadProof(
        id,
        req.user.id,
        uploadedFile.secure_url,
      );
    } catch (error) {
      await this.cloudinaryService.deleteFile(
        uploadedFile.public_id,
        resourceType,
      );

      throw error;
    }
  }

  // Mengambil bukti donasi dari Cloudinary atau file lokal lama.
  @Get(':id/proof')
  @Roles('ADMIN', 'USER')
  async getProof(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile | void> {
    const proofPath =
      await this.donationsService.getProofPath(
        id,
        req.user.id,
        req.user.role,
      );

    // File Cloudinary: redirect ke URL penyimpanan.
    if (/^https?:\/\//i.test(proofPath)) {
      res.redirect(proofPath);
      return;
    }

    // Kompatibilitas dengan file lokal yang sudah ada.
    const fileName = basename(proofPath);

    const extension = extname(fileName).toLowerCase();

    const contentTypes: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.pdf': 'application/pdf',
    };

    if (!contentTypes[extension]) {
      throw new BadRequestException(
        'Format bukti donasi tidak valid',
      );
    }

    const uploadDirectory = resolve(
      process.cwd(),
      'uploads',
      'donations',
    );

    const absolutePath = resolve(
      uploadDirectory,
      fileName,
    );

    if (
      !absolutePath.startsWith(
        uploadDirectory + sep,
      )
    ) {
      throw new BadRequestException(
        'Path file tidak valid',
      );
    }

    if (!existsSync(absolutePath)) {
      throw new NotFoundException(
        'File bukti donasi tidak ditemukan',
      );
    }

    res.set({
      'Content-Type': contentTypes[extension],
      'Content-Disposition': `inline; filename="${fileName}"`,
      'X-Content-Type-Options': 'nosniff',
    });

    return new StreamableFile(
      createReadStream(absolutePath),
    );
  }

  @Patch(':id/status')
  @Roles('ADMIN')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status: string },
  ) {
    const allowedStatuses = [
      'PENDING',
      'VERIFIED',
      'REJECTED',
    ];

    if (!body?.status) {
      throw new BadRequestException(
        'Status donasi wajib diisi',
      );
    }

    if (!allowedStatuses.includes(body.status)) {
      throw new BadRequestException(
        'Status donasi harus PENDING, VERIFIED, atau REJECTED',
      );
    }

    return this.donationsService.updateStatus(
      id,
      body.status,
    );
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.donationsService.remove(id);
  }
}