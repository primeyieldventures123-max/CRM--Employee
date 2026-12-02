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

  private getDateOnly(d: Date = new Date()): Date {
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  }

  private parseShiftTime(dateOnly: Date, timeStr: string): Date {
    const [hh, mm] = timeStr.split(':').map(Number);
    const dt = new Date(dateOnly);
    dt.setUTCHours(hh, mm, 0, 0);
    // Adjust for local timezone offset if needed; using local Date for comparison
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
  }

  async clockIn(employeeId: string) {
    const now = new Date();
    const today = this.getDateOnly(now);

    const existing = await this.prisma.attendance.findUnique({
      where: { employeeId_date: { employeeId, date: today } },
    });

    if (existing && existing.clockIn) {
      throw new BadRequestException('You have already clocked in today');
    }

    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      include: { shift: true },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    let isLate = false;
    let lateMinutes = 0;

    if (employee.shift) {
      const shiftStart = this.parseShiftTime(today, employee.shift.startTime);
      const graceMs = (employee.shift.graceMinutes || 15) * 60 * 1000;
      if (now.getTime() > shiftStart.getTime() + graceMs) {
        isLate = true;
        lateMinutes = Math.round((now.getTime() - shiftStart.getTime()) / 60000);
      }
    }

    if (existing) {
      return this.prisma.attendance.update({
        where: { id: existing.id },
        data: {
          clockIn: now,
          status: AttendanceStatus.PRESENT,
          isLate,
          lateMinutes,
        },
      });
    }

    return this.prisma.attendance.create({
      data: {
        employeeId,
        date: today,
        clockIn: now,
        status: AttendanceStatus.PRESENT,
        isLate,
        lateMinutes,
      },
    });
  }

  async clockOut(employeeId: string) {
    const now = new Date();
    const today = this.getDateOnly(now);

    const existing = await this.prisma.attendance.findUnique({
      where: { employeeId_date: { employeeId, date: today } },
    });

    if (!existing || !existing.clockIn) {
      throw new BadRequestException('Cannot clock out without clocking in first');
    }
    if (existing.clockOut) {
      throw new BadRequestException('You have already clocked out today');
    }

    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      include: { shift: true },
    });

    const diffHrs = (now.getTime() - existing.clockIn.getTime()) / 3600000;
    const workingHours = Math.round(diffHrs * 100) / 100;

    let isEarlyLeave = false;
    let earlyMinutes = 0;
    let status: AttendanceStatus = AttendanceStatus.PRESENT;

    if (employee?.shift) {
      const shiftEnd = this.parseShiftTime(today, employee.shift.endTime);
      if (now.getTime() < shiftEnd.getTime()) {
        isEarlyLeave = true;
        earlyMinutes = Math.round((shiftEnd.getTime() - now.getTime()) / 60000);
      }
      const halfDayHrs = Number(employee.shift.halfDayThresholdHrs || 4);
      if (workingHours < halfDayHrs) {
        status = AttendanceStatus.HALF_DAY;
      }
    } else if (workingHours < 4) {
      status = AttendanceStatus.HALF_DAY;
    }

    return this.prisma.attendance.update({
      where: { id: existing.id },
      data: {
        clockOut: now,
        workingHours,
        status,
        isEarlyLeave,
        earlyMinutes,
        isMissedOut: false,
      },
    });
  }

  async getTodayStatus(employeeId: string) {
    const today = this.getDateOnly(new Date());
    const record = await this.prisma.attendance.findUnique({
      where: { employeeId_date: { employeeId, date: today } },
    });
    return {
      date: today,
      record,
      currentTime: new Date().toISOString(),
    };
  }

  async getMyHistory(employeeId: string, month?: number, year?: number) {
    const now = new Date();
    const m = month || now.getMonth() + 1;
    const y = year || now.getFullYear();
    const startDate = new Date(Date.UTC(y, m - 1, 1));
    const endDate = new Date(Date.UTC(y, m, 0));

    return this.prisma.attendance.findMany({
      where: {
        employeeId,
        date: { gte: startDate, lte: endDate },
      },
      orderBy: { date: 'desc' },
    });
  }

  async getEmployeeCalendar(employeeId: string, month: number, year: number) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      include: { shift: true },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 0));
    const daysInMonth = endDate.getUTCDate();

    const [attendances, leaves, holidays] = await Promise.all([
      this.prisma.attendance.findMany({
        where: { employeeId, date: { gte: startDate, lte: endDate } },
      }),
      this.prisma.leaveRequest.findMany({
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

    const attMap = new Map(
      attendances.map((a) => [a.date.toISOString().slice(0, 10), a]),
    );
    const holidaySet = new Set(
      holidays.map((h) => h.date.toISOString().slice(0, 10)),
    );

    const now = new Date();
    const todayStr = this.getDateOnly(now).toISOString().slice(0, 10);

    const calendar = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(Date.UTC(year, month - 1, day));
      const dateStr = d.toISOString().slice(0, 10);
      const dayOfWeek = d.getUTCDay();

      const att = attMap.get(dateStr);
      let status: string = 'UPCOMING';

      if (att) {
        status = att.status;
      } else if (holidaySet.has(dateStr)) {
        status = AttendanceStatus.HOLIDAY;
      } else if (employee.weeklyOffDays.includes(dayOfWeek)) {
        status = AttendanceStatus.WEEKLY_OFF;
      } else {
        const matchingLeave = leaves.find((l) => {
          const s = l.startDate.toISOString().slice(0, 10);
          const e = l.endDate.toISOString().slice(0, 10);
          return dateStr >= s && dateStr <= e;
        });

        if (matchingLeave) {
          status =
            matchingLeave.status === LeaveStatus.APPROVED
              ? AttendanceStatus.LEAVE_APPROVED
              : AttendanceStatus.LEAVE_PENDING;
        } else if (dateStr < todayStr) {
          status = AttendanceStatus.ABSENT;
        } else if (dateStr === todayStr) {
          // Only mark absent after shift end time
          if (employee.shift) {
            const shiftEnd = this.parseShiftTime(d, employee.shift.endTime);
            status = now > shiftEnd ? AttendanceStatus.ABSENT : 'NOT_CLOCKED_IN';
          } else {
            status = 'NOT_CLOCKED_IN';
          }
        }
      }

      calendar.push({
        date: dateStr,
        status,
        clockIn: att?.clockIn || null,
        clockOut: att?.clockOut || null,
        workingHours: att ? Number(att.workingHours) : 0,
        isLate: att?.isLate || false,
      });
    }

    return calendar;
  }

  async findAllAdmin(query: {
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
    if (query.departmentId) {
      where.employee = { departmentId: query.departmentId };
    }
    if (query.date) {
      where.date = new Date(query.date);
    } else if (query.startDate && query.endDate) {
      where.date = {
        gte: new Date(query.startDate),
        lte: new Date(query.endDate),
      };
    }

    return this.prisma.attendance.findMany({
      where,
      include: {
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
      orderBy: [{ date: 'desc' }, { clockIn: 'desc' }],
    });
  }

  async correctAttendance(
    id: string,
    adminId: string,
    data: {
      status?: AttendanceStatus;
      clockIn?: string;
      clockOut?: string;
      editReason: string;
    },
  ) {
    const existing = await this.prisma.attendance.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Attendance record not found');

    const clockIn = data.clockIn ? new Date(data.clockIn) : existing.clockIn;
    const clockOut = data.clockOut ? new Date(data.clockOut) : existing.clockOut;
    let workingHours = Number(existing.workingHours);

    if (clockIn && clockOut) {
      workingHours = Math.round(((clockOut.getTime() - clockIn.getTime()) / 3600000) * 100) / 100;
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.attendance.update({
        where: { id },
        data: {
          status: data.status ?? existing.status,
          clockIn,
          clockOut,
          workingHours,
          editedByAdminId: adminId,
          editReason: data.editReason,
        },
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'CORRECT_ATTENDANCE',
          entity: 'Attendance',
          entityId: id,
          oldValues: { status: existing.status, clockIn: existing.clockIn, clockOut: existing.clockOut },
          newValues: { status: updated.status, clockIn: updated.clockIn, clockOut: updated.clockOut, reason: data.editReason },
        },
      });

      return updated;
    });
  }
}
