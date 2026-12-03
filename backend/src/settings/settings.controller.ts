import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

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
}
