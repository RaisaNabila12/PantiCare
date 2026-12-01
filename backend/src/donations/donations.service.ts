import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CloudinaryService } from '../cloudinary/cloudinary.service.js';
import { unlink } from 'fs/promises';
import { join } from 'path';

@Injectable()
export class DonationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async findAll(userId: number, role: string) {
    return this.prisma.donation.findMany({
      where: role === 'ADMIN' ? {} : { userId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: number, userId: number, role: string) {
    const donation = await this.prisma.donation.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!donation) {
      throw new NotFoundException('Donasi tidak ditemukan');
    }

    if (role !== 'ADMIN' && donation.userId !== userId) {
      throw new ForbiddenException('Akses ditolak');
    }

    return donation;
  }

  async create(
    userId: number,
    amount: number,
    paymentMethod: string,
  ) {
    return this.prisma.donation.create({
      data: {
        userId,
        amount,
        paymentMethod,
      },
    });
  }

  async assertCanUploadProof(id: number, userId: number) {
    const donation = await this.prisma.donation.findUnique({
      where: { id },
    });

    if (!donation) {
      throw new NotFoundException('Donasi tidak ditemukan');
    }

    if (donation.userId !== userId) {
      throw new ForbiddenException('Akses ditolak');
    }

    if (donation.status !== 'PENDING') {
      throw new BadRequestException(
        'Bukti hanya dapat diunggah untuk donasi berstatus PENDING',
      );
    }

    return donation;
  }

  async uploadProof(
    id: number,
    userId: number,
    proofUrl: string,
  ) {
    await this.assertCanUploadProof(id, userId);

    return this.prisma.donation.update({
      where: { id },
      data: { proofUrl },
    });
  }

  async getProofPath(
    id: number,
    userId: number,
    role: string,
  ) {
    const donation = await this.findOne(id, userId, role);

    if (!donation.proofUrl) {
      throw new NotFoundException(
        'Bukti donasi belum tersedia',
      );
    }

    return donation.proofUrl;
  }

  async updateStatus(id: number, status: string) {
    const donation = await this.prisma.donation.findUnique({
      where: { id },
    });

    if (!donation) {
      throw new NotFoundException('Donasi tidak ditemukan');
    }

    return this.prisma.donation.update({
      where: { id },
      data: { status },
    });
  }

  private async deleteCloudinaryFile(fileUrl: string) {
    const match = fileUrl.match(
      /\/(image|raw)\/upload\/(?:v\d+\/)?(.+)$/,
    );

    if (!match) return;

    const resourceType = match[1] as 'image' | 'raw';
    let publicId = decodeURIComponent(match[2]);

    if (resourceType === 'image') {
      publicId = publicId.replace(/\.[^/.]+$/, '');
    }

    await this.cloudinaryService.deleteFile(
      publicId,
      resourceType,
    );
  }

  async remove(id: number) {
    const donation = await this.prisma.donation.findUnique({
      where: { id },
    });

    if (!donation) {
      throw new NotFoundException('Donasi tidak ditemukan');
    }

    const deleted = await this.prisma.donation.delete({
      where: { id },
    });

    if (donation.proofUrl) {
      try {
        if (/^https?:\/\//i.test(donation.proofUrl)) {
          await this.deleteCloudinaryFile(donation.proofUrl);
        } else {
          const fileName = donation.proofUrl.split('/').pop();

          if (fileName) {
            await unlink(
              join(
                process.cwd(),
                'uploads',
                'donations',
                fileName,
              ),
            );
          }
        }
      } catch (error) {
        console.error(
          'Gagal menghapus file bukti donasi:',
          error,
        );
      }
    }

    return {
      message: 'Donasi berhasil dihapus',
      data: deleted,
    };
  }
}