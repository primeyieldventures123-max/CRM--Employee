import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EmploymentStatus } from '@prisma/client';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto/employees.dto';

type UploadFolder = 'profile-photo' | 'gov-id' | 'bank-passbook';

@Injectable()
export class EmployeesService {
  private supabase: SupabaseClient | null = null;
  private storageBucket = process.env.SUPABASE_STORAGE_BUCKET || 'Sangamam-staff-documents';

  constructor(private prisma: PrismaService) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (url && key) {
      this.supabase = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
  }

  private sanitizeName(name: string): string {
    return (
      name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'staff'
    );
  }

  private async removeExistingUpload(existingUrl?: string | null) {
    if (!existingUrl) return;

    if (this.supabase && existingUrl.includes(`/object/public/${this.storageBucket}/`)) {
      const objectPath = existingUrl.split(`/object/public/${this.storageBucket}/`)[1];
      if (objectPath) {
        await this.supabase.storage
          .from(this.storageBucket)
          .remove([decodeURIComponent(objectPath)])
          .catch(() => undefined);
      }
      return;
    }

    if (!existingUrl.startsWith('/uploads/')) return;
    const filePath = path.join(process.cwd(), existingUrl.replace(/^\//, ''));
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      // Ignore cleanup errors
    }
  }

  private async persistUpload(
    value: string | undefined,
    folder: UploadFolder,
    employeeName: string,
    previousUrl?: string | null,
  ): Promise<string | undefined> {
    if (value === undefined) return undefined;
    if (value === '') {
      await this.removeExistingUpload(previousUrl);
      return '';
    }
    const match = value.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return value;

    const rawExt = match[1].toLowerCase();
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt.replace(/[^a-z0-9]/g, '') || 'png';
    const contentType = `image/${rawExt === 'jpg' ? 'jpeg' : rawExt}`;
    const buffer = Buffer.from(match[2], 'base64');
    const filename = `${this.sanitizeName(employeeName)}-${Date.now()}.${ext}`;
    const objectPath = `${folder}/${filename}`;

    if (this.supabase) {
      const { error } = await this.supabase.storage
        .from(this.storageBucket)
        .upload(objectPath, buffer, { contentType, upsert: true });

      if (error) {
        throw new BadRequestException(`Storage upload failed: ${error.message}`);
      }

      await this.removeExistingUpload(previousUrl);
      const { data } = this.supabase.storage
        .from(this.storageBucket)
        .getPublicUrl(objectPath);
      return data.publicUrl;
    }

    const dir = path.join(process.cwd(), 'uploads', folder);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), buffer);

    await this.removeExistingUpload(previousUrl);
    return `/uploads/${folder}/${filename}`;
  }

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
    const profilePhotoUrl = await this.persistUpload(
      dto.profilePhotoUrl,
      'profile-photo',
      dto.fullName,
    );
    const govIdPhotoUrl = await this.persistUpload(
      dto.govIdPhotoUrl,
      'gov-id',
      dto.fullName,
    );
    const bankPassbookUrl = await this.persistUpload(
      dto.bankPassbookUrl,
      'bank-passbook',
      dto.fullName,
    );

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.employee.create({
        data: {
          employeeCode,
          email: dto.email ? dto.email.toLowerCase() : null,
          fullName: dto.fullName,
          phone: dto.phone,
          alternatePhone: dto.alternatePhone,
          address: dto.address,
          dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
          gender: dto.gender,
          bloodGroup: dto.bloodGroup,
          maritalStatus: dto.maritalStatus,
          govIdNumber: dto.govIdNumber,
          govIdPhotoUrl,
          profilePhotoUrl,
          bankPassbookUrl,
          paymentMethod: dto.paymentMethod || 'BANK_ACCOUNT',
          bankAccountNumber: dto.bankAccountNumber,
          bankIfsc: dto.bankIfsc,
          upiId: dto.upiId,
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
          employeeName: created.fullName,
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
        salaryStructure: {
          include: { components: true },
        },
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

    const { baseSalary, dateOfBirth, joiningDate, ...empData } = dto;
    const effectiveName = dto.fullName || existing.fullName;

    const profilePhotoUrl = await this.persistUpload(
      dto.profilePhotoUrl,
      'profile-photo',
      effectiveName,
      existing.profilePhotoUrl,
    );
    const govIdPhotoUrl = await this.persistUpload(
      dto.govIdPhotoUrl,
      'gov-id',
      effectiveName,
      existing.govIdPhotoUrl,
    );
    const bankPassbookUrl = await this.persistUpload(
      dto.bankPassbookUrl,
      'bank-passbook',
      effectiveName,
      existing.bankPassbookUrl,
    );

    return this.prisma.$transaction(async (tx) => {
      const emp = await tx.employee.update({
        where: { id },
        data: {
          ...empData,
          ...(profilePhotoUrl !== undefined ? { profilePhotoUrl } : {}),
          ...(govIdPhotoUrl !== undefined ? { govIdPhotoUrl } : {}),
          ...(bankPassbookUrl !== undefined ? { bankPassbookUrl } : {}),
          ...(dateOfBirth ? { dateOfBirth: new Date(dateOfBirth) } : {}),
          ...(joiningDate ? { joiningDate: new Date(joiningDate) } : {}),
        },
        include: { department: true, branch: true, shift: true, salaryStructure: true },
      });

      if (baseSalary !== undefined || dto.fullName !== undefined) {
        const existingStructure = await tx.salaryStructure.findUnique({
          where: { employeeId: id },
        });
        if (existingStructure) {
          await tx.salaryStructure.update({
            where: { employeeId: id },
            data: {
              ...(baseSalary !== undefined ? { baseSalary } : {}),
              employeeName: emp.fullName,
            },
          });
        } else if (baseSalary !== undefined) {
          await tx.salaryStructure.create({
            data: {
              employeeId: id,
              employeeName: emp.fullName,
              baseSalary,
            },
          });
        }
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

  async remove(id: string, adminId: string) {
    const existing = await this.prisma.employee.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Employee not found');

    await Promise.all([
      this.removeExistingUpload(existing.profilePhotoUrl),
      this.removeExistingUpload(existing.govIdPhotoUrl),
      this.removeExistingUpload(existing.bankPassbookUrl),
    ]);

    return this.prisma.$transaction(async (tx) => {
      await tx.employee.delete({ where: { id } });

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'DELETE_EMPLOYEE',
          entity: 'Employee',
          entityId: id,
          oldValues: {
            employeeCode: existing.employeeCode,
            fullName: existing.fullName,
          },
        },
      });

      return { deleted: true, id };
    });
  }
}
