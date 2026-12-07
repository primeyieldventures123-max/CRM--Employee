import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { ComponentType, PaymentMode } from '@prisma/client';
import { PayrollService } from './payroll.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('payroll')
export class PayrollController {
  constructor(private payrollService: PayrollService) {}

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

  @Post('process')
  processPayroll(@Body() body: { month: number; year: number; employeeId?: string }) {
    return this.payrollService.processMonthlyPayroll(
      body.month,
      body.year,
      body.employeeId,
    );
  }

  @Post('daily-bata')
  issueDailyBata(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      employeeId: string;
      date: string;
      amount: number;
      paymentMode: PaymentMode;
      description?: string;
      remarks?: string;
    },
  ) {
    return this.payrollService.issueDailyBata(user.id, user.fullName, body);
  }

  @Get('daily-bata')
  getDailyBatas(
    @Query('employeeId') employeeId?: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
  ) {
    return this.payrollService.getDailyBatas(
      employeeId,
      month ? Number(month) : undefined,
      year ? Number(year) : undefined,
    );
  }

  @Delete('daily-bata/:id')
  deleteDailyBata(@Param('id') id: string) {
    return this.payrollService.deleteDailyBata(id);
  }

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

  @Post('pay')
  recordSalaryPayment(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      payrollId?: string;
      employeeId?: string;
      month?: number;
      year?: number;
      amount: number;
      paymentMode: PaymentMode;
      paymentDate?: string;
      description?: string;
    },
  ) {
    return this.payrollService.recordSalaryPayment(user.id, user.fullName, body);
  }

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

  @Get('advances')
  getAllAdvances(
    @Query('employeeId') employeeId?: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
  ) {
    return this.payrollService.getAdvances(
      employeeId,
      month ? Number(month) : undefined,
      year ? Number(year) : undefined,
    );
  }

  @Delete('advances/:id')
  deleteAdvance(@Param('id') id: string) {
    return this.payrollService.deleteAdvance(id);
  }

  @Get('transactions')
  getTransactions(
    @Query('employeeId') employeeId?: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
  ) {
    return this.payrollService.getPaymentTransactions(
      employeeId,
      month ? Number(month) : undefined,
      year ? Number(year) : undefined,
    );
  }

  @Get('receipts')
  getAllReceipts(@Query('employeeId') employeeId?: string) {
    return this.payrollService.getReceipts(employeeId);
  }

  @Get(':payrollId/slip/pdf')
  async downloadSlip(@Param('payrollId') payrollId: string, @Res() res: Response) {
    const buffer = await this.payrollService.downloadSalarySlipPdf(payrollId);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=salary-slip-${payrollId}.pdf`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('receipts/:receiptId/pdf')
  async downloadReceipt(@Param('receiptId') receiptId: string, @Res() res: Response) {
    const buffer = await this.payrollService.downloadReceiptPdf(receiptId);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=receipt-${receiptId}.pdf`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
