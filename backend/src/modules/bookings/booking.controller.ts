import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { BookingService } from './booking.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { Protected } from '../../common/decorators/protected.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../config/constants';

@Controller('bookings')
export class BookingController {
  constructor(private service: BookingService) {}

  @Protected(true)
  @Roles([UserRole.ADMIN])
  @Get()
  async getAll() {
    return this.service.getAll();
  }

  @Protected(true) 
  @Roles([UserRole.USER])
  @Get(':id')
  async getProperBookings(@Param('id') id: number) {
    return this.service.getProperBookings(id);
  }

  @Post()
  async createBooking(@Body() dto: CreateBookingDto) {
    return this.service.createBooking(dto);
  }

  @Delete(':id')
  async deleteBooking(@Param('id') id: number) {
    return this.service.deleteBooking(id);
  }
}
