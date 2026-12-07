import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { AttendanceStatus, LeaveStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async getAdminDashboard(departmentId?: string, dateStr?: string) {
    const now = new Date();
    const targetDate = dateStr
      ? new Date(dateStr)
      : new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const month = targetDate.getUTCMonth() + 1;
    const year = targetDate.getUTCFullYear();

    const empWhere: any = { status: 'ACTIVE' };
    if (departmentId) empWhere.departmentId = departmentId;

    const [
      totalEmployees,
      todayAttendances,
      approvedLeavesToday,
      payrolls,
      advances,
      dailyBatas,
      recentAttendance,
      recentLeaves,
      recentTransactions,
      pendingLeavesCount,
      nextPendingLeave,
    ] = await Promise.all([
      this.prisma.employee.count({ where: empWhere }),
      this.prisma.attendance.findMany({
        where: {
          date: targetDate,
          employee: departmentId ? { departmentId } : undefined,
        },
      }),
      this.prisma.leaveRecord.count({
        where: {
          status: LeaveStatus.APPROVED,
          startDate: { lte: targetDate },
          endDate: { gte: targetDate },
          employee: departmentId ? { departmentId } : undefined,
        },
      }),
      this.prisma.payroll.findMany({
        where: {
          month,
          year,
          employee: departmentId ? { departmentId } : undefined,
        },
      }),
      this.prisma.advancePayment.findMany({
        where: {
          month,
          year,
          employee: departmentId ? { departmentId } : undefined,
        },
      }),
      this.prisma.dailyBata.findMany({
        where: {
          month,
          year,
          employee: departmentId ? { departmentId } : undefined,
        },
      }),
      this.prisma.attendance.findMany({
        where: departmentId ? { employee: { departmentId } } : {},
        include: {
          employee: { select: { fullName: true, employeeCode: true, department: { select: { name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      this.prisma.leaveRecord.findMany({
        where: departmentId ? { employee: { departmentId } } : {},
        include: {
          leaveType: true,
          employee: { select: { fullName: true, employeeCode: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      this.prisma.paymentTransaction.findMany({
        where: departmentId ? { employee: { departmentId } } : {},
        include: {
          employee: { select: { fullName: true, employeeCode: true } },
        },
        orderBy: { paymentDate: 'desc' },
        take: 6,
      }),
      this.prisma.leaveRecord.count({
        where: {
          status: LeaveStatus.PENDING,
          employee: departmentId ? { departmentId } : undefined,
        },
      }),
      this.prisma.leaveRecord.findFirst({
        where: {
          status: LeaveStatus.PENDING,
          employee: departmentId ? { departmentId } : undefined,
        },
        include: {
          employee: { select: { fullName: true } },
        },
        orderBy: { startDate: 'asc' },
      }),
    ]);

    const presentToday = todayAttendances.filter(
      (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.WFH,
    ).length;
    const absentToday = todayAttendances.filter(
      (a) => a.status === AttendanceStatus.ABSENT,
    ).length;
    const halfDaysToday = todayAttendances.filter(
      (a) => a.status === AttendanceStatus.HALF_DAY,
    ).length;
    const lateArrivalsToday = todayAttendances.filter((a) => a.isLate).length;
    const earlyDeparturesToday = todayAttendances.filter((a) => a.isEarlyLeave).length;
    const totalWorkingHoursToday = todayAttendances.reduce(
      (s, a) => s + Number(a.workingHours),
      0,
    );
    const totalOvertimeToday = todayAttendances.reduce(
      (s, a) => s + Number(a.overtimeHours),
      0,
    );

    const totalMonthlyPayroll = payrolls.reduce((s, p) => s + Number(p.netSalary), 0);
    const totalAdvancesPaid = advances.reduce((s, a) => s + Number(a.amount), 0);
    const totalDailyBata = dailyBatas.reduce((s, b) => s + Number(b.amount), 0);
    const pendingSalaryPayments = payrolls.reduce((s, p) => s + Number(p.remainingAmount), 0);

    const markedEmployeeIds = new Set(todayAttendances.map((a) => a.employeeId));
    const markedToday = Math.min(totalEmployees, markedEmployeeIds.size + approvedLeavesToday);

    return {
      stats: {
        totalEmployees,
        markedToday,
        presentToday,
        absentToday,
        onLeaveToday: approvedLeavesToday,
        lateArrivalsToday,
        earlyDeparturesToday,
        halfDaysToday,
        totalWorkingHoursToday: Math.round(totalWorkingHoursToday * 100) / 100,
        totalOvertimeToday: Math.round(totalOvertimeToday * 100) / 100,
        totalMonthlyPayroll,
        totalAdvancesPaid,
        totalDailyBata,
        pendingSalaryPayments,
        pendingLeavesCount,
      },
      nextPendingLeave,
      recentAttendance,
      recentLeaves,
      recentTransactions,
    };
  }

  async getTimeDetailReport(
    period: 'weekly' | 'monthly' | 'yearly',
    employeeId?: string,
    month?: number,
    year?: number,
  ) {
    const now = new Date();
    const y = year || now.getFullYear();
    const m = month || now.getMonth() + 1;
    let startDate: Date;
    let endDate: Date;

    if (period === 'weekly') {
      endDate = now;
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (period === 'yearly') {
      startDate = new Date(Date.UTC(y, 0, 1));
      endDate = new Date(Date.UTC(y, 11, 31, 23, 59, 59));
    } else {
      startDate = new Date(Date.UTC(y, m - 1, 1));
      endDate = new Date(Date.UTC(y, m, 0, 23, 59, 59));
    }

    return this.prisma.attendance.findMany({
      where: {
        date: { gte: startDate, lte: endDate },
        ...(employeeId ? { employeeId } : {}),
      },
      include: {
        employee: {
          select: {
            employeeCode: true,
            fullName: true,
            profilePhotoUrl: true,
            department: { select: { name: true } },
          },
        },
      },
      orderBy: [{ date: 'desc' }],
    });
  }

  async getEmployeePaymentReport(
    period: 'weekly' | 'monthly' | 'yearly' = 'monthly',
    employeeId?: string,
    month?: number,
    year?: number,
  ) {
    const now = new Date();
    const m = month || now.getMonth() + 1;
    const y = year || now.getFullYear();

    const where: any = {};
    if (employeeId) where.employeeId = employeeId;
    if (period === 'weekly' || period === 'monthly') {
      where.month = m;
      where.year = y;
    } else {
      where.year = y;
    }

    return this.prisma.payroll.findMany({
      where,
      include: {
        employee: {
          select: {
            employeeCode: true,
            fullName: true,
            designation: true,
            profilePhotoUrl: true,
            department: { select: { name: true } },
          },
        },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
    });
  }

  async getCompanyPaymentReport(
    period: 'weekly' | 'monthly' | 'yearly' = 'monthly',
    year?: number,
    month?: number,
  ) {
    const now = new Date();
    const y = year || now.getFullYear();
    const m = month || now.getMonth() + 1;

    const filter: any = { year: y };
    if (period === 'weekly' || period === 'monthly') {
      filter.month = m;
    }

    const [payrolls, advances, dailyBatas] = await Promise.all([
      this.prisma.payroll.findMany({ where: filter }),
      this.prisma.advancePayment.findMany({ where: filter }),
      this.prisma.dailyBata.findMany({ where: filter }),
    ]);

    return {
      year: y,
      totalBaseSalary: payrolls.reduce((s, p) => s + Number(p.baseSalary), 0),
      totalOvertimePay: payrolls.reduce((s, p) => s + Number(p.overtimePay), 0),
      totalDailyBata: dailyBatas.reduce((s, b) => s + Number(b.amount), 0),
      totalAdvances: advances.reduce((s, a) => s + Number(a.amount), 0),
      totalNetPayroll: payrolls.reduce((s, p) => s + Number(p.netSalary), 0),
      totalPaid: payrolls.reduce((s, p) => s + Number(p.totalPaid), 0),
      totalPending: payrolls.reduce((s, p) => s + Number(p.remainingAmount), 0),
    };
  }

  async exportPayrollExcel(month: number, year: number): Promise<Buffer> {
    const payrolls = await this.prisma.payroll.findMany({
      where: { month, year },
      include: { employee: { include: { department: true } } },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(`Payroll ${month}-${year}`);

    sheet.columns = [
      { header: 'Employee ID', key: 'code', width: 15 },
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Department', key: 'dept', width: 20 },
      { header: 'Base Salary', key: 'base', width: 15 },
      { header: 'Earnings', key: 'earnings', width: 15 },
      { header: 'Overtime Pay', key: 'overtime', width: 15 },
      { header: 'Daily Bata', key: 'bata', width: 15 },
      { header: 'Deductions', key: 'deductions', width: 15 },
      { header: 'Net Salary', key: 'net', width: 15 },
      { header: 'Advances', key: 'advances', width: 15 },
      { header: 'Paid', key: 'paid', width: 15 },
      { header: 'Remaining', key: 'remaining', width: 15 },
      { header: 'Status', key: 'status', width: 15 },
    ];

    payrolls.forEach((p) => {
      sheet.addRow({
        code: p.employee.employeeCode,
        name: p.employee.fullName,
        dept: p.employee.department.name,
        base: Number(p.baseSalary),
        earnings: Number(p.totalEarnings),
        overtime: Number(p.overtimePay),
        bata: Number(p.totalDailyBata),
        deductions: Number(p.totalDeductions),
        net: Number(p.netSalary),
        advances: Number(p.totalAdvances),
        paid: Number(p.totalPaid),
        remaining: Number(p.remainingAmount),
        status: p.status,
      });
    });

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }
}
