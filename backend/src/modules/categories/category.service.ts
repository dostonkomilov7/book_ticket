import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';

@Injectable()
export class CategoryService {
  constructor(private prisma: PrismaService) {}

  async getAll() {
    const categories = await this.prisma.category.findMany();
    return { success: true, categories };
  }

  async createCategory(dto: CreateCategoryDto) {
    const existing = await this.prisma.category.findFirst({ where: { name: dto.name } });
    if (existing) throw new ConflictException('Category has already existed');

    const newCategory = await this.prisma.category.create({ data: dto });
    return { success: true, newCategory };
  }

  async deleteCategory(id: number) {
    const existing = await this.prisma.category.findFirst({ where: { id } });
    if (!existing) throw new NotFoundException('Category is not found');

    const deletedCategory = await this.prisma.category.delete({ where: { id } });
    return { success: true, deletedCategory };
  }
}
