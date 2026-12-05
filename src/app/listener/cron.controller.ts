import {
  Controller,
  Get,
  Headers,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { timingSafeEqual } from 'crypto';
import { DyegooSyncService } from './dyegoo-sync.service';
import { HistoryBackupService } from './history-backup.service';

/** Dipanggil Vercel Cron, yang mengirim header Authorization: Bearer CRON_SECRET. */
@ApiExcludeController()
@Controller('cron')
export class CronController {
  constructor(
    private readonly configService: ConfigService,
    private readonly dyegooSyncService: DyegooSyncService,
    private readonly historyBackupService: HistoryBackupService,
  ) {}

  @Get('daily')
  async daily(@Headers('authorization') authorization = ''): Promise<{ added: number }> {
    const secret = this.configService.get<string>('CRON_SECRET');
    const expected = Buffer.from(`Bearer ${secret}`);
    const given = Buffer.from(authorization);
    if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new UnauthorizedException();
    }

    const added = await this.dyegooSyncService.syncHistoricalTrajectory('append');
    if (!(await this.historyBackupService.dailyBackup())) {
      throw new InternalServerErrorException('Pencadangan harian gagal');
    }
    return { added };
  }
}
