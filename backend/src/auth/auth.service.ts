import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  LoginDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  ChangePasswordDto,
  UpdateAdminProfileDto,
} from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const admin = await this.prisma.admin.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      include: { branch: true },
    });

    if (!admin || !admin.isActive) {
      throw new UnauthorizedException('Invalid admin credentials');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, admin.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid admin credentials');
    }

    const tokens = await this.generateTokens(admin.id, admin.email, !!dto.rememberDevice);

    return {
      ...tokens,
      user: {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        branchId: admin.branchId,
        branchName: admin.branch?.name,
      },
    };
  }

  private async generateTokens(adminId: string, email: string, rememberDevice = false) {
    const payload = { sub: adminId, email };
    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production',
      expiresIn: rememberDevice ? '30d' : process.env.JWT_EXPIRES_IN || '15m',
    });

    const rawRefreshToken = crypto.randomBytes(48).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    const ttlDays = rememberDevice ? 365 : 7;
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: { tokenHash, expiresAt, adminId },
    });

    return { accessToken, refreshToken: rawRefreshToken };
  }

  async refresh(rawRefreshToken: string) {
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { admin: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date() || !stored.admin) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const isLongLived = stored.expiresAt.getTime() - Date.now() > 30 * 24 * 60 * 60 * 1000;

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.generateTokens(stored.admin.id, stored.admin.email, isLongLived);
  }

  async logout(rawRefreshToken: string) {
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { message: 'Logged out successfully' };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.toLowerCase();
    const token = crypto.randomBytes(24).toString('hex');
    const expiry = new Date(Date.now() + 60 * 60 * 1000);

    const admin = await this.prisma.admin.findUnique({ where: { email } });
    if (admin) {
      await this.prisma.admin.update({
        where: { id: admin.id },
        data: { resetToken: token, resetTokenExpiry: expiry },
      });
      return {
        message: 'If the admin account exists, a password reset token has been generated.',
        resetTokenPreview: process.env.NODE_ENV !== 'production' ? token : undefined,
      };
    }

    return { message: 'If the admin account exists, a password reset token has been generated.' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const now = new Date();
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);

    const admin = await this.prisma.admin.findFirst({
      where: { resetToken: dto.token, resetTokenExpiry: { gt: now } },
    });
    if (!admin) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    await this.prisma.admin.update({
      where: { id: admin.id },
      data: { passwordHash, resetToken: null, resetTokenExpiry: null },
    });
    return { message: 'Password reset successful' };
  }

  async changePassword(adminId: string, dto: ChangePasswordDto) {
    const admin = await this.prisma.admin.findUnique({ where: { id: adminId } });
    if (!admin) throw new UnauthorizedException('Admin not found');

    const valid = await bcrypt.compare(dto.currentPassword, admin.passwordHash);
    if (!valid) throw new BadRequestException('Current password is incorrect');

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.admin.update({ where: { id: adminId }, data: { passwordHash } });
    return { message: 'Password changed successfully' };
  }

  async getMe(adminId: string) {
    return this.prisma.admin.findUnique({
      where: { id: adminId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        branchId: true,
        branch: true,
        updatedAt: true,
      },
    });
  }

  async updateMe(adminId: string, dto: UpdateAdminProfileDto) {
    return this.prisma.admin.update({
      where: { id: adminId },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.branchId !== undefined ? { branchId: dto.branchId || null } : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        branchId: true,
        branch: true,
        updatedAt: true,
      },
    });
  }
}
