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
import { LeaveStatus, RoleType } from '@prisma/client';
import { LeavesService } from './leaves.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('leaves')
export class LeavesController {
  constructor(private leavesService: LeavesService) {}

  @Get('types')
  getLeaveTypes() {
    return this.leavesService.getLeaveTypes();
  }

  @Roles(RoleType.ADMIN)
  @Post('types')
  createLeaveType(@Body() body: any) {
    return this.leavesService.createLeaveType(body);
  }

  @Roles(RoleType.ADMIN)
  @Post('policies')
  upsertPolicy(@Body() body: any) {
    return this.leavesService.upsertLeavePolicy(body);
  }

  @Get('holidays')
  getHolidays(@Query('branchId') branchId?: string) {
    return this.leavesService.getHolidays(branchId);
  }

  @Roles(RoleType.ADMIN)
  @Post('holidays')
  createHoliday(@Body() body: { name: string; date: string; branchId?: string }) {
    return this.leavesService.createHoliday(body);
  }

  @Roles(RoleType.EMPLOYEE)
  @Get('me/balance')
  getMyBalance(@CurrentUser() user: AuthUser, @Query('year') year?: string) {
    return this.leavesService.getEmployeeLeaveBalance(
      user.id,
      year ? Number(year) : undefined,
    );
  }

  @Roles(RoleType.EMPLOYEE)
  @Post('me/apply')
  applyLeave(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.leavesService.applyLeave(user.id, body);
  }

  @Roles(RoleType.EMPLOYEE)
  @Get('me/requests')
  getMyRequests(@CurrentUser() user: AuthUser) {
    return this.leavesService.getMyRequests(user.id);
  }

  @Roles(RoleType.EMPLOYEE)
  @Patch('me/requests/:id/cancel')
  cancelMyRequest(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.leavesService.cancelMyRequest(id, user.id);
  }

  @Roles(RoleType.ADMIN)
  @Get()
  findAllAdmin(
    @Query('status') status?: LeaveStatus,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.leavesService.findAllAdmin(status, departmentId);
  }

  @Roles(RoleType.ADMIN)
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

  @Roles(RoleType.ADMIN)
  @Patch(':id/review')
  reviewRequest(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() body: { decision: 'APPROVED' | 'REJECTED'; rejectionReason?: string },
  ) {
    return this.leavesService.reviewRequest(
      id,
      user.id,
      body.decision,
      body.rejectionReason,
    );
  }
}
