import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type LoginLogDocument = LoginLog & Document;

@Schema({ timestamps: true, collection: 'loginlogs' })
export class LoginLog {
  @Prop({ required: true })
  identifier: string;

  // Kosong bila ID/email yang dicoba tidak terdaftar
  @Prop({ default: '' })
  userGuid: string;

  @Prop({ default: '', index: true })
  companyGuid: string;

  @Prop({ required: true })
  success: boolean;

  @Prop({ default: '' })
  ip: string;

  @Prop({ default: '' })
  userAgent: string;
}

export const LoginLogSchema = SchemaFactory.createForClass(LoginLog);
LoginLogSchema.index({ companyGuid: 1, createdAt: -1 });
