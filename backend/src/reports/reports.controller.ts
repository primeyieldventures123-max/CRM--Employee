import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { RoleType } from '@prisma/client';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports')
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Roles(RoleType.ADMIN)
  @Get('admin/dashboard')
  getAdminDashboard(
    @Query('departmentId') departmentId?: string,
    @Query('date') date?: string,
  ) {
    return this.reportsService.getAdminDashboard(departmentId, date);
  }

  @Roles(RoleType.EMPLOYEE)
  @Get('employee/dashboard')
  getEmployeeDashboard(@CurrentUser() user: AuthUser) {
    return this.reportsService.getEmployeeDashboard(user.id);
  }

  @Roles(RoleType.ADMIN)
  @Get('payroll/excel')
  async exportPayrollExcel(
    @Query('month') month: string,
    @Query('year') year: string,
    @Res() res: Response,
  ) {
    const now = new Date();
    const m = month ? Number(month) : now.getMonth() + 1;
    const y = year ? Number(year) : now.getFullYear();
    const buffer = await this.reportsService.exportPayrollExcel(m, y);

    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename=payroll-${y}-${m}.xlsx`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
