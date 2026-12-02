import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { RoleType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('settings')
export class SettingsController {
  constructor(private prisma: PrismaService) {}

  @Get('branches')
  getBranches() {
    return this.prisma.branch.findMany({ orderBy: { name: 'asc' } });
  }

  @Roles(RoleType.ADMIN)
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

  @Roles(RoleType.ADMIN)
  @Post('departments')
  createDepartment(@Body() body: { name: string; code: string; branchId: string }) {
    return this.prisma.department.create({ data: body });
  }

  @Get('shifts')
  getShifts() {
    return this.prisma.shift.findMany({ orderBy: { name: 'asc' } });
  }

  @Roles(RoleType.ADMIN)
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
