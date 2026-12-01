import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  ParseIntPipe,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { extname } from 'path';

import { ActivitiesService } from './activities.service.js';
import { CloudinaryService } from '../cloudinary/cloudinary.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';

@Controller('activities')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ActivitiesController {
  constructor(
    private readonly activitiesService: ActivitiesService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  @Get()
  @Roles('ADMIN', 'USER')
  findAll() {
    return this.activitiesService.findAll();
  }

  @Get(':id')
  @Roles('ADMIN', 'USER')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.activitiesService.findOne(id);
  }

  @Post()
  @Roles('ADMIN')
  create(@Body() body: any) {
    return this.activitiesService.create(body);
  }

  @Put(':id')
  @Roles('ADMIN')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.activitiesService.update(id, body);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.activitiesService.remove(id);
  }

  @Post(':id/image')
  @Roles('ADMIN')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 2 * 1024 * 1024,
      },
      fileFilter: (req, file, callback) => {
        const allowedMimeTypes = [
          'image/jpeg',
          'image/png',
        ];

        if (!allowedMimeTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException(
              'Format gambar harus JPG, JPEG, atau PNG',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  async uploadImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException(
        'Gambar kegiatan wajib diunggah',
      );
    }

    const extension = extname(
      file.originalname,
    ).toLowerCase();

    if (!['.jpg', '.jpeg', '.png'].includes(extension)) {
      throw new BadRequestException(
        'Format gambar harus JPG, JPEG, atau PNG',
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

    const validFile =
      ['.jpg', '.jpeg'].includes(extension)
        ? isJpeg
        : extension === '.png' && isPng;

    if (!validFile) {
      throw new BadRequestException(
        'Isi file tidak sesuai dengan format gambar',
      );
    }

    const uploadedFile = await this.cloudinaryService.uploadFile(
      file,
      'activities',
      'image',
    );

    try {
      return await this.activitiesService.update(id, {
        imageUrl: uploadedFile.secure_url,
      });
    } catch (error) {
      await this.cloudinaryService.deleteFile(
        uploadedFile.public_id,
        'image',
      );

      throw error;
    }
  }
}