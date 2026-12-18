import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { LeaveStatus } from '@prisma/client';
import { LeavesService } from './leaves.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('leaves')
export class LeavesController {
  constructor(private leavesService: LeavesService) {}

  @Get('types')
  getLeaveTypes() {
    return this.leavesService.getLeaveTypes();
  }

  @Post('types')
  createLeaveType(@Body() body: any) {
    return this.leavesService.createLeaveType(body);
  }

  @Post('policies')
  upsertPolicy(@Body() body: any) {
    return this.leavesService.upsertLeavePolicy(body);
  }

  @Get('holidays')
  getHolidays(@Query('branchId') branchId?: string) {
    return this.leavesService.getHolidays(branchId);
  }

  @Post('holidays')
  createHoliday(@Body() body: { name: string; date: string; branchId?: string }) {
    return this.leavesService.createHoliday(body);
  }

  @Post()
  createLeaveRecord(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.leavesService.createLeaveRecord(user.id, body);
  }

  @Get()
  findAll(
    @Query('status') status?: LeaveStatus,
    @Query('departmentId') departmentId?: string,
    @Query('employeeId') employeeId?: string,
  ) {
    return this.leavesService.findAll(status, departmentId, employeeId);
  }

  @Get('employee/:employeeId/balance')
  getEmployeeBalance(
    @Param('employeeId') employeeId: string,
    @Query('year') year?: string,
  ) {
    return this.leavesService.getEmployeeLeaveBalance(
      employeeId,
      year ? Number(year) : undefined,
    );
  }

  @Get('balance/:employeeId')
  getBalanceAlias(
    @Param('employeeId') employeeId: string,
    @Query('year') year?: string,
  ) {
    return this.leavesService.getEmployeeLeaveBalance(
      employeeId,
      year ? Number(year) : undefined,
    );
  }

  @Patch(':id/review')
  reviewRecord(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() body: { decision: 'APPROVED' | 'REJECTED'; rejectionReason?: string },
  ) {
    return this.leavesService.reviewRecord(
      id,
      user.id,
      body.decision,
      body.rejectionReason,
    );
  }

  @Delete(':id')
  deleteRecord(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.leavesService.deleteRecord(id, user.id);
  }
}
