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
      pendingLeaves,
      approvedLeavesToday,
      payrolls,
      advances,
      recentAttendance,
      recentLeaves,
      recentTransactions,
    ] = await Promise.all([
      this.prisma.employee.count({ where: empWhere }),
      this.prisma.attendance.findMany({
        where: {
          date: targetDate,
          employee: departmentId ? { departmentId } : undefined,
        },
      }),
      this.prisma.leaveRequest.count({
        where: {
          status: LeaveStatus.PENDING,
          employee: departmentId ? { departmentId } : undefined,
        },
      }),
      this.prisma.leaveRequest.count({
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
      this.prisma.attendance.findMany({
        where: departmentId ? { employee: { departmentId } } : {},
        include: {
          employee: { select: { fullName: true, employeeCode: true, department: { select: { name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      this.prisma.leaveRequest.findMany({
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
    ]);

    const presentToday = todayAttendances.filter(
      (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.HALF_DAY,
    ).length;
    const absentToday = todayAttendances.filter(
      (a) => a.status === AttendanceStatus.ABSENT,
    ).length;

    const totalMonthlyPayroll = payrolls.reduce((s, p) => s + Number(p.netSalary), 0);
    const totalAdvancesPaid = advances.reduce((s, a) => s + Number(a.amount), 0);
    const pendingSalaryPayments = payrolls.reduce((s, p) => s + Number(p.remainingAmount), 0);

    return {
      stats: {
        totalEmployees,
        presentToday,
        absentToday,
        onLeaveToday: approvedLeavesToday,
        pendingLeaveRequests: pendingLeaves,
        totalMonthlyPayroll,
        totalAdvancesPaid,
        pendingSalaryPayments,
      },
      recentAttendance,
      recentLeaves,
      recentTransactions,
    };
  }

  async getEmployeeDashboard(employeeId: string) {
    const now = new Date();
    const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    const [
      employee,
      todayAttendance,
      monthAttendances,
      pendingLeaves,
      currentPayroll,
      monthAdvances,
      recentSlips,
      recentReceipts,
    ] = await Promise.all([
      this.prisma.employee.findUnique({
        where: { id: employeeId },
        include: { department: true, shift: true, salaryStructure: true },
      }),
      this.prisma.attendance.findUnique({
        where: { employeeId_date: { employeeId, date: today } },
      }),
      this.prisma.attendance.findMany({
        where: {
          employeeId,
          date: {
            gte: new Date(Date.UTC(year, month - 1, 1)),
            lte: new Date(Date.UTC(year, month, 0)),
          },
        },
      }),
      this.prisma.leaveRequest.count({
        where: { employeeId, status: LeaveStatus.PENDING },
      }),
      this.prisma.payroll.findUnique({
        where: { employeeId_month_year: { employeeId, month, year } },
      }),
      this.prisma.advancePayment.findMany({
        where: { employeeId, month, year },
      }),
      this.prisma.salarySlip.findMany({
        where: { employeeId },
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
        take: 5,
      }),
      this.prisma.paymentReceipt.findMany({
        where: { employeeId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    const baseSalary = Number(employee?.salaryStructure?.baseSalary || 0);
    const totalAdvances = monthAdvances.reduce((s, a) => s + Number(a.amount), 0);
    const remainingSalary = currentPayroll
      ? Number(currentPayroll.remainingAmount)
      : Math.max(0, baseSalary - totalAdvances);

    return {
      employee: {
        fullName: employee?.fullName,
        employeeCode: employee?.employeeCode,
        designation: employee?.designation,
        department: employee?.department?.name,
        shift: employee?.shift,
      },
      todayAttendance,
      monthlySummary: {
        presentDays: monthAttendances.filter((a) => a.status === AttendanceStatus.PRESENT).length,
        halfDays: monthAttendances.filter((a) => a.status === AttendanceStatus.HALF_DAY).length,
        totalHours: monthAttendances.reduce((s, a) => s + Number(a.workingHours), 0),
      },
      pendingLeaves,
      salarySummary: {
        baseSalary,
        totalAdvances,
        remainingSalary,
      },
      recentSlips,
      recentReceipts,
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
