import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CookieOptions, Request, Response } from 'express';
import { AuthService } from './auth.service';
import { CreateUserDto, LoginDto, UpdateUserStatusDto } from './dto/auth.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/user.decorator';
import { AUTH_COOKIE } from '../../common/utils/auth-cookie';
import { UserRole } from '../users/schemas/user.schema';

interface AuthUser {
  guid: string;
  email: string;
  name: string;
  role: UserRole;
  companyGuid: string;
}

@ApiTags('Auth')
@Controller('users')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true, // tidak bisa dibaca JavaScript di browser
      sameSite: 'strict', // tidak dikirim dari situs lain
      secure: this.configService.get<string>('NODE_ENV') === 'production', // wajib HTTPS saat produksi
      path: '/',
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login pengguna' })
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto, {
      ip: req.ip ?? '',
      userAgent: req.headers['user-agent'] ?? '',
    });
    res.cookie(AUTH_COOKIE, result.accessToken, {
      ...this.cookieOptions(),
      maxAge: this.authService.tokenLifetimeMs(result.accessToken),
    });
    return result;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Keluar dan menghapus cookie sesi' })
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE, this.cookieOptions());
    return { message: 'Berhasil keluar' };
  }

  @Get('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mendapatkan profil pengguna aktif' })
  getProfile(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Get('accounts')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Daftar pengguna organisasi (admin)' })
  listUsers(@CurrentUser() user: AuthUser) {
    return this.authService.listUsers(user.companyGuid);
  }

  @Post('accounts')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tambah pengguna (admin)' })
  createUser(@CurrentUser() user: AuthUser, @Body() dto: CreateUserDto) {
    return this.authService.createUser(user.companyGuid, dto);
  }

  @Patch('accounts/:guid/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Aktifkan atau nonaktifkan pengguna (admin)' })
  setStatus(@CurrentUser() user: AuthUser, @Param('guid') guid: string, @Body() dto: UpdateUserStatusDto) {
    return this.authService.setUserStatus(user.companyGuid, user.guid, guid, dto.isActivate);
  }

  @Get('login-history')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: '50 riwayat login terakhir (admin)' })
  loginHistory(@CurrentUser() user: AuthUser) {
    return this.authService.listLoginHistory(user.companyGuid);
  }
}
