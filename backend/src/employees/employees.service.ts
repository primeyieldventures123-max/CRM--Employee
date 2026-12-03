import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EmploymentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto/employees.dto';

@Injectable()
export class EmployeesService {
  constructor(private prisma: PrismaService) {}

  private async generateEmployeeCode(): Promise<string> {
    const count = await this.prisma.employee.count();
    let nextNum = count + 1;
    while (true) {
      const code = `EMP-${String(nextNum).padStart(4, '0')}`;
      const existing = await this.prisma.employee.findUnique({
        where: { employeeCode: code },
        select: { id: true },
      });
      if (!existing) return code;
      nextNum++;
    }
  }

  async create(dto: CreateEmployeeDto, adminId: string) {
    if (dto.email) {
      const existingEmail = await this.prisma.employee.findUnique({
        where: { email: dto.email.toLowerCase() },
      });
      if (existingEmail) {
        throw new BadRequestException('An employee with this email already exists');
      }
    }

    const employeeCode = await this.generateEmployeeCode();

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.employee.create({
        data: {
          employeeCode,
          email: dto.email ? dto.email.toLowerCase() : null,
          fullName: dto.fullName,
          phone: dto.phone,
          address: dto.address,
          dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
          bloodGroup: dto.bloodGroup,
          maritalStatus: dto.maritalStatus,
          govIdNumber: dto.govIdNumber,
          govIdPhotoUrl: dto.govIdPhotoUrl,
          emergencyContactName: dto.emergencyContactName,
          emergencyContactPhone: dto.emergencyContactPhone,
          designation: dto.designation,
          category: dto.category || 'FULL_TIME',
          joiningDate: new Date(dto.joiningDate),
          status: EmploymentStatus.ACTIVE,
          branchId: dto.branchId,
          departmentId: dto.departmentId,
          shiftId: dto.shiftId || null,
          weeklyOffDays: dto.weeklyOffDays ?? [0],
        },
        include: { department: true, branch: true, shift: true },
      });

      await tx.salaryStructure.create({
        data: {
          employeeId: created.id,
          baseSalary: dto.baseSalary,
        },
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'CREATE_EMPLOYEE',
          entity: 'Employee',
          entityId: created.id,
          newValues: { employeeCode, fullName: created.fullName },
        },
      });

      return created;
    });
  }

  async findAll(query: {
    search?: string;
    departmentId?: string;
    status?: EmploymentStatus;
    branchId?: string;
  }) {
    const where: any = {};
    if (query.branchId) where.branchId = query.branchId;
    if (query.departmentId) where.departmentId = query.departmentId;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { employeeCode: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { designation: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.employee.findMany({
      where,
      include: {
        department: true,
        branch: true,
        shift: true,
        salaryStructure: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      include: {
        department: true,
        branch: true,
        shift: true,
        salaryStructure: { include: { components: true } },
        attendances: { orderBy: { date: 'desc' }, take: 30 },
        leaveRecords: {
          include: { leaveType: true },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        payrolls: { orderBy: [{ year: 'desc' }, { month: 'desc' }], take: 12 },
        advancePayments: { orderBy: { paymentDate: 'desc' }, take: 20 },
        dailyBatas: { orderBy: { date: 'desc' }, take: 20 },
      },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    return employee;
  }

  async update(id: string, dto: UpdateEmployeeDto, adminId: string) {
    const existing = await this.prisma.employee.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Employee not found');

    const { baseSalary, ...empData } = dto;

    return this.prisma.$transaction(async (tx) => {
      const emp = await tx.employee.update({
        where: { id },
        data: empData,
        include: { department: true, branch: true, shift: true, salaryStructure: true },
      });

      if (baseSalary !== undefined) {
        await tx.salaryStructure.upsert({
          where: { employeeId: id },
          update: { baseSalary },
          create: { employeeId: id, baseSalary },
        });
      }

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'UPDATE_EMPLOYEE',
          entity: 'Employee',
          entityId: id,
          newValues: dto as any,
        },
      });

      return emp;
    });
  }

  async deactivate(id: string, adminId: string) {
    const existing = await this.prisma.employee.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Employee not found');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.employee.update({
        where: { id },
        data: { status: EmploymentStatus.INACTIVE },
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'DEACTIVATE_EMPLOYEE',
          entity: 'Employee',
          entityId: id,
        },
      });

      return updated;
    });
  }
}
