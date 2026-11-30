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
    date: Date | string;
    location: string;
    imageUrl?: string;
    description?: string;
  }) {
    return this.prisma.activity.create({
      data: {
        ...data,
        date: new Date(data.date),
      },
    });
  }

  async update(
    id: number,
    data: Prisma.ActivityUpdateInput,
  ) {
    await this.findOne(id);

    const updateData = { ...data };

    if (typeof updateData.date === 'string') {
      updateData.date = new Date(updateData.date);
    }

    return this.prisma.activity.update({
      where: { id },
      data: updateData,
    });
  }

  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.activity.delete({
      where: { id },
    });
  }
}