import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttendanceStatus, LeaveStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AttendanceService {
  constructor(private prisma: PrismaService) {}

  private parseTimeOnDate(dateStr: string, timeStr: string): Date {
    // timeStr can be ISO or "HH:mm"
    if (timeStr.includes('T')) return new Date(timeStr);
    const [hh, mm] = timeStr.split(':').map(Number);
    const d = new Date(dateStr);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hh, mm, 0, 0));
  }

  private calculateMetrics(params: {
    dateStr: string;
    clockInStr?: string;
    clockOutStr?: string;
    breakMinutes?: number;
    shiftStartTime?: string;
    shiftEndTime?: string;
    graceMinutes?: number;
    scheduledHours?: number;
  }) {
    const breakMins = params.breakMinutes || 0;
    const clockIn = params.clockInStr
      ? this.parseTimeOnDate(params.dateStr, params.clockInStr)
      : null;
    const clockOut = params.clockOutStr
      ? this.parseTimeOnDate(params.dateStr, params.clockOutStr)
      : null;

    const scheduledIn = params.shiftStartTime
      ? this.parseTimeOnDate(params.dateStr, params.shiftStartTime)
      : null;
    const scheduledOut = params.shiftEndTime
      ? this.parseTimeOnDate(params.dateStr, params.shiftEndTime)
      : null;

    let isLate = false;
    let lateMinutes = 0;
    if (clockIn && scheduledIn) {
      const diffMins = Math.round((clockIn.getTime() - scheduledIn.getTime()) / 60000);
      if (diffMins > 0 && diffMins > (params.graceMinutes ?? 15)) {
        isLate = true;
        lateMinutes = diffMins - (params.graceMinutes ?? 15);
      }
    }

    let isEarlyLeave = false;
    let earlyMinutes = 0;
    if (clockOut && scheduledOut) {
      const diffMins = Math.round((scheduledOut.getTime() - clockOut.getTime()) / 60000);
      if (diffMins > 0) {
        isEarlyLeave = true;
        earlyMinutes = diffMins;
      }
    }

    let workingHours = 0;
    let overtimeHours = 0;
    if (clockIn && clockOut) {
      const totalMins = Math.max(
        0,
        (clockOut.getTime() - clockIn.getTime()) / 60000 - breakMins,
      );
      workingHours = Math.round((totalMins / 60) * 100) / 100;
      const schedHrs = params.scheduledHours ?? 8;
      overtimeHours = Math.max(0, Math.round((workingHours - schedHrs) * 100) / 100);
    }

    return {
      clockIn,
      clockOut,
      scheduledIn,
      scheduledOut,
      breakMinutes: breakMins,
      workingHours,
      overtimeHours,
      isLate,
      lateMinutes,
      isEarlyLeave,
      earlyMinutes,
    };
  }

  async recordAttendance(
    adminId: string,
    data: {
      employeeId: string;
      date: string;
      status: AttendanceStatus;
      shiftId?: string;
      scheduledIn?: string;
      scheduledOut?: string;
      clockIn?: string;
      clockOut?: string;
      breakMinutes?: number;
      graceMinutes?: number;
      remarks?: string;
    },
  ) {
    const dateOnly = new Date(data.date);
    const existing = await this.prisma.attendance.findUnique({
      where: { employeeId_date: { employeeId: data.employeeId, date: dateOnly } },
    });
    if (existing) {
      throw new BadRequestException(
        'Attendance already exists for this employee on this date. Use edit/correct instead.',
      );
    }

    const employee = await this.prisma.employee.findUnique({
      where: { id: data.employeeId },
      include: { shift: true },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    const shift = data.shiftId
      ? await this.prisma.shift.findUnique({ where: { id: data.shiftId } })
      : employee.shift;

    const metrics = this.calculateMetrics({
      dateStr: data.date,
      clockInStr: data.clockIn,
      clockOutStr: data.clockOut,
      breakMinutes: data.breakMinutes,
      shiftStartTime: data.scheduledIn || shift?.startTime,
      shiftEndTime: data.scheduledOut || shift?.endTime,
      graceMinutes: data.graceMinutes ?? shift?.graceMinutes,
      scheduledHours: shift ? Number(shift.fullDayThresholdHrs) : 8,
    });

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.attendance.create({
        data: {
          employeeId: data.employeeId,
          shiftId: shift?.id || null,
          date: dateOnly,
          status: data.status,
          remarks: data.remarks,
          ...metrics,
        },
        include: {
          employee: { select: { id: true, employeeCode: true, fullName: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'RECORD_ATTENDANCE',
          entity: 'Attendance',
          entityId: created.id,
          newValues: { employeeId: data.employeeId, date: data.date, status: data.status },
        },
      });

      return created;
    });
  }

  async bulkMarkAttendance(
    adminId: string,
    data: {
      employeeIds: string[];
      date: string;
      status: AttendanceStatus;
      remarks?: string;
    },
  ) {
    const dateOnly = new Date(data.date);
    const results = [];

    for (const employeeId of data.employeeIds) {
      const existing = await this.prisma.attendance.findUnique({
        where: { employeeId_date: { employeeId, date: dateOnly } },
      });
      if (existing) {
        const updated = await this.prisma.attendance.update({
          where: { id: existing.id },
          data: { status: data.status, remarks: data.remarks },
        });
        results.push(updated);
      } else {
        const created = await this.prisma.attendance.create({
          data: {
            employeeId,
            date: dateOnly,
            status: data.status,
            remarks: data.remarks,
          },
        });
        results.push(created);
      }
    }

    await this.prisma.auditLog.create({
      data: {
        adminId,
        action: 'BULK_ATTENDANCE',
        entity: 'Attendance',
        newValues: { count: results.length, date: data.date, status: data.status },
      },
    });

    return { count: results.length, records: results };
  }

  async findAll(query: {
    employeeId?: string;
    departmentId?: string;
    status?: AttendanceStatus;
    date?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const where: any = {};
    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.status) where.status = query.status;
    if (query.departmentId) where.employee = { departmentId: query.departmentId };
    if (query.date) {
      where.date = new Date(query.date);
    } else if (query.startDate && query.endDate) {
      where.date = { gte: new Date(query.startDate), lte: new Date(query.endDate) };
    }

    return this.prisma.attendance.findMany({
      where,
      include: {
        shift: true,
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async correctAttendance(
    id: string,
    adminId: string,
    data: {
      status?: AttendanceStatus;
      clockIn?: string;
      clockOut?: string;
      breakMinutes?: number;
      remarks?: string;
      reason: string;
    },
  ) {
    const existing = await this.prisma.attendance.findUnique({
      where: { id },
      include: { shift: true, employee: { include: { shift: true } } },
    });
    if (!existing) throw new NotFoundException('Attendance record not found');

    const shift = existing.shift || existing.employee.shift;
    const dateStr = existing.date.toISOString().slice(0, 10);
    const metrics = this.calculateMetrics({
      dateStr,
      clockInStr: data.clockIn ?? existing.clockIn?.toISOString(),
      clockOutStr: data.clockOut ?? existing.clockOut?.toISOString(),
      breakMinutes: data.breakMinutes ?? existing.breakMinutes,
      shiftStartTime: shift?.startTime,
      shiftEndTime: shift?.endTime,
      graceMinutes: shift?.graceMinutes,
      scheduledHours: shift ? Number(shift.fullDayThresholdHrs) : 8,
    });

    const newStatus = data.status ?? existing.status;

    return this.prisma.$transaction(async (tx) => {
      await tx.attendanceCorrection.create({
        data: {
          attendanceId: id,
          adminId,
          oldStatus: existing.status,
          newStatus,
          oldClockIn: existing.clockIn,
          newClockIn: metrics.clockIn,
          oldClockOut: existing.clockOut,
          newClockOut: metrics.clockOut,
          reason: data.reason,
        },
      });

      const updated = await tx.attendance.update({
        where: { id },
        data: {
          status: newStatus,
          remarks: data.remarks ?? existing.remarks,
          ...metrics,
        },
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'CORRECT_ATTENDANCE',
          entity: 'Attendance',
          entityId: id,
          newValues: { status: newStatus, reason: data.reason },
        },
      });

      return updated;
    });
  }

  async getEmployeeCalendar(employeeId: string, month: number, year: number) {
    const employee = await this.prisma.employee.findUnique({ where: { id: employeeId } });
    if (!employee) throw new NotFoundException('Employee not found');

    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 0));
    const daysInMonth = endDate.getUTCDate();

    const [attendances, leaves, holidays] = await Promise.all([
      this.prisma.attendance.findMany({
        where: { employeeId, date: { gte: startDate, lte: endDate } },
      }),
      this.prisma.leaveRecord.findMany({
        where: {
          employeeId,
          status: { in: [LeaveStatus.APPROVED, LeaveStatus.PENDING] },
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
      }),
      this.prisma.holiday.findMany({
        where: {
          date: { gte: startDate, lte: endDate },
          OR: [{ branchId: employee.branchId }, { branchId: null }],
        },
      }),
    ]);

    const attMap = new Map(attendances.map((a) => [a.date.toISOString().slice(0, 10), a]));
    const holidaySet = new Set(holidays.map((h) => h.date.toISOString().slice(0, 10)));
    const todayStr = new Date().toISOString().slice(0, 10);

    const calendar = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(Date.UTC(year, month - 1, day));
      const dateStr = d.toISOString().slice(0, 10);
      const dayOfWeek = d.getUTCDay();

      const att = attMap.get(dateStr);
      let status: string = 'UNMARKED';

      const matchingApprovedLeave = leaves.find((l) => {
        if (l.status !== LeaveStatus.APPROVED) return false;
        const s = l.startDate.toISOString().slice(0, 10);
        const e = l.endDate.toISOString().slice(0, 10);
        return dateStr >= s && dateStr <= e;
      });

      const hasPendingLeave = leaves.some((l) => {
        if (l.status !== LeaveStatus.PENDING) return false;
        const s = l.startDate.toISOString().slice(0, 10);
        const e = l.endDate.toISOString().slice(0, 10);
        return dateStr >= s && dateStr <= e;
      });

      if (att) {
        status = att.status;
      } else if (holidaySet.has(dateStr)) {
        status = AttendanceStatus.HOLIDAY;
      } else if (employee.weeklyOffDays.includes(dayOfWeek)) {
        status = AttendanceStatus.WEEKLY_OFF;
      } else if (matchingApprovedLeave) {
        status = AttendanceStatus.LEAVE;
      } else if (dateStr < todayStr) {
        status = AttendanceStatus.ABSENT;
      }

      calendar.push({
        id: att?.id || null,
        date: dateStr,
        status,
        hasPendingLeave,
        clockIn: att?.clockIn || null,
        clockOut: att?.clockOut || null,
        workingHours: att ? Number(att.workingHours) : 0,
        overtimeHours: att ? Number(att.overtimeHours) : 0,
        isLate: att?.isLate || false,
        lateMinutes: att?.lateMinutes || 0,
        remarks: att?.remarks || null,
      });
    }

    return calendar;
  }

  private getWeekStart(date: Date): Date {
    const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    const day = d.getUTCDay();
    d.setUTCDate(d.getUTCDate() - day);
    return d;
  }

  async getWeeklyOffSwaps(filters: { employeeId?: string; status?: string }) {
    const where: any = {};
    if (filters.employeeId) where.employeeId = filters.employeeId;
    if (filters.status) where.status = filters.status;
    return this.prisma.weeklyOffSwap.findMany({
      where,
      include: {
        employee: { select: { id: true, fullName: true, employeeCode: true, weeklyOffDays: true } },
        exchangeEmployee: { select: { id: true, fullName: true, employeeCode: true, weeklyOffDays: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createWeeklyOffSwap(data: {
    employeeId: string;
    originalOffDate: string;
    replacementOffDate: string;
    exchangeEmployeeId?: string;
    exchangeWorkingDate?: string;
    reason?: string;
  }) {
    const origDate = new Date(data.originalOffDate);
    const replDate = new Date(data.replacementOffDate);
    if (isNaN(origDate.getTime()) || isNaN(replDate.getTime())) {
      throw new BadRequestException('Invalid date format');
    }
    const weekStartDate = this.getWeekStart(origDate);

    const existing = await this.prisma.weeklyOffSwap.findFirst({
      where: {
        employeeId: data.employeeId,
        weekStartDate,
        status: { in: ['PENDING', 'APPROVED'] },
      },
    });
    if (existing) {
      throw new BadRequestException('A weekly off swap already exists for this employee in this week');
    }

    return this.prisma.weeklyOffSwap.create({
      data: {
        employeeId: data.employeeId,
        originalOffDate: origDate,
        replacementOffDate: replDate,
        exchangeEmployeeId: data.exchangeEmployeeId || null,
        exchangeWorkingDate: data.exchangeWorkingDate ? new Date(data.exchangeWorkingDate) : null,
        weekStartDate,
        reason: data.reason || null,
        status: 'PENDING',
      },
      include: {
        employee: { select: { id: true, fullName: true, employeeCode: true, weeklyOffDays: true } },
        exchangeEmployee: { select: { id: true, fullName: true, employeeCode: true, weeklyOffDays: true } },
      },
    });
  }

  async approveWeeklyOffSwap(id: string, adminId: string) {
    const swap = await this.prisma.weeklyOffSwap.findUnique({ where: { id } });
    if (!swap) throw new NotFoundException('Weekly off swap not found');
    if (swap.status !== 'PENDING') {
      throw new BadRequestException(`Cannot approve swap in ${swap.status} status`);
    }

    // 1. Mark replacementOffDate as WEEKLY_OFF with remark
    await this.prisma.attendance.upsert({
      where: { employeeId_date: { employeeId: swap.employeeId, date: swap.replacementOffDate } },
      update: { status: AttendanceStatus.WEEKLY_OFF, remarks: 'Swapped Weekly Off' },
      create: {
        employeeId: swap.employeeId,
        date: swap.replacementOffDate,
        status: AttendanceStatus.WEEKLY_OFF,
        remarks: 'Swapped Weekly Off',
      },
    });

    // 2. Remove originalOffDate WEEKLY_OFF if it was marked as WEEKLY_OFF
    await this.prisma.attendance.deleteMany({
      where: {
        employeeId: swap.employeeId,
        date: swap.originalOffDate,
        status: AttendanceStatus.WEEKLY_OFF,
      },
    });

    // 3. If exchangeEmployeeId & exchangeWorkingDate are set, mark exchange employee's working day
    if (swap.exchangeEmployeeId && swap.exchangeWorkingDate) {
      await this.prisma.attendance.deleteMany({
        where: {
          employeeId: swap.exchangeEmployeeId,
          date: swap.exchangeWorkingDate,
          status: AttendanceStatus.WEEKLY_OFF,
        },
      });
    }

    return this.prisma.weeklyOffSwap.update({
      where: { id },
      data: { status: 'APPROVED', approvedById: adminId },
      include: {
        employee: { select: { id: true, fullName: true, employeeCode: true, weeklyOffDays: true } },
        exchangeEmployee: { select: { id: true, fullName: true, employeeCode: true, weeklyOffDays: true } },
      },
    });
  }

  async rejectWeeklyOffSwap(id: string) {
    const swap = await this.prisma.weeklyOffSwap.findUnique({ where: { id } });
    if (!swap) throw new NotFoundException('Weekly off swap not found');
    return this.prisma.weeklyOffSwap.update({
      where: { id },
      data: { status: 'REJECTED' },
    });
  }

  async cancelWeeklyOffSwap(id: string) {
    const swap = await this.prisma.weeklyOffSwap.findUnique({ where: { id } });
    if (!swap) throw new NotFoundException('Weekly off swap not found');

    if (swap.status === 'APPROVED') {
      // Reverse: remove swapped WEEKLY_OFF on replacementOffDate
      await this.prisma.attendance.deleteMany({
        where: {
          employeeId: swap.employeeId,
          date: swap.replacementOffDate,
          status: AttendanceStatus.WEEKLY_OFF,
          remarks: 'Swapped Weekly Off',
        },
      });
    }

    return this.prisma.weeklyOffSwap.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }
}
