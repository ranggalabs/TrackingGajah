import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { isServerless } from '../../common/utils/runtime';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { History, HistoryDocument } from '../histories/schemas/history.schema';
import { HistoryBackup, HistoryBackupDocument } from '../histories/schemas/history-backup.schema';

export interface BackupResult {
  batchId: string;
  total: number;
}

@Injectable()
export class HistoryBackupService implements OnApplicationBootstrap {
  private readonly logger = new Logger(HistoryBackupService.name);
  private static readonly CHUNK = 1000;

  constructor(
    @InjectModel(History.name) private readonly historyModel: Model<HistoryDocument>,
    @InjectModel(HistoryBackup.name) private readonly backupModel: Model<HistoryBackupDocument>,
  ) {}

  private static readonly DAILY = 'harian';
  private static readonly RETENTION_DAYS = 60;

  /** Setiap hari pukul 23.00 WIB, sebelum hari berganti. */
  @Cron('0 23 * * *', { timeZone: 'Asia/Jakarta' })
  async dailyBackup(): Promise<boolean> {
    try {
      const devices: string[] = await this.historyModel.distinct('deviceGuid').exec();
      for (const deviceGuid of devices) {
        await this.backupDevice(deviceGuid, HistoryBackupService.DAILY);
        // Dijalankan hanya setelah cadangan baru berhasil, jadi perangkat ini selalu punya salinan
        await this.removeExpired(deviceGuid);
      }
      return true;
    } catch (err) {
      this.logger.error(`Pencadangan harian gagal: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }

  /** Menghapus cadangan perangkat yang berumur lebih dari 60 hari. */
  private async removeExpired(deviceGuid: string): Promise<void> {
    const cutoff = new Date(Date.now() - HistoryBackupService.RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const { deletedCount } = await this.backupModel.deleteMany({ deviceGuid, createdAt: { $lt: cutoff } }).exec();
    if (deletedCount) {
      this.logger.log(`🧹 ${deletedCount} baris cadangan lama dihapus (${deviceGuid})`);
    }
  }

  /** Susulan: bila backend mati pada pukul 23.00 terakhir, cadangkan saat menyala lagi. */
  onApplicationBootstrap(): void {
    if (isServerless()) return; // di Vercel dijalankan lewat cron
    void this.catchUp();
  }

  private async catchUp(): Promise<void> {
    // Pukul 23.00 WIB sama dengan 16.00 UTC
    const lastSchedule = new Date();
    lastSchedule.setUTCHours(16, 0, 0, 0);
    if (lastSchedule.getTime() > Date.now()) {
      lastSchedule.setUTCDate(lastSchedule.getUTCDate() - 1);
    }
    try {
      const done = await this.backupModel
        .exists({ reason: HistoryBackupService.DAILY, createdAt: { $gte: lastSchedule } })
        .exec();
      if (!done) {
        await this.dailyBackup();
      }
    } catch (err) {
      this.logger.error(`Pemeriksaan cadangan gagal: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  /** Menyalin seluruh riwayat satu perangkat. Melempar error bila salinan tidak lengkap. */
  async backupDevice(deviceGuid: string, reason: string): Promise<BackupResult> {
    const batchId = `${deviceGuid}_${new Date().toISOString()}`;
    const rows = await this.historyModel.find({ deviceGuid }).lean().exec();

    for (let i = 0; i < rows.length; i += HistoryBackupService.CHUNK) {
      await this.backupModel.insertMany(
        rows.slice(i, i + HistoryBackupService.CHUNK).map((data) => ({ batchId, deviceGuid, reason, data })),
      );
    }

    const saved = await this.backupModel.countDocuments({ batchId }).exec();
    if (saved !== rows.length) {
      throw new Error(`Cadangan tidak lengkap (${saved}/${rows.length})`);
    }

    this.logger.log(`💾 Cadangan riwayat tersimpan: ${saved} titik (${batchId})`);
    return { batchId, total: saved };
  }
}
