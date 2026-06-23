import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole, UserStatus } from '../../config/constants';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import type { Response } from 'express';
import bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) { }

  async register(dto: RegisterDto, res: Response) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('User has already existed');

    const hashedPassword = await this.hashPassword(dto.password);
    const newUser = await this.prisma.user.create({
      data: {
        ...dto,
        password: hashedPassword,
        status: UserStatus.ACTIVE,
        role: UserRole.USER,
        age: dto.age || 0
      },
    });

    const accessToken = await this.generateAccessToken({ id: newUser.id, role: newUser.role });
    const refreshToken = await this.generateRefreshToken({ id: newUser.id, role: newUser.role });

    res.cookie('accessToken', accessToken, { httpOnly: true, secure: false, maxAge: 5 * 60 * 1000 });
    res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: false, maxAge: 3 * 24 * 60 * 60 * 1000 });

    return res.send({
      success: true,
      userId: newUser.id,
      accessToken,
      refreshToken,
    });
  }

  async login(dto: LoginDto, res: Response) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!existing) throw new NotFoundException('User is not found');

    const isSame = await this.comparePassword(dto.password, existing.password as string);
    if (!isSame) throw new UnauthorizedException('Password is invalid');

    const accessToken = await this.generateAccessToken({ id: existing.id, role: existing.role });
    const refreshToken = await this.generateRefreshToken({ id: existing.id, role: existing.role });

    res.cookie('accessToken', accessToken, { httpOnly: true, secure: false, maxAge: 60 * 60 * 1000 });
    res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: false, maxAge: 3 * 24 * 60 * 60 * 1000 });

    return res.send({
      success: true,
      userId: existing.id,
      accessToken,
      refreshToken,
    });
  }

  private async generateAccessToken(payload: object) {
    return this.jwtService.signAsync(payload, {
      secret: this.configService.get('ACCESS_TOKEN_KEY'),
      expiresIn: this.configService.get('ACCESS_TOKEN_EXPIRE'),
    });
  }

  private async generateRefreshToken(payload: object) {
    return this.jwtService.signAsync(payload, {
      secret: this.configService.get('REFRESH_TOKEN_KEY'),
      expiresIn: this.configService.get('REFRESH_TOKEN_EXPIRE'),
    });
  }

  private async hashPassword(password: string) {
    return bcrypt.hash(password, 10);
  }

  private async comparePassword(originalPassword: string, hashedPassword: string) {
    return bcrypt.compare(originalPassword, hashedPassword);
  }
}
