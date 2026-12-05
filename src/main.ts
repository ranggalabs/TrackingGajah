import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { setupApp } from './app.setup';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const prefix = setupApp(app);
  const port = app.get(ConfigService).get<number>('PORT') || 3000;

  await app.listen(port);
  logger.log(`🐘 Backend Kawal Tanggap Gajah berjalan pada: http://localhost:${port}/${prefix}`);
  logger.log(`📖 Swagger API Docs: http://localhost:${port}/${prefix}/docs`);
}
bootstrap();
