import { Module } from '@nestjs/common';
import { NeedsController } from './needs.controller.js';
import { NeedsService } from './needs.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [NeedsController],
  providers: [NeedsService],
})
export class NeedsModule {}