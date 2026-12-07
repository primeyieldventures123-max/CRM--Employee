import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttendanceStatus, LeaveStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LeavesService {
  constructor(private prisma: PrismaService) {}

  async getLeaveTypes() {
    return this.prisma.leaveType.findMany({
      include: { policies: true },
      orderBy: { name: 'asc' },
    });
  }

  async createLeaveType(data: {
    name: string;
    code: string;
    isPaid: boolean;
    description?: string;
    annualQuota?: number;
    maxCarryForward?: number;
    employeeCategory?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const lt = await tx.leaveType.create({
        data: {
          name: data.name,
          code: data.code.toUpperCase(),
          isPaid: data.isPaid,
          description: data.description,
        },
      });

      if (data.annualQuota !== undefined) {
        await tx.leavePolicy.create({
          data: {
            leaveTypeId: lt.id,
            employeeCategory: data.employeeCategory || 'FULL_TIME',
            annualQuota: data.annualQuota,
            maxCarryForward: data.maxCarryForward ?? 0,
            year: new Date().getFullYear(),
          },
        });
      }
      return lt;
    });
  }

  async upsertLeavePolicy(data: {
    leaveTypeId: string;
    employeeCategory: string;
    annualQuota: number;
    maxCarryForward: number;
    year?: number;
  }) {
    const year = data.year || new Date().getFullYear();
    return this.prisma.leavePolicy.upsert({
      where: {
        leaveTypeId_employeeCategory_year: {
          leaveTypeId: data.leaveTypeId,
          employeeCategory: data.employeeCategory,
          year,
        },
      },
      update: { annualQuota: data.annualQuota, maxCarryForward: data.maxCarryForward },
      create: {
        leaveTypeId: data.leaveTypeId,
        employeeCategory: data.employeeCategory,
        annualQuota: data.annualQuota,
        maxCarryForward: data.maxCarryForward,
        year,
      },
    });
  }

  async getEmployeeLeaveBalance(employeeId: string, year?: number) {
    const y = year || new Date().getFullYear();
    const employee = await this.prisma.employee.findUnique({ where: { id: employeeId } });
    if (!employee) throw new NotFoundException('Employee not found');

    const policies = await this.prisma.leavePolicy.findMany({
      where: { employeeCategory: employee.category, year: y },
      include: { leaveType: true },
    });

    const records = await this.prisma.leaveRecord.findMany({
      where: {
        employeeId,
        startDate: { gte: new Date(Date.UTC(y, 0, 1)), lte: new Date(Date.UTC(y, 11, 31)) },
        status: LeaveStatus.APPROVED,
      },
    });

    return policies.map((p) => {
      const used = records
        .filter((r) => r.leaveTypeId === p.leaveTypeId)
        .reduce((sum, r) => sum + Number(r.totalDays), 0);

      return {
        leaveTypeId: p.leaveTypeId,
        leaveTypeName: p.leaveType.name,
        code: p.leaveType.code,
        isPaid: p.leaveType.isPaid,
        annualQuota: p.annualQuota,
        used,
        remaining: Math.max(0, p.annualQuota - used),
      };
    });
  }

  async createLeaveRecord(
    adminId: string,
    data: {
      employeeId: string;
      leaveTypeId: string;
      startDate: string;
      endDate: string;
      isPaid?: boolean;
      reason: string;
      status?: LeaveStatus;
    },
  ) {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (end < start) {
      throw new BadRequestException('End date cannot be before start date');
    }

    const totalDays =
      Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    const leaveType = await this.prisma.leaveType.findUnique({
      where: { id: data.leaveTypeId },
    });
    if (!leaveType) throw new NotFoundException('Leave type not found');

    return this.prisma.$transaction(async (tx) => {
      const record = await tx.leaveRecord.create({
        data: {
          employeeId: data.employeeId,
          leaveTypeId: data.leaveTypeId,
          startDate: start,
          endDate: end,
          totalDays,
          isPaid: data.isPaid ?? leaveType.isPaid,
          reason: data.reason,
          status: data.status ?? LeaveStatus.APPROVED,
          recordedByAdminId: adminId,
        },
        include: { leaveType: true, employee: { select: { fullName: true, employeeCode: true } } },
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'CREATE_LEAVE_RECORD',
          entity: 'LeaveRecord',
          entityId: record.id,
          newValues: { employeeId: data.employeeId, startDate: data.startDate, endDate: data.endDate },
        },
      });

      return record;
    });
  }

  async findAll(status?: LeaveStatus, departmentId?: string, employeeId?: string) {
    const where: any = {};
    if (status) where.status = status;
    if (employeeId) where.employeeId = employeeId;
    if (departmentId) where.employee = { departmentId };

    return this.prisma.leaveRecord.findMany({
      where,
      include: {
        leaveType: true,
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            profilePhotoUrl: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async reviewRecord(
    id: string,
    adminId: string,
    decision: 'APPROVED' | 'REJECTED',
    rejectionReason?: string,
  ) {
    const req = await this.prisma.leaveRecord.findUnique({ where: { id } });
    if (!req) throw new NotFoundException('Leave record not found');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.leaveRecord.update({
        where: { id },
        data: {
          status: decision === 'APPROVED' ? LeaveStatus.APPROVED : LeaveStatus.REJECTED,
          rejectionReason: decision === 'REJECTED' ? rejectionReason : null,
        },
      });

      if (decision === 'APPROVED') {
        const cur = new Date(
          Date.UTC(
            req.startDate.getUTCFullYear(),
            req.startDate.getUTCMonth(),
            req.startDate.getUTCDate(),
          ),
        );
        const end = new Date(
          Date.UTC(
            req.endDate.getUTCFullYear(),
            req.endDate.getUTCMonth(),
            req.endDate.getUTCDate(),
          ),
        );
        let guard = 0;
        while (cur <= end && guard < 90) {
          const dayDate = new Date(cur);
          await tx.attendance.upsert({
            where: {
              employeeId_date: {
                employeeId: req.employeeId,
                date: dayDate,
              },
            },
            create: {
              employeeId: req.employeeId,
              date: dayDate,
              status: AttendanceStatus.LEAVE,
              remarks: req.reason || 'Approved leave',
            },
            update: {
              status: AttendanceStatus.LEAVE,
            },
          });
          cur.setUTCDate(cur.getUTCDate() + 1);
          guard += 1;
        }
      }

      await tx.auditLog.create({
        data: {
          adminId,
          action: decision === 'APPROVED' ? 'APPROVE_LEAVE' : 'REJECT_LEAVE',
          entity: 'LeaveRecord',
          entityId: id,
          newValues: { decision, rejectionReason },
        },
      });

      return updated;
    });
  }

  async deleteRecord(id: string, adminId: string) {
    const req = await this.prisma.leaveRecord.findUnique({ where: { id } });
    if (!req) throw new NotFoundException('Leave record not found');

    return this.prisma.$transaction(async (tx) => {
      await tx.leaveRecord.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          adminId,
          action: 'DELETE_LEAVE_RECORD',
          entity: 'LeaveRecord',
          entityId: id,
          oldValues: { employeeId: req.employeeId, startDate: req.startDate, endDate: req.endDate },
        },
      });
      return { deleted: true };
    });
  }

  async getHolidays(branchId?: string) {
    return this.prisma.holiday.findMany({
      where: branchId ? { OR: [{ branchId }, { branchId: null }] } : {},
      orderBy: { date: 'asc' },
    });
  }

  async createHoliday(data: { name: string; date: string; branchId?: string }) {
    return this.prisma.holiday.create({
      data: {
        name: data.name,
        date: new Date(data.date),
        branchId: data.branchId || null,
      },
    });
  }
}
