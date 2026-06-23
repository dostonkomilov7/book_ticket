import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsNotEmpty()
  @IsString()
  @MinLength(3)
  full_name: string;

  @IsOptional()
  @IsInt()
  age?: number;

  @IsNotEmpty()
  @IsString()
  @MinLength(15)
  email: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(13)
  @MaxLength(13)
  phone: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(8)
  password: string;
}
