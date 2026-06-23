import { IsInt, IsOptional, IsString } from 'class-validator';

export class UpdateEventDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  location?: string;

  @IsString()
  @IsOptional()
  event_date?: string;

  @IsInt()
  @IsOptional()
  ticket_price?: number;

  @IsInt()
  @IsOptional()
  available_tickets?: number;

  @IsInt()
  @IsOptional()
  category_id?: number;

  @IsString()
  @IsOptional()
  poster?: string;
}
