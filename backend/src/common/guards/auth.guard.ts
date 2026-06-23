import {
  CanActivate,
  ConflictException,
  ExecutionContext,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JsonWebTokenError, JwtService, TokenExpiredError } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { PROTECTED_KEY } from '../decorators/protected.decorator';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isProtected = this.reflector.get<boolean>(PROTECTED_KEY, context.getHandler());
    if (!isProtected) return true;

    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request & { user: any }>();
    const response = ctx.getResponse<Response>();

    const accessToken = request.cookies?.['accessToken'];
    const refreshToken = request.cookies?.['refreshToken'];

    console.log(refreshToken, "AAA")

    if (!accessToken || !refreshToken) {
      throw new UnauthorizedException('Token is not given');
    }

    const decoded = await this.verifyAndRefreshToken(accessToken, refreshToken, response);
    request.user = decoded;
    return true;
  }

  private async verifyAndRefreshToken(accessToken: string, refreshToken: string, response: Response) {
    try {
      return await this.verifyToken(accessToken);
    } catch (error) {
      if (error instanceof TokenExpiredError && refreshToken) {
        return await this.refreshAccessToken(refreshToken, response);
      }
      if (error instanceof JsonWebTokenError) {
        throw new ConflictException('Access token is invalid');
      }
      throw error;
    }
  }

  private async verifyToken(token: string) {
    try {
      return await this.jwtService.verify(token, {
        secret: this.configService.getOrThrow<string>('ACCESS_TOKEN_KEY'),
      });
    } catch (error) {
      if (error instanceof TokenExpiredError) throw error;
      if (error instanceof JsonWebTokenError) {
        throw new ConflictException('Access token is invalid');
      }
      throw new InternalServerErrorException();
    }
  }

  private async refreshAccessToken(token: string, response: Response) {
    try {
      const payload = await this.jwtService.verify(token, {
        secret: this.configService.getOrThrow<string>('REFRESH_TOKEN_KEY'),
      });
      const newAccessToken = await this.generateAccessToken(payload);
      response.cookie('accessToken', newAccessToken, {
        expires: new Date(Date.now() + this.configService.getOrThrow<number>('ACCESS_TOKEN_EXPIRE') * 1000),
      });
      return payload;
    } catch (error) {
      if (error instanceof TokenExpiredError) {
        throw new ConflictException('Refresh Token is expired');
      }
      if (error instanceof JsonWebTokenError) {
        throw new ConflictException('Refresh token is invalid');
      }
      throw new InternalServerErrorException();
    }
  }

  private async generateAccessToken(payload: Record<string, any>) {
    const { iat, exp, ...cleanPayload } = payload;
    return this.jwtService.signAsync(cleanPayload, {
      secret: this.configService.getOrThrow<string>('ACCESS_TOKEN_KEY'),
      expiresIn: this.configService.getOrThrow<number>('ACCESS_TOKEN_EXPIRE'),
    });
  }
}
