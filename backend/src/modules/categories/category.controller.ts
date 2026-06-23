import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { CategoryService } from './category.service';
import { CreateCategoryDto } from './dto/create-category.dto';

@Controller('categories')
export class CategoryController {
  constructor(private service: CategoryService) {}

  @Get()
  async getAll() {
    return this.service.getAll();
  }

  @Post()
  async createCategory(@Body() dto: CreateCategoryDto) {
    return this.service.createCategory(dto);
  }

  @Delete(':id')
  async deleteCategory(@Param('id') id: number) {
    return this.service.deleteCategory(id);
  }
}
