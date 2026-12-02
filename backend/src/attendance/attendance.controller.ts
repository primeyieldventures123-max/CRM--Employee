import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AttendanceStatus, RoleType } from '@prisma/client';
import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('attendance')
export class AttendanceController {
  constructor(private attendanceService: AttendanceService) {}

  @Roles(RoleType.EMPLOYEE)
  @Post('clock-in')
  clockIn(@CurrentUser() user: AuthUser) {
    return this.attendanceService.clockIn(user.id);
  }

  @Roles(RoleType.EMPLOYEE)
  @Post('clock-out')
  clockOut(@CurrentUser() user: AuthUser) {
    return this.attendanceService.clockOut(user.id);
  }

  @Roles(RoleType.EMPLOYEE)
  @Get('me/today')
  getToday(@CurrentUser() user: AuthUser) {
    return this.attendanceService.getTodayStatus(user.id);
  }

  @Roles(RoleType.EMPLOYEE)
  @Get('me/history')
  getMyHistory(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
    @Query('year') year?: string,
  ) {
    return this.attendanceService.getMyHistory(
      user.id,
      month ? Number(month) : undefined,
      year ? Number(year) : undefined,
    );
  }

  @Roles(RoleType.EMPLOYEE)
  @Get('me/calendar')
  getMyCalendar(
    @CurrentUser() user: AuthUser,
    @Query('month') month: string,
    @Query('year') year: string,
  ) {
    const now = new Date();
    return this.attendanceService.getEmployeeCalendar(
      user.id,
      month ? Number(month) : now.getMonth() + 1,
      year ? Number(year) : now.getFullYear(),
    );
  }

  @Roles(RoleType.ADMIN)
  @Get()
  findAllAdmin(
    @Query('employeeId') employeeId?: string,
    @Query('departmentId') departmentId?: string,
    @Query('status') status?: AttendanceStatus,
    @Query('date') date?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.attendanceService.findAllAdmin({
      employeeId,
      departmentId,
      status,
      date,
      startDate,
      endDate,
    });
  }

  @Roles(RoleType.ADMIN)
  @Get('employee/:employeeId/calendar')
  getEmployeeCalendar(
    @Param('employeeId') employeeId: string,
    @Query('month') month: string,
    @Query('year') year: string,
  ) {
    const now = new Date();
    return this.attendanceService.getEmployeeCalendar(
      employeeId,
      month ? Number(month) : now.getMonth() + 1,
      year ? Number(year) : now.getFullYear(),
    );
  }

  @Roles(RoleType.ADMIN)
  @Patch(':id/correct')
  correctAttendance(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      status?: AttendanceStatus;
      clockIn?: string;
      clockOut?: string;
      editReason: string;
    },
  ) {
    return this.attendanceService.correctAttendance(id, user.id, body);
  }
}
