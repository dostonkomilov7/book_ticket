import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));

  app.enableCors({
    origin: process.env.FRONT_URL,
    credentials: true,
  });

  app.use(cookieParser(process.env.COOKIE_KEY));

  await app.listen(process.env.PORT ?? 3000, () => {
    console.log('Listening on', process.env.PORT);
  });
}
bootstrap();
