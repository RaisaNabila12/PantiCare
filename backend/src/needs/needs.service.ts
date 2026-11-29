import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '@prisma/client';
import type {
  NeedPriority,
  NeedStatus,
} from '@prisma/client';


@Injectable()
export class NeedsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.need.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: number) {
    const need = await this.prisma.need.findUnique({
      where: { id },
    });

    if (!need) {
      throw new NotFoundException('Kebutuhan tidak ditemukan');
    }

    return need;
  }

  async create(data: {
    name: string;
    amount: string;
    priority: NeedPriority;
    status: NeedStatus;
    notes?: string;
  }) {
    return this.prisma.need.create({ data });
  }

  async update(
    id: number,
    data: Prisma.NeedUpdateInput,
  ) {
    await this.findOne(id);

    return this.prisma.need.update({
      where: { id },
      data,
    });
  }

  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.need.delete({
      where: { id },
    });
  }
}