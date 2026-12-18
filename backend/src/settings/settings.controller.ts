import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('settings')
export class SettingsController {
  constructor(private prisma: PrismaService) {}

  @Get('branches')
  getBranches() {
    return this.prisma.branch.findMany({ orderBy: { name: 'asc' } });
  }

  @Post('branches')
  createBranch(@Body() body: { name: string; code: string; address: string; phone?: string }) {
    return this.prisma.branch.create({ data: body });
  }

  @Get('departments')
  getDepartments() {
    return this.prisma.department.findMany({
      include: { branch: { select: { name: true } } },
      orderBy: { name: 'asc' },
    });
  }

  @Post('departments')
  createDepartment(@Body() body: { name: string; code: string; branchId: string }) {
    return this.prisma.department.create({ data: body });
  }

  @Get('shifts')
  getShifts() {
    return this.prisma.shift.findMany({ orderBy: { name: 'asc' } });
  }

  @Get('audit-logs')
  getAuditLogs() {
    return this.prisma.auditLog.findMany({
      include: { admin: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  @Post('shifts')
  createShift(
    @Body()
    body: {
      name: string;
      startTime: string;
      endTime: string;
      graceMinutes?: number;
      branchId: string;
    },
  ) {
    return this.prisma.shift.create({ data: body });
  }

  @Get('users')
  getUsers() {
    return this.prisma.admin.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('users')
  async createUser(
    @CurrentUser() currentUser: AuthUser,
    @Body() body: { fullName: string; email: string; password: string },
  ) {
    const fullName = body.fullName?.trim();
    const email = body.email?.trim().toLowerCase();
    const password = body.password || '';

    if (!fullName || !email || !password) {
      throw new BadRequestException('Name, email, and password are required');
    }
    if (password.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters');
    }

    const existing = await this.prisma.admin.findUnique({ where: { email } });
    if (existing) {
      throw new BadRequestException('An admin user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    return this.prisma.admin.create({
      data: {
        fullName,
        email,
        passwordHash,
        branchId: currentUser?.branchId || null,
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        isActive: true,
        createdAt: true,
      },
    });
  }

  @Delete('users/:id')
  async deleteUser(@CurrentUser() currentUser: AuthUser, @Param('id') id: string) {
    if (currentUser?.id === id) {
      throw new BadRequestException('You cannot delete your own account');
    }

    const existing = await this.prisma.admin.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    try {
      await this.prisma.admin.delete({ where: { id } });
      return { deleted: true, id };
    } catch {
      throw new BadRequestException(
        'Cannot delete this user because they have recorded activity logs or transactions',
      );
    }
  }
}
