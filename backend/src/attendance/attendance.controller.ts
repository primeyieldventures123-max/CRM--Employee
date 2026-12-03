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
import { AttendanceStatus } from '@prisma/client';
import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('attendance')
export class AttendanceController {
  constructor(private attendanceService: AttendanceService) {}

  @Post()
  recordAttendance(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      employeeId: string;
      date: string;
      status: AttendanceStatus;
      shiftId?: string;
      clockIn?: string;
      clockOut?: string;
      breakMinutes?: number;
      remarks?: string;
    },
  ) {
    return this.attendanceService.recordAttendance(user.id, body);
  }

  @Post('bulk')
  bulkMarkAttendance(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      employeeIds: string[];
      date: string;
      status: AttendanceStatus;
      remarks?: string;
    },
  ) {
    return this.attendanceService.bulkMarkAttendance(user.id, body);
  }

  @Get()
  findAll(
    @Query('employeeId') employeeId?: string,
    @Query('departmentId') departmentId?: string,
    @Query('status') status?: AttendanceStatus,
    @Query('date') date?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.attendanceService.findAll({
      employeeId,
      departmentId,
      status,
      date,
      startDate,
      endDate,
    });
  }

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

  @Patch(':id/correct')
  correctAttendance(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      status?: AttendanceStatus;
      clockIn?: string;
      clockOut?: string;
      breakMinutes?: number;
      remarks?: string;
      reason: string;
    },
  ) {
    return this.attendanceService.correctAttendance(id, user.id, body);
  }
}
