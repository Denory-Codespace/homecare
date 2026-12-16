import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(helmet());

  const origins = (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3000').split(',');
  app.enableCors({
    origin: origins,
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('HomeCare Digital Health API (Prototype)')
      .setDescription('HomeCare Nairobi On-Demand Home Healthcare API - Zero-Budget MVP')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();
    const doc = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, doc);
  }

  const port = Number(process.env.API_PORT || 4000);
  await app.listen(port);
  console.log(`HomeCare API running on http://localhost:${port}/api/v1 (Swagger: /api/docs)`);
}

bootstrap();
