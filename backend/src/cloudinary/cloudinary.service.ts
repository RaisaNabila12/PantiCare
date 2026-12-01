import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import type { UploadApiResponse } from 'cloudinary';

@Injectable()
export class CloudinaryService {
  constructor() {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  async uploadFile(
    file: Express.Multer.File,
    folder: string,
    resourceType: 'image' | 'raw',
  ): Promise<UploadApiResponse> {
    try {
      return await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            folder: `panticare/${folder}`,
            resource_type: resourceType,
            use_filename: false,
            unique_filename: true,
          },
          (error, result) => {
            if (error || !result) {
              reject(error);
              return;
            }

            resolve(result);
          },
        );

        uploadStream.end(file.buffer);
      });
    } catch {
      throw new InternalServerErrorException(
        'Gagal mengunggah file ke Cloudinary',
      );
    }
  }

  async deleteFile(
    publicId: string,
    resourceType: 'image' | 'raw',
  ): Promise<void> {
    try {
      await cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType,
      });
    } catch {
      throw new InternalServerErrorException(
        'Gagal menghapus file dari Cloudinary',
      );
    }
  }
}