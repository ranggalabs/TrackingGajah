import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

export type HistoryBackupDocument = HistoryBackup & Document;

@Schema({ timestamps: true, collection: 'historybackups' })
export class HistoryBackup {
  // Satu batchId = satu kali pencadangan
  @Prop({ required: true, index: true })
  batchId: string;

  @Prop({ required: true, index: true })
  deviceGuid: string;

  @Prop({ required: true })
  reason: string;

  // Salinan utuh dokumen dari koleksi histories
  @Prop({ required: true, type: MongooseSchema.Types.Mixed })
  data: Record<string, unknown>;
}

export const HistoryBackupSchema = SchemaFactory.createForClass(HistoryBackup);
