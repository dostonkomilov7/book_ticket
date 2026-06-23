import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@Injectable()
export class BookingService {
  constructor(private prisma: PrismaService) {}

  async getAll() {
    const bookings = await this.prisma.booking.findMany();
    return { success: true, bookings };
  }

  async getProperBookings(id: number) {
    const bookings = await this.prisma.booking.findMany({include: {event: true}, where: {user_id: id}});
    return { success: true, bookings };
  }

  async createBooking(dto: CreateBookingDto) {
    const newBooking = await this.prisma.booking.create({ data: dto });
    return { success: true, newBooking };
  }

  async deleteBooking(id: number) {
    const existing = await this.prisma.booking.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Booking is not found');

    const deletedBooking = await this.prisma.booking.delete({ where: { id } });
    return { success: true, deletedBooking };
  }
}
