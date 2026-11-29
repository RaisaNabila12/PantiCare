import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '@prisma/client';

@Injectable()
export class ActivitiesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.activity.findMany({
      orderBy: { date: 'desc' },
    });
  }

  async findOne(id: number) {
    const activity = await this.prisma.activity.findUnique({
      where: { id },
    });

    if (!activity) {
      throw new NotFoundException('Kegiatan tidak ditemukan');
    }

    return activity;
  }

  async create(data: {
    name: string;
    date: Date;
    location: string;
    imageUrl?: string;
    description?: string;
  }) {
    return this.prisma.activity.create({
      data,
    });
  }

  async update(
    id: number,
    data: Prisma.ActivityUpdateInput,
  ) {
    await this.findOne(id);

    return this.prisma.activity.update({
      where: { id },
      data,
    });
  }

  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.activity.delete({
      where: { id },
    });
  }
}