import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get('admin/dashboard')
  getAdminDashboard(
    @Query('departmentId') departmentId?: string,
    @Query('date') date?: string,
  ) {
    return this.reportsService.getAdminDashboard(departmentId, date);
  }

  @Get('time-detail')
  getTimeDetailReport(
    @Query('period') period: 'weekly' | 'monthly' | 'yearly' = 'monthly',
    @Query('employeeId') employeeId?: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
  ) {
    return this.reportsService.getTimeDetailReport(
      period,
      employeeId,
      month ? Number(month) : undefined,
      year ? Number(year) : undefined,
    );
  }

  @Get('employee-payment')
  getEmployeePaymentReport(
    @Query('period') period: 'weekly' | 'monthly' | 'yearly' = 'monthly',
    @Query('employeeId') employeeId?: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
  ) {
    return this.reportsService.getEmployeePaymentReport(
      period,
      employeeId,
      month ? Number(month) : undefined,
      year ? Number(year) : undefined,
    );
  }

  @Get('company-payment')
  getCompanyPaymentReport(
    @Query('period') period: 'weekly' | 'monthly' | 'yearly' = 'monthly',
    @Query('year') year?: string,
    @Query('month') month?: string,
  ) {
    return this.reportsService.getCompanyPaymentReport(
      period,
      year ? Number(year) : undefined,
      month ? Number(month) : undefined,
    );
  }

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
