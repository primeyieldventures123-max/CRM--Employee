import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, ForgotPasswordDto, ResetPasswordDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const identifier = dto.identifier.trim();
    let userType: 'ADMIN' | 'EMPLOYEE' | null = null;
    let userRecord: any = null;

    if (dto.role !== 'EMPLOYEE') {
      const admin = await this.prisma.admin.findUnique({
        where: { email: identifier.toLowerCase() },
        include: { branch: true },
      });
      if (admin) {
        userType = 'ADMIN';
        userRecord = admin;
      }
    }

    if (!userRecord && dto.role !== 'ADMIN') {
      const employee = await this.prisma.employee.findFirst({
        where: {
          OR: [
            { email: identifier.toLowerCase() },
            { employeeCode: identifier.toUpperCase() },
          ],
        },
        include: { department: true, branch: true, shift: true },
      });
      if (employee) {
        userType = 'EMPLOYEE';
        userRecord = employee;
      }
    }

    if (!userRecord || !userType) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (userType === 'ADMIN' && !userRecord.isActive) {
      throw new UnauthorizedException('Admin account is deactivated');
    }

    if (
      userType === 'EMPLOYEE' &&
      (userRecord.status === 'INACTIVE' || userRecord.status === 'TERMINATED')
    ) {
      throw new UnauthorizedException('Employee account is deactivated');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, userRecord.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.generateTokens(userRecord.id, userRecord.email, userType);

    return {
      ...tokens,
      user: {
        id: userRecord.id,
        email: userRecord.email,
        fullName: userRecord.fullName,
        role: userType,
        branchId: userRecord.branchId,
        branchName: userRecord.branch?.name,
        employeeCode: userRecord.employeeCode,
        designation: userRecord.designation,
        department: userRecord.department?.name,
      },
    };
  }

  private async generateTokens(userId: string, email: string, role: 'ADMIN' | 'EMPLOYEE') {
    const payload = { sub: userId, email, role };
    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production',
      expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    });

    const rawRefreshToken = crypto.randomBytes(48).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: {
        tokenHash,
        expiresAt,
        adminId: role === 'ADMIN' ? userId : null,
        employeeId: role === 'EMPLOYEE' ? userId : null,
      },
    });

    return { accessToken, refreshToken: rawRefreshToken };
  }

  async refresh(rawRefreshToken: string) {
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { admin: true, employee: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    if (stored.admin) {
      return this.generateTokens(stored.admin.id, stored.admin.email, 'ADMIN');
    }
    if (stored.employee) {
      return this.generateTokens(stored.employee.id, stored.employee.email, 'EMPLOYEE');
    }

    throw new UnauthorizedException('User not found');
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
    const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    const admin = await this.prisma.admin.findUnique({ where: { email } });
    if (admin) {
      await this.prisma.admin.update({
        where: { id: admin.id },
        data: { resetToken: token, resetTokenExpiry: expiry },
      });
      return {
        message: 'If the account exists, a password reset token has been generated.',
        resetTokenPreview: process.env.NODE_ENV !== 'production' ? token : undefined,
      };
    }

    const employee = await this.prisma.employee.findUnique({ where: { email } });
    if (employee) {
      await this.prisma.employee.update({
        where: { id: employee.id },
        data: { resetToken: token, resetTokenExpiry: expiry },
      });
      return {
        message: 'If the account exists, a password reset token has been generated.',
        resetTokenPreview: process.env.NODE_ENV !== 'production' ? token : undefined,
      };
    }

    return { message: 'If the account exists, a password reset token has been generated.' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const now = new Date();
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);

    const admin = await this.prisma.admin.findFirst({
      where: { resetToken: dto.token, resetTokenExpiry: { gt: now } },
    });
    if (admin) {
      await this.prisma.admin.update({
        where: { id: admin.id },
        data: { passwordHash, resetToken: null, resetTokenExpiry: null },
      });
      return { message: 'Password reset successful' };
    }

    const employee = await this.prisma.employee.findFirst({
      where: { resetToken: dto.token, resetTokenExpiry: { gt: now } },
    });
    if (employee) {
      await this.prisma.employee.update({
        where: { id: employee.id },
        data: { passwordHash, resetToken: null, resetTokenExpiry: null },
      });
      return { message: 'Password reset successful' };
    }

    throw new BadRequestException('Invalid or expired reset token');
  }

  async getMe(userId: string, role: 'ADMIN' | 'EMPLOYEE') {
    if (role === 'ADMIN') {
      return this.prisma.admin.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          branchId: true,
          branch: true,
        },
      });
    }
    return this.prisma.employee.findUnique({
      where: { id: userId },
      select: {
        id: true,
        employeeCode: true,
        email: true,
        fullName: true,
        phone: true,
        address: true,
        designation: true,
        category: true,
        joiningDate: true,
        status: true,
        profilePhotoUrl: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
        department: true,
        branch: true,
        shift: true,
      },
    });
  }
}
