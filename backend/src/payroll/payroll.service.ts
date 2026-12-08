import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ComponentType,
  PaymentMode,
  PayrollStatus,
  TransactionType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PdfService } from './pdf.service';

@Injectable()
export class PayrollService {
  constructor(
    private prisma: PrismaService,
    private pdfService: PdfService,
  ) {}

  async upsertSalaryStructure(
    employeeId: string,
    baseSalary: number,
    components: { name: string; type: ComponentType; amount: number }[],
  ) {
    return this.prisma.$transaction(async (tx) => {
      const emp = await tx.employee.findUnique({
        where: { id: employeeId },
        select: { fullName: true },
      });

      const structure = await tx.salaryStructure.upsert({
        where: { employeeId },
        update: { baseSalary, ...(emp?.fullName ? { employeeName: emp.fullName } : {}) },
        create: { employeeId, employeeName: emp?.fullName, baseSalary },
      });

      await tx.salaryComponent.deleteMany({
        where: { salaryStructureId: structure.id },
      });

      if (components?.length) {
        await tx.salaryComponent.createMany({
          data: components.map((c) => ({
            name: c.name,
            type: c.type,
            amount: c.amount,
            salaryStructureId: structure.id,
          })),
        });
      }

      const updated = await tx.salaryStructure.findUnique({
        where: { id: structure.id },
        include: { components: true },
      });

      const now = new Date();
      const month = now.getMonth() + 1;
      const year = now.getFullYear();
      const existingPayroll = await tx.payroll.findUnique({
        where: { employeeId_month_year: { employeeId, month, year } },
      });

      if (existingPayroll) {
        const earnings = (updated?.components || [])
          .filter((c) => c.type === ComponentType.EARNING)
          .reduce((s, c) => s + Number(c.amount), 0);
        const deductions = (updated?.components || [])
          .filter((c) => c.type === ComponentType.DEDUCTION)
          .reduce((s, c) => s + Number(c.amount), 0);
        const overtimePay = Number(existingPayroll.overtimePay || 0);
        const totalDailyBata = Number(existingPayroll.totalDailyBata || 0);
        const netSalary = baseSalary + earnings + overtimePay + totalDailyBata - deductions;
        const remainingAmount = Math.max(
          0,
          netSalary - Number(existingPayroll.totalAdvances) - Number(existingPayroll.totalPaid),
        );
        let status: PayrollStatus = PayrollStatus.PROCESSED;
        if (remainingAmount === 0 && netSalary > 0) status = PayrollStatus.PAID;
        else if (Number(existingPayroll.totalPaid) > 0) status = PayrollStatus.PARTIALLY_PAID;

        await tx.payroll.update({
          where: { id: existingPayroll.id },
          data: {
            baseSalary,
            totalEarnings: earnings,
            totalDeductions: deductions,
            netSalary,
            remainingAmount,
            status,
          },
        });
      }

      return updated;
    });
  }

  async processMonthlyPayroll(month: number, year: number, employeeId?: string) {
    const employees = await this.prisma.employee.findMany({
      where: employeeId ? { id: employeeId } : { status: 'ACTIVE' },
      include: { salaryStructure: { include: { components: true } } },
    });

    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 0));

    const results = [];
    for (const emp of employees) {
      if (!emp.salaryStructure) continue;

      const baseSalary = Number(emp.salaryStructure.baseSalary);
      const earnings = emp.salaryStructure.components
        .filter((c) => c.type === ComponentType.EARNING)
        .reduce((s, c) => s + Number(c.amount), 0);
      const deductions = emp.salaryStructure.components
        .filter((c) => c.type === ComponentType.DEDUCTION)
        .reduce((s, c) => s + Number(c.amount), 0);

      const attendances = await this.prisma.attendance.findMany({
        where: { employeeId: emp.id, date: { gte: startDate, lte: endDate } },
      });
      const totalOvertimeHrs = attendances.reduce((s, a) => s + Number(a.overtimeHours), 0);
      const hourlyRate = baseSalary / 240; // 30 days * 8 hrs
      const overtimePay = Math.round(totalOvertimeHrs * hourlyRate * 100) / 100;

      const dailyBatas = await this.prisma.dailyBata.findMany({
        where: { employeeId: emp.id, month, year },
      });
      const totalDailyBata = dailyBatas.reduce((s, b) => s + Number(b.amount), 0);

      const netSalary = baseSalary + earnings + overtimePay + totalDailyBata - deductions;

      const advances = await this.prisma.advancePayment.findMany({
        where: { employeeId: emp.id, month, year },
      });
      const totalAdvances = advances.reduce((s, a) => s + Number(a.amount), 0);

      const existingPayroll = await this.prisma.payroll.findUnique({
        where: { employeeId_month_year: { employeeId: emp.id, month, year } },
      });

      const totalPaid = existingPayroll ? Number(existingPayroll.totalPaid) : 0;
      const remainingAmount = Math.max(0, netSalary - totalAdvances - totalPaid);

      let status: PayrollStatus = PayrollStatus.PROCESSED;
      if (remainingAmount === 0 && netSalary > 0) status = PayrollStatus.PAID;
      else if (totalPaid > 0) status = PayrollStatus.PARTIALLY_PAID;

      const payroll = await this.prisma.payroll.upsert({
        where: { employeeId_month_year: { employeeId: emp.id, month, year } },
        update: {
          baseSalary,
          totalEarnings: earnings,
          overtimePay,
          totalDailyBata,
          totalDeductions: deductions,
          netSalary,
          totalAdvances,
          remainingAmount,
          status,
          processedAt: new Date(),
        },
        create: {
          employeeId: emp.id,
          month,
          year,
          baseSalary,
          totalEarnings: earnings,
          overtimePay,
          totalDailyBata,
          totalDeductions: deductions,
          netSalary,
          totalAdvances,
          totalPaid: 0,
          remainingAmount,
          status,
          processedAt: new Date(),
        },
      });

      const slipNumber = `SLIP-${year}${String(month).padStart(2, '0')}-${emp.employeeCode}`;
      await this.prisma.salarySlip.upsert({
        where: { payrollId: payroll.id },
        update: {},
        create: {
          slipNumber,
          payrollId: payroll.id,
          employeeId: emp.id,
          month,
          year,
        },
      });

      results.push(payroll);
    }

    return results;
  }

  async issueDailyBata(
    adminId: string,
    adminName: string,
    data: {
      employeeId: string;
      date: string;
      amount: number;
      paymentMode: PaymentMode;
      description?: string;
      remarks?: string;
    },
  ) {
    if (data.amount <= 0) {
      throw new BadRequestException('Daily bata amount must be greater than zero');
    }

    const bataDate = new Date(data.date);
    const month = bataDate.getMonth() + 1;
    const year = bataDate.getFullYear();
    const transactionId = `BATA-${year}${String(month).padStart(2, '0')}-${Date.now().toString().slice(-6)}`;
    const receiptNumber = `RCPT-${year}-${Date.now().toString().slice(-6)}`;

    return this.prisma.$transaction(async (tx) => {
      const bata = await tx.dailyBata.create({
        data: {
          employeeId: data.employeeId,
          date: bataDate,
          amount: data.amount,
          paymentMode: data.paymentMode,
          transactionId,
          description: data.description,
          remarks: data.remarks,
          month,
          year,
          issuedByAdminId: adminId,
        },
      });

      const receipt = await tx.paymentReceipt.create({
        data: {
          receiptNumber,
          employeeId: data.employeeId,
          dailyBataId: bata.id,
          amount: data.amount,
          paymentMode: data.paymentMode,
          paymentDate: bataDate,
          transactionId,
          authorizedBy: adminName,
        },
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'ISSUE_DAILY_BATA',
          entity: 'DailyBata',
          entityId: bata.id,
          newValues: { employeeId: data.employeeId, amount: data.amount, transactionId },
        },
      });

      return { bata, receipt };
    });
  }

  async getDailyBatas(employeeId?: string, month?: number, year?: number) {
    const where: any = {};
    if (employeeId) where.employeeId = employeeId;
    if (month && year) {
      where.date = {
        gte: new Date(Date.UTC(year, month - 1, 1)),
        lte: new Date(Date.UTC(year, month, 0, 23, 59, 59)),
      };
    }
    return this.prisma.dailyBata.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true, designation: true } },
        receipt: true,
      },
      orderBy: { date: 'desc' },
    });
  }

  async deleteDailyBata(id: string) {
    const existing = await this.prisma.dailyBata.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Daily bata record not found');
    await this.prisma.dailyBata.delete({ where: { id } });
    return { message: 'Daily bata deleted successfully' };
  }

  async issueAdvancePayment(
    adminId: string,
    adminName: string,
    data: {
      employeeId: string;
      amount: number;
      paymentMode: PaymentMode;
      paymentDate?: string;
      description?: string;
    },
  ) {
    if (data.amount <= 0) {
      throw new BadRequestException('Advance amount must be greater than zero');
    }

    const payDate = data.paymentDate ? new Date(data.paymentDate) : new Date();
    const dateParts = data.paymentDate?.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const year = dateParts ? Number(dateParts[1]) : payDate.getFullYear();
    const month = dateParts ? Number(dateParts[2]) : payDate.getMonth() + 1;
    const transactionId = `ADV-${year}${String(month).padStart(2, '0')}-${Date.now().toString().slice(-6)}`;
    const receiptNumber = `RCPT-${year}-${Date.now().toString().slice(-6)}`;

    return this.prisma.$transaction(async (tx) => {
      const advance = await tx.advancePayment.create({
        data: {
          employeeId: data.employeeId,
          amount: data.amount,
          paymentDate: payDate,
          paymentMode: data.paymentMode,
          transactionId,
          description: data.description,
          month,
          year,
          issuedByAdminId: adminId,
        },
      });

      const receipt = await tx.paymentReceipt.create({
        data: {
          receiptNumber,
          employeeId: data.employeeId,
          advancePaymentId: advance.id,
          amount: data.amount,
          paymentMode: data.paymentMode,
          paymentDate: payDate,
          transactionId,
          authorizedBy: adminName,
        },
      });

      const payroll = await tx.payroll.findUnique({
        where: { employeeId_month_year: { employeeId: data.employeeId, month, year } },
      });
      if (payroll) {
        const newAdvances = Number(payroll.totalAdvances) + data.amount;
        const remaining = Math.max(
          0,
          Number(payroll.netSalary) - newAdvances - Number(payroll.totalPaid),
        );
        await tx.payroll.update({
          where: { id: payroll.id },
          data: { totalAdvances: newAdvances, remainingAmount: remaining },
        });
      }

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'ISSUE_ADVANCE_PAYMENT',
          entity: 'AdvancePayment',
          entityId: advance.id,
          newValues: { employeeId: data.employeeId, amount: data.amount, transactionId },
        },
      });

      return { advance, receipt };
    });
  }

  async recordSalaryPayment(
    adminId: string,
    adminName: string,
    data: {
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
    let payroll = data.payrollId
      ? await this.prisma.payroll.findUnique({ where: { id: data.payrollId } })
      : null;

    if (!payroll && data.employeeId && data.month && data.year) {
      await this.processMonthlyPayroll(data.month, data.year, data.employeeId);
      payroll = await this.prisma.payroll.findUnique({
        where: {
          employeeId_month_year: {
            employeeId: data.employeeId,
            month: data.month,
            year: data.year,
          },
        },
      });
    }

    if (!payroll) throw new NotFoundException('Payroll record not found');
    if (data.amount <= 0) throw new BadRequestException('Amount must be positive');
    if (data.amount > Number(payroll.remainingAmount)) {
      throw new BadRequestException('Payment amount exceeds remaining payable balance');
    }

    const payDate = data.paymentDate ? new Date(data.paymentDate) : new Date();
    const transactionId = `SAL-${payroll.year}${String(payroll.month).padStart(2, '0')}-${Date.now().toString().slice(-6)}`;
    const receiptNumber = `RCPT-${payroll.year}-${Date.now().toString().slice(-6)}`;

    return this.prisma.$transaction(async (tx) => {
      const txRecord = await tx.paymentTransaction.create({
        data: {
          transactionId,
          employeeId: payroll.employeeId,
          payrollId: payroll.id,
          type: TransactionType.SALARY,
          amount: data.amount,
          paymentMode: data.paymentMode,
          paymentDate: payDate,
          description: data.description || `Salary payment for ${payroll.month}/${payroll.year}`,
          recordedByAdminId: adminId,
        },
      });

      const receipt = await tx.paymentReceipt.create({
        data: {
          receiptNumber,
          employeeId: payroll.employeeId,
          paymentTransactionId: txRecord.id,
          amount: data.amount,
          paymentMode: data.paymentMode,
          paymentDate: payDate,
          transactionId,
          authorizedBy: adminName,
        },
      });

      const newPaid = Number(payroll.totalPaid) + data.amount;
      const newRemaining = Math.max(0, Number(payroll.remainingAmount) - data.amount);
      const status = newRemaining === 0 ? PayrollStatus.PAID : PayrollStatus.PARTIALLY_PAID;

      const updatedPayroll = await tx.payroll.update({
        where: { id: payroll.id },
        data: { totalPaid: newPaid, remainingAmount: newRemaining, status },
      });

      return { transaction: txRecord, receipt, payroll: updatedPayroll };
    });
  }

  async getPayrolls(month?: number, year?: number, employeeId?: string) {
    const where: any = {};
    if (month) where.month = month;
    if (year) where.year = year;
    if (employeeId) where.employeeId = employeeId;

    return this.prisma.payroll.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            department: { select: { name: true } },
          },
        },
        salarySlip: true,
        transactions: true,
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
    });
  }

  async getAdvances(employeeId?: string, month?: number, year?: number) {
    const where: any = {};
    if (employeeId) where.employeeId = employeeId;
    if (month) where.month = month;
    if (year) where.year = year;

    return this.prisma.advancePayment.findMany({
      where,
      include: {
        employee: {
          select: { id: true, employeeCode: true, fullName: true, designation: true },
        },
        receipt: true,
      },
      orderBy: { paymentDate: 'desc' },
    });
  }

  async deleteAdvance(id: string) {
    const existing = await this.prisma.advancePayment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Advance payment not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.advancePayment.delete({ where: { id } });

      const payroll = await tx.payroll.findUnique({
        where: {
          employeeId_month_year: {
            employeeId: existing.employeeId,
            month: existing.month,
            year: existing.year,
          },
        },
      });

      if (payroll) {
        const remainingAdvances = await tx.advancePayment.findMany({
          where: {
            employeeId: existing.employeeId,
            month: existing.month,
            year: existing.year,
          },
        });
        const totalAdvances = remainingAdvances.reduce((s, a) => s + Number(a.amount), 0);
        const remainingAmount = Math.max(
          0,
          Number(payroll.netSalary) - totalAdvances - Number(payroll.totalPaid),
        );
        let status: PayrollStatus = PayrollStatus.PROCESSED;
        if (remainingAmount === 0 && Number(payroll.netSalary) > 0) status = PayrollStatus.PAID;
        else if (Number(payroll.totalPaid) > 0) status = PayrollStatus.PARTIALLY_PAID;

        await tx.payroll.update({
          where: { id: payroll.id },
          data: { totalAdvances, remainingAmount, status },
        });
      }
    });

    return { message: 'Advance payment deleted successfully' };
  }

  async getPaymentTransactions(employeeId?: string, month?: number, year?: number) {
    const where: any = {};
    if (employeeId) where.employeeId = employeeId;
    if (month && year) {
      where.paymentDate = {
        gte: new Date(Date.UTC(year, month - 1, 1)),
        lte: new Date(Date.UTC(year, month, 0, 23, 59, 59)),
      };
    }
    return this.prisma.paymentTransaction.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true, designation: true } },
        receipt: true,
      },
      orderBy: { paymentDate: 'desc' },
    });
  }

  async getReceipts(employeeId?: string) {
    return this.prisma.paymentReceipt.findMany({
      where: employeeId ? { employeeId } : {},
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true, profilePhotoUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async downloadSalarySlipPdf(payrollId: string) {
    const payroll = await this.prisma.payroll.findUnique({
      where: { id: payrollId },
      include: {
        employee: {
          include: {
            branch: true,
            department: true,
            salaryStructure: { include: { components: true } },
          },
        },
        salarySlip: true,
      },
    });
    if (!payroll) throw new NotFoundException('Payroll not found');

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const monthName = monthNames[payroll.month - 1] || String(payroll.month);
    const shortMonth = monthName.slice(0, 3);
    const lastDay = new Date(payroll.year, payroll.month, 0).getDate();
    const payPeriod = `1 – ${lastDay} ${shortMonth} ${payroll.year}`;

    const components = payroll.employee.salaryStructure?.components || [];
    const earnings = components
      .filter((c) => c.type === ComponentType.EARNING)
      .map((c) => ({ name: c.name, amount: Number(c.amount) }));
    const deductions = components
      .filter((c) => c.type === ComponentType.DEDUCTION)
      .map((c) => ({ name: c.name, amount: Number(c.amount) }));

    return this.pdfService.generateSalarySlipPdf({
      slipNumber:
        payroll.salarySlip?.slipNumber ||
        `SLIP-${payroll.year}${String(payroll.month).padStart(2, '0')}-${payroll.employee.employeeCode}`,
      monthName,
      year: payroll.year,
      payPeriod,
      companyAddress: payroll.employee.branch?.address || process.env.COMPANY_ADDRESS,
      employeeName: payroll.employee.fullName,
      employeeCode: payroll.employee.employeeCode,
      department: payroll.employee.department.name,
      designation: payroll.employee.designation,
      baseSalary: Number(payroll.baseSalary),
      earnings,
      deductions,
      overtimePay: Number(payroll.overtimePay || 0),
      totalDailyBata: Number(payroll.totalDailyBata || 0),
      totalEarnings: Number(payroll.totalEarnings),
      totalDeductions: Number(payroll.totalDeductions),
      netSalary: Number(payroll.netSalary),
      totalAdvances: Number(payroll.totalAdvances),
      totalPaid: Number(payroll.totalPaid),
      remainingAmount: Number(payroll.remainingAmount),
      status: payroll.status,
    });
  }

  async downloadReceiptPdf(receiptId: string) {
    const receipt = await this.prisma.paymentReceipt.findUnique({
      where: { id: receiptId },
      include: {
        employee: true,
        advancePayment: true,
        dailyBata: true,
        paymentTransaction: true,
      },
    });
    if (!receipt) throw new NotFoundException('Receipt not found');

    const typeLabel = receipt.advancePaymentId
      ? 'Advance Payment'
      : receipt.dailyBataId
        ? 'Daily Bata'
        : 'Salary Payment';

    return this.pdfService.generatePaymentReceiptPdf({
      receiptNumber: receipt.receiptNumber,
      transactionId: receipt.transactionId,
      employeeName: receipt.employee.fullName,
      employeeCode: receipt.employee.employeeCode,
      amount: Number(receipt.amount),
      paymentMode: receipt.paymentMode,
      paymentDate: receipt.paymentDate,
      description:
        receipt.advancePayment?.description ||
        receipt.dailyBata?.description ||
        receipt.paymentTransaction?.description,
      authorizedBy: receipt.authorizedBy,
      typeLabel,
    });
  }
}
