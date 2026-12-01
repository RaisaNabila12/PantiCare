
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

import { CloudinaryModule } from './cloudinary/cloudinary.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { ChildrenModule } from './children/children.module.js';
import { DonationsModule } from './donations/donations.module.js';
import { DonationTargetModule } from './donation-target/donation-target.module.js';
import { DonationReportsModule } from './donation-reports/donation-reports.module.js';
import { NeedsModule } from './needs/needs.module.js';
import { ActivitiesModule } from './activities/activities.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    CloudinaryModule,
    PrismaModule,
    AuthModule,
    UsersModule,
    ChildrenModule,
    DonationsModule,
    DonationTargetModule,
    DonationReportsModule,
    NeedsModule,
    ActivitiesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
