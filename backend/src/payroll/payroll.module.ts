import { Module } from '@nestjs/common';
import { PayrollService } from './payroll.service';
import { PayrollController } from './payroll.controller';
import { PdfService } from './pdf.service';

@Module({
  providers: [PayrollService, PdfService],
  controllers: [PayrollController],
  exports: [PayrollService, PdfService],
})
export class PayrollModule {}
