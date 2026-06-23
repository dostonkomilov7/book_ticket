import { IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsString()
  @IsNotEmpty()
  location: string;

  @IsString()
  @IsNotEmpty()
  event_date: string;

  @IsInt()
  @IsNotEmpty()
  ticket_price: number;

  @IsInt()
  @IsNotEmpty()
  available_tickets: number;

  @IsString()
  @IsOptional()
  poster?: string;

  @IsInt()
  @IsNotEmpty()
  category_id: number;
}
