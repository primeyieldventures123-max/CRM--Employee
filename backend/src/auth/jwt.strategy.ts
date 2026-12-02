import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/decorators/current-user.decorator';

export interface JwtPayload {
  sub: string;
  email: string;
  role: 'ADMIN' | 'EMPLOYEE';
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production',
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    if (payload.role === 'ADMIN') {
      const admin = await this.prisma.admin.findUnique({
        where: { id: payload.sub },
        select: { id: true, email: true, fullName: true, branchId: true, isActive: true },
      });
      if (!admin || !admin.isActive) {
        throw new UnauthorizedException('Admin account is inactive or not found');
      }
      return {
        id: admin.id,
        email: admin.email,
        role: 'ADMIN',
        branchId: admin.branchId,
        fullName: admin.fullName,
      };
    }

    const employee = await this.prisma.employee.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        branchId: true,
        employeeCode: true,
        status: true,
      },
    });
    if (!employee || employee.status === 'INACTIVE' || employee.status === 'TERMINATED') {
      throw new UnauthorizedException('Employee account is inactive or not found');
    }
    return {
      id: employee.id,
      email: employee.email,
      role: 'EMPLOYEE',
      branchId: employee.branchId,
      fullName: employee.fullName,
      employeeCode: employee.employeeCode,
    };
  }
}
