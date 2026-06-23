import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { EventService } from './event.service';
import { EventController } from './event.controller';

@Module({
  imports: [PrismaModule],
  providers: [EventService],
  controllers: [EventController],
})
export class EventModule {}
