import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LeaveStatus } from '@prisma/client';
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
    requiresDocument?: boolean;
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
          requiresDocument: data.requiresDocument ?? false,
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
      update: {
        annualQuota: data.annualQuota,
        maxCarryForward: data.maxCarryForward,
      },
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
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    const policies = await this.prisma.leavePolicy.findMany({
      where: { employeeCategory: employee.category, year: y },
      include: { leaveType: true },
    });

    const requests = await this.prisma.leaveRequest.findMany({
      where: {
        employeeId,
        startDate: {
          gte: new Date(Date.UTC(y, 0, 1)),
          lte: new Date(Date.UTC(y, 11, 31)),
        },
        status: { in: [LeaveStatus.APPROVED, LeaveStatus.PENDING] },
      },
    });

    return policies.map((p) => {
      const used = requests
        .filter((r) => r.leaveTypeId === p.leaveTypeId && r.status === LeaveStatus.APPROVED)
        .reduce((sum, r) => sum + Number(r.totalDays), 0);
      const pending = requests
        .filter((r) => r.leaveTypeId === p.leaveTypeId && r.status === LeaveStatus.PENDING)
        .reduce((sum, r) => sum + Number(r.totalDays), 0);

      return {
        leaveTypeId: p.leaveTypeId,
        leaveTypeName: p.leaveType.name,
        code: p.leaveType.code,
        isPaid: p.leaveType.isPaid,
        annualQuota: p.annualQuota,
        used,
        pending,
        remaining: Math.max(0, p.annualQuota - used),
      };
    });
  }

  async applyLeave(
    employeeId: string,
    data: {
      leaveTypeId: string;
      startDate: string;
      endDate: string;
      reason: string;
      documentUrl?: string;
    },
  ) {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (end < start) {
      throw new BadRequestException('End date cannot be before start date');
    }

    const totalDays =
      Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    const overlapping = await this.prisma.leaveRequest.findFirst({
      where: {
        employeeId,
        status: { in: [LeaveStatus.PENDING, LeaveStatus.APPROVED] },
        startDate: { lte: end },
        endDate: { gte: start },
      },
    });
    if (overlapping) {
      throw new BadRequestException('You already have a leave request for these dates');
    }

    return this.prisma.leaveRequest.create({
      data: {
        employeeId,
        leaveTypeId: data.leaveTypeId,
        startDate: start,
        endDate: end,
        totalDays,
        reason: data.reason,
        documentUrl: data.documentUrl,
        status: LeaveStatus.PENDING,
      },
      include: { leaveType: true },
    });
  }

  async getMyRequests(employeeId: string) {
    return this.prisma.leaveRequest.findMany({
      where: { employeeId },
      include: { leaveType: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async cancelMyRequest(id: string, employeeId: string) {
    const req = await this.prisma.leaveRequest.findUnique({ where: { id } });
    if (!req || req.employeeId !== employeeId) {
      throw new NotFoundException('Leave request not found');
    }
    if (req.status !== LeaveStatus.PENDING) {
      throw new BadRequestException('Only pending leave requests can be cancelled');
    }
    return this.prisma.leaveRequest.update({
      where: { id },
      data: { status: LeaveStatus.CANCELLED },
    });
  }

  async findAllAdmin(status?: LeaveStatus, departmentId?: string) {
    const where: any = {};
    if (status) where.status = status;
    if (departmentId) where.employee = { departmentId };

    return this.prisma.leaveRequest.findMany({
      where,
      include: {
        leaveType: true,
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
      orderBy: { createdAt: 'desc' },
    });
  }

  async reviewRequest(
    id: string,
    adminId: string,
    decision: 'APPROVED' | 'REJECTED',
    rejectionReason?: string,
  ) {
    const req = await this.prisma.leaveRequest.findUnique({ where: { id } });
    if (!req) throw new NotFoundException('Leave request not found');
    if (req.status !== LeaveStatus.PENDING) {
      throw new BadRequestException('Only pending requests can be reviewed');
    }
    if (decision === 'REJECTED' && !rejectionReason) {
      throw new BadRequestException('Rejection reason is required');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.leaveRequest.update({
        where: { id },
        data: {
          status: decision === 'APPROVED' ? LeaveStatus.APPROVED : LeaveStatus.REJECTED,
          reviewedByAdminId: adminId,
          rejectionReason: decision === 'REJECTED' ? rejectionReason : null,
          reviewedAt: new Date(),
        },
        include: { leaveType: true, employee: true },
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: decision === 'APPROVED' ? 'APPROVE_LEAVE' : 'REJECT_LEAVE',
          entity: 'LeaveRequest',
          entityId: id,
          newValues: { decision, rejectionReason },
        },
      });

      return updated;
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
