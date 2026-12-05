import {
  Injectable,
  OnModuleInit,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { User, UserDocument, UserRole } from '../users/schemas/user.schema';
import { CreateUserDto, LoginDto } from './dto/auth.dto';
import { LoginLog, LoginLogDocument } from './schemas/login-log.schema';

export interface ClientInfo {
  ip: string;
  userAgent: string;
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @InjectModel(LoginLog.name) private readonly loginLogModel: Model<LoginLogDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    const defaultEmail = 'admin@trackinggajah.com';
    const existing = await this.userModel.findOne({ email: defaultEmail }).exec();
    if (!existing) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('password123', salt);
      await this.userModel.create({
        guid: 'USER-ADMIN-DEFAULT',
        email: defaultEmail,
        password: hashedPassword,
        name: 'Admin Konservasi Gajah',
        companyGuid: 'COMPANY-GAJAH-01',
        role: UserRole.ADMIN,
        isActivate: true,
      });
      this.logger.log(`✅ Akun default [${defaultEmail}] siap digunakan.`);
    }

    // Seed akun berbasis ID Alat (28044909404 / 123456)
    const deviceAccount = '28044909404';
    const existingDeviceAcc = await this.userModel.findOne({ email: deviceAccount }).exec();
    if (!existingDeviceAcc) {
      const salt = await bcrypt.genSalt(10);
      const hashedDevicePass = await bcrypt.hash('123456', salt);
      await this.userModel.create({
        guid: 'USER-DEVICE-28044909404',
        email: deviceAccount,
        password: hashedDevicePass,
        name: 'Operator Collar GT02A (28044909404)',
        companyGuid: 'COMPANY-GAJAH-01',
        role: UserRole.ADMIN,
        isActivate: true,
      });
      this.logger.log(`✅ Akun perangkat [${deviceAccount}] siap digunakan.`);
    }
  }

  /** Hanya admin: akun baru selalu masuk ke organisasi admin tersebut. */
  async createUser(companyGuid: string, dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    if (await this.userModel.exists({ email })) {
      throw new ConflictException('Email sudah terdaftar');
    }

    const user = await this.userModel.create({
      guid: uuidv4(),
      email,
      password: await bcrypt.hash(dto.password, 10),
      name: dto.name.trim(),
      companyGuid,
      role: dto.role ?? UserRole.USER,
      isActivate: true,
    });

    return { guid: user.guid, name: user.name, email: user.email, role: user.role, isActivate: true };
  }

  async listUsers(companyGuid: string) {
    return this.userModel
      .find({ companyGuid }, { _id: 0, guid: 1, name: 1, email: 1, role: 1, isActivate: 1 })
      .sort({ name: 1 })
      .lean()
      .exec();
  }

  async setUserStatus(companyGuid: string, actorGuid: string, guid: string, isActivate: boolean) {
    if (guid === actorGuid) {
      throw new BadRequestException('Anda tidak bisa menonaktifkan akun sendiri');
    }
    const result = await this.userModel.updateOne({ guid, companyGuid }, { isActivate }).exec();
    if (result.matchedCount === 0) {
      throw new NotFoundException('Pengguna tidak ditemukan');
    }
    return { guid, isActivate };
  }

  async listLoginHistory(companyGuid: string) {
    return this.loginLogModel
      .find({ companyGuid }, { _id: 0, identifier: 1, success: 1, ip: 1, createdAt: 1 })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      .exec();
  }

  /** Masa berlaku token (milidetik tersisa), dipakai untuk umur cookie. */
  tokenLifetimeMs(token: string): number {
    const decoded = this.jwtService.decode<{ exp: number }>(token);
    return decoded.exp * 1000 - Date.now();
  }

  async login(dto: LoginDto, client: ClientInfo) {
    const identifier = dto.email.trim();
    const lookupEmail =
      identifier === '355228044909404' ? '28044909404' : identifier;

    const user = await this.userModel.findOne({ email: lookupEmail }).exec();
    const isMatch = user ? await bcrypt.compare(dto.password, user.password) : false;
    const success = Boolean(user && isMatch && user.isActivate);

    await this.loginLogModel.create({
      identifier,
      userGuid: user?.guid ?? '',
      companyGuid: user?.companyGuid ?? '',
      success,
      ...client,
    });

    if (!user || !isMatch) {
      throw new UnauthorizedException('Email/ID atau kata sandi tidak cocok');
    }
    if (!user.isActivate) {
      throw new UnauthorizedException('Akun ini sudah dinonaktifkan');
    }

    const payload = {
      sub: user.guid,
      email: user.email,
      role: user.role,
      companyGuid: user.companyGuid,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: {
        guid: user.guid,
        name: user.name,
        email: user.email,
        role: user.role,
        companyGuid: user.companyGuid,
      },
    };
  }
}
