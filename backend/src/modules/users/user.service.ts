import { PrismaService } from "@/prisma/prisma.service";
import { Injectable, NotFoundException } from "@nestjs/common";

@Injectable()
export class UserService {
    constructor(private prisma: PrismaService) { }

    async getAll() {
        const users = await this.prisma.user.findMany();
        return { success: true, users };
    }

    async getSingle(id: number) {
        const user = await this.prisma.user.findUnique({ where: { id: id } });
        if (!user) throw new NotFoundException('User is not found')
        return { success: true, user };
    }

    async deleteUser(id: number) {
        const user = await this.prisma.user.findUnique({ where: { id: id } });
        if (!user) throw new NotFoundException('User is not found')

        await this.prisma.user.delete({where: {id}})
        return { success: true, user };
    }
}