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
import { EmploymentStatus, RoleType } from '@prisma/client';
import { EmployeesService } from './employees.service';
import {
  CreateEmployeeDto,
  UpdateEmployeeDto,
  UpdateSelfProfileDto,
} from './dto/employees.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('employees')
export class EmployeesController {
  constructor(private employeesService: EmployeesService) {}

  @Roles(RoleType.ADMIN)
  @Post()
  create(@Body() dto: CreateEmployeeDto, @CurrentUser() user: AuthUser) {
    return this.employeesService.create(dto, user.id);
  }

  @Roles(RoleType.ADMIN)
  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('departmentId') departmentId?: string,
    @Query('status') status?: EmploymentStatus,
    @Query('branchId') branchId?: string,
  ) {
    return this.employeesService.findAll({ search, departmentId, status, branchId });
  }

  @Roles(RoleType.EMPLOYEE)
  @Get('me/profile')
  getMyProfile(@CurrentUser() user: AuthUser) {
    return this.employeesService.findOne(user.id);
  }

  @Roles(RoleType.EMPLOYEE)
  @Patch('me/profile')
  updateMyProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateSelfProfileDto) {
    return this.employeesService.updateSelfProfile(user.id, dto);
  }

  @Roles(RoleType.ADMIN)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.employeesService.findOne(id);
  }

  @Roles(RoleType.ADMIN)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateEmployeeDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.employeesService.update(id, dto, user.id);
  }

  @Roles(RoleType.ADMIN)
  @Delete(':id')
  deactivate(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.employeesService.deactivate(id, user.id);
  }
}
