import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { ComponentType, PaymentMode, RoleType } from '@prisma/client';
import { PayrollService } from './payroll.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('payroll')
export class PayrollController {
  constructor(private payrollService: PayrollService) {}

  @Roles(RoleType.ADMIN)
  @Post('structure/:employeeId')
  upsertStructure(
    @Param('employeeId') employeeId: string,
    @Body()
    body: {
      baseSalary: number;
      components: { name: string; type: ComponentType; amount: number }[];
    },
  ) {
    return this.payrollService.upsertSalaryStructure(
      employeeId,
      body.baseSalary,
      body.components,
    );
  }

  @Roles(RoleType.ADMIN)
  @Post('process')
  processPayroll(@Body() body: { month: number; year: number; employeeId?: string }) {
    return this.payrollService.processMonthlyPayroll(
      body.month,
      body.year,
      body.employeeId,
    );
  }

  @Roles(RoleType.ADMIN)
  @Post('advances')
  issueAdvance(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      employeeId: string;
      amount: number;
      paymentMode: PaymentMode;
      paymentDate?: string;
      description?: string;
    },
  ) {
    return this.payrollService.issueAdvancePayment(user.id, user.fullName, body);
  }

  @Roles(RoleType.ADMIN)
  @Post('pay')
  recordSalaryPayment(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      payrollId: string;
      amount: number;
      paymentMode: PaymentMode;
      description?: string;
    },
  ) {
    return this.payrollService.recordSalaryPayment(user.id, user.fullName, body);
  }

  @Roles(RoleType.ADMIN)
  @Get()
  getAllPayrolls(
    @Query('month') month?: string,
    @Query('year') year?: string,
    @Query('employeeId') employeeId?: string,
  ) {
    return this.payrollService.getPayrolls(
      month ? Number(month) : undefined,
      year ? Number(year) : undefined,
      employeeId,
    );
  }

  @Roles(RoleType.ADMIN)
  @Get('advances')
  getAllAdvances(@Query('employeeId') employeeId?: string) {
    return this.payrollService.getAdvances(employeeId);
  }

  @Roles(RoleType.ADMIN)
  @Get('receipts')
  getAllReceipts(@Query('employeeId') employeeId?: string) {
    return this.payrollService.getReceipts(employeeId);
  }

  @Roles(RoleType.EMPLOYEE)
  @Get('me')
  getMyPayrolls(@CurrentUser() user: AuthUser) {
    return this.payrollService.getPayrolls(undefined, undefined, user.id);
  }

  @Roles(RoleType.EMPLOYEE)
  @Get('me/advances')
  getMyAdvances(@CurrentUser() user: AuthUser) {
    return this.payrollService.getAdvances(user.id);
  }

  @Roles(RoleType.EMPLOYEE)
  @Get('me/receipts')
  getMyReceipts(@CurrentUser() user: AuthUser) {
    return this.payrollService.getReceipts(user.id);
  }

  @Get(':payrollId/slip/pdf')
  async downloadSlip(
    @Param('payrollId') payrollId: string,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    const buffer = await this.payrollService.downloadSalarySlipPdf(
      payrollId,
      user.id,
      user.role,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=salary-slip-${payrollId}.pdf`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('receipts/:receiptId/pdf')
  async downloadReceipt(
    @Param('receiptId') receiptId: string,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    const buffer = await this.payrollService.downloadReceiptPdf(
      receiptId,
      user.id,
      user.role,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=receipt-${receiptId}.pdf`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
