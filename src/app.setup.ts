import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as basicAuth from 'express-basic-auth';
import { isServerless } from './common/utils/runtime';

/** Konfigurasi yang sama untuk server biasa (main.ts) dan Vercel (serverless.ts). */
export function setupApp(app: INestApplication): string {
  const configService = app.get(ConfigService);
  const prefix = configService.get<string>('APP_PREFIX') || 'v1';

  // Enable CORS
  app.enableCors();

  // Global Prefix
  app.setGlobalPrefix(prefix);

  // Global Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Swagger tidak dipasang di serverless
  if (isServerless()) return prefix;

  // Swagger Documentation with Basic Auth
  const swaggerUser = configService.get<string>('SWAGGER_USER') || 'admin';
  const swaggerPass = configService.get<string>('SWAGGER_PASSWORD') || 'admin123';

  app.use(
    [`/${prefix}/docs`, `/${prefix}/docs-json`],
    basicAuth({
      challenge: true,
      users: { [swaggerUser]: swaggerPass },
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Kawal Tanggap Gajah API (GT02A)')
    .setDescription(
      'REST API backend untuk pelacakan gajah menggunakan perangkat GPS Tracker GT02A berdasarkan standar LSKK',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(`${prefix}/docs`, app, document);

  return prefix;
}
