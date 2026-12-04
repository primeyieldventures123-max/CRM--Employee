import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { join } from 'path';
import { AppController } from './app.controller';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { EmployeesModule } from './employees/employees.module';
import { AttendanceModule } from './attendance/attendance.module';
import { LeavesModule } from './leaves/leaves.module';
import { PayrollModule } from './payroll/payroll.module';
import { ReportsModule } from './reports/reports.module';
import { SettingsModule } from './settings/settings.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath:
        process.env.NODE_ENV === 'production'
          ? [
              join(process.cwd(), '.env.production'),
              join(process.cwd(), 'backend', '.env.production'),
              join(__dirname, '..', '.env.production'),
              join(__dirname, '..', '..', '.env.production'),
              join(process.cwd(), '.env'),
            ]
          : [
              join(process.cwd(), '.env'),
              join(process.cwd(), 'backend', '.env'),
              join(__dirname, '..', '.env'),
              join(__dirname, '..', '..', '.env'),
            ],
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    PrismaModule,
    AuthModule,
    EmployeesModule,
    AttendanceModule,
    LeavesModule,
    PayrollModule,
    ReportsModule,
    SettingsModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
