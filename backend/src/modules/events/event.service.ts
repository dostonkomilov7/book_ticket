import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';

@Injectable()
export class EventService {
  constructor(private prisma: PrismaService) {}

  async getAll() {
    const events = await this.prisma.event.findMany({ include: { category: true } });
    return { success: true, events };
  }

  async getSingle(id: number) {
    const event = await this.prisma.event.findMany({ include: { category: true }, where: {id: id} });
    if(!event) throw new NotFoundException('Event is not found')
    return { success: true, event };
  }

  async createEvent(dto: CreateEventDto) {
    const newEvent = await this.prisma.event.create({ data: dto });
    return { success: true, newEvent };
  }

  async updateEvent(id: number, dto: UpdateEventDto) {
    const existing = await this.prisma.event.findUnique({ where: { id: id } });
    if (!existing) throw new NotFoundException('Event is not found');

    const updatedEvent = await this.prisma.event.update({ where: { id: id }, data: dto });
    return { success: true, updatedEvent };
  }

  async deleteEvent(id: number) {
    const existing = await this.prisma.event.findUnique({ where: { id: id } });
    if (!existing) throw new NotFoundException('Event is not found');

    const deleteddEvent = await this.prisma.event.delete({ where: { id: id } });
    return { success: true, deleteddEvent };
  }
}
