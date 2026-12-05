import { NestFactory } from '@nestjs/core';
import { IncomingMessage, ServerResponse } from 'http';
import { AppModule } from './app.module';
import { setupApp } from './app.setup';

// Waktu dari Dyegoo dibaca memakai zona server; samakan dengan komputer lokal (WIB)
process.env.TZ = 'Asia/Jakarta';

type RequestHandler = (req: IncomingMessage, res: ServerResponse) => void;

let cached: Promise<RequestHandler> | null = null;

async function createHandler(): Promise<RequestHandler> {
  const app = await NestFactory.create(AppModule);
  setupApp(app);
  await app.init();
  return app.getHttpAdapter().getInstance() as RequestHandler;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  cached ??= createHandler().catch((err) => {
    cached = null; // coba lagi pada permintaan berikutnya
    throw err;
  });
  (await cached)(req, res);
}
