import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { EventService } from './event.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';

@Controller('events')
export class EventController {
  constructor(private service: EventService) {}

  @Get()
  async getAll() {
    return this.service.getAll();
  }

  @Get(':id')
  async getSingle(@Param('id') id: number) {
    return this.service.getSingle(id);
  }

  @Post()
  async createEvent(@Body() dto: CreateEventDto) {
    return this.service.createEvent(dto);
  }

  @Patch(':id')
  async updateEvent(@Param('id') id: number, @Body() dto: UpdateEventDto) {
    return this.service.updateEvent(id, dto);
  }

  @Delete(':id')
  async deleteEvent(@Param('id') id: number) {
    return this.service.deleteEvent(id);
  }
}
