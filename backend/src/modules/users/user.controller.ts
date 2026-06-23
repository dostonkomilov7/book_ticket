import { Controller, Delete, Get, Param } from "@nestjs/common";
import { UserService } from "./user.service";

@Controller('users')
export class UserController {
  constructor(private service: UserService) {}

  @Get()
  async getAll() {
    return this.service.getAll();
  }

  @Get(':id')
  async getSingle(@Param('id') id: number) {
    return this.service.getSingle(id);
  }

  @Delete(':id')
  async deleteUser(@Param('id') id: number) {
    return this.service.deleteUser(id);
  }
}