import { Injectable } from '@nestjs/common';
import * as PDFDocument from 'pdfkit';

@Injectable()
export class PdfService {
  private formatCurrency(amount: number | string): string {
    const num = Number(amount || 0);
    return `INR ${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  async generateSalarySlipPdf(data: {
    slipNumber: string;
    monthName: string;
    year: number;
    employeeName: string;
    employeeCode: string;
    department: string;
    designation: string;
    baseSalary: number;
    earnings: { name: string; amount: number }[];
    deductions: { name: string; amount: number }[];
    totalEarnings: number;
    totalDeductions: number;
    netSalary: number;
    totalAdvances: number;
    totalPaid: number;
    remainingAmount: number;
    status: string;
  }): Promise<Buffer> {
    return new Promise((resolve) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));

      const companyName = process.env.COMPANY_NAME || 'PrimeYield Supermarket';
      const companyAddress = process.env.COMPANY_ADDRESS || '123 Market Street, Bengaluru';

      // Header
      doc.fontSize(20).font('Helvetica-Bold').text(companyName, { align: 'center' });
      doc.fontSize(10).font('Helvetica').text(companyAddress, { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(14).font('Helvetica-Bold').text(`SALARY SLIP — ${data.monthName.toUpperCase()} ${data.year}`, { align: 'center' });
      doc.fontSize(9).font('Helvetica').text(`Slip No: ${data.slipNumber}`, { align: 'center' });
      doc.moveDown(1);

      // Employee Info Box
      doc.rect(40, doc.y, 515, 70).stroke('#CBD5E1');
      const infoY = doc.y + 10;
      doc.fontSize(10).font('Helvetica-Bold').text('Employee Name:', 50, infoY);
      doc.font('Helvetica').text(data.employeeName, 150, infoY);
      doc.font('Helvetica-Bold').text('Employee ID:', 320, infoY);
      doc.font('Helvetica').text(data.employeeCode, 410, infoY);

      doc.font('Helvetica-Bold').text('Department:', 50, infoY + 20);
      doc.font('Helvetica').text(data.department, 150, infoY + 20);
      doc.font('Helvetica-Bold').text('Designation:', 320, infoY + 20);
      doc.font('Helvetica').text(data.designation, 410, infoY + 20);

      doc.font('Helvetica-Bold').text('Payment Status:', 50, infoY + 40);
      doc.font('Helvetica').text(data.status, 150, infoY + 40);

      doc.y = infoY + 75;
      doc.moveDown(1);

      // Earnings & Deductions
      doc.fontSize(11).font('Helvetica-Bold').text('Salary Breakdown', 40);
      doc.moveDown(0.5);

      const addRow = (label: string, value: string, bold = false) => {
        const y = doc.y;
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10);
        doc.text(label, 50, y);
        doc.text(value, 350, y, { align: 'right', width: 195 });
        doc.moveDown(0.4);
      };

      addRow('Base Monthly Salary', this.formatCurrency(data.baseSalary), true);
      data.earnings.forEach((e) => addRow(`+ ${e.name}`, this.formatCurrency(e.amount)));
      addRow('Total Earnings', this.formatCurrency(data.totalEarnings), true);
      doc.moveDown(0.3);

      data.deductions.forEach((d) => addRow(`- ${d.name}`, this.formatCurrency(d.amount)));
      addRow('Total Deductions', this.formatCurrency(data.totalDeductions), true);
      doc.moveDown(0.5);

      doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke('#94A3B8');
      doc.moveDown(0.5);

      addRow('Net Salary (Base + Earnings - Deductions)', this.formatCurrency(data.netSalary), true);
      addRow('Less: Advance Payments', this.formatCurrency(data.totalAdvances));
      addRow('Less: Salary Already Paid', this.formatCurrency(data.totalPaid));
      doc.moveDown(0.3);
      addRow('Remaining Payable Balance', this.formatCurrency(data.remainingAmount), true);

      doc.moveDown(3);
      doc.fontSize(10).font('Helvetica').text('___________________________', 380);
      doc.text('Authorized Signatory', 410);

      doc.end();
    });
  }

  async generatePaymentReceiptPdf(data: {
    receiptNumber: string;
    transactionId: string;
    employeeName: string;
    employeeCode: string;
    amount: number;
    paymentMode: string;
    paymentDate: Date;
    description?: string | null;
    authorizedBy: string;
    typeLabel: string;
  }): Promise<Buffer> {
    return new Promise((resolve) => {
      const doc = new PDFDocument({ margin: 40, size: 'A5', layout: 'landscape' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));

      const companyName = process.env.COMPANY_NAME || 'PrimeYield Supermarket';

      doc.fontSize(18).font('Helvetica-Bold').text(companyName, { align: 'center' });
      doc.fontSize(12).font('Helvetica-Bold').text(`${data.typeLabel.toUpperCase()} RECEIPT`, { align: 'center' });
      doc.moveDown(0.5);

      doc.fontSize(10).font('Helvetica');
      doc.text(`Receipt No: ${data.receiptNumber}`, 40, doc.y);
      doc.text(`Date: ${new Date(data.paymentDate).toLocaleDateString('en-IN')}`, 380, doc.y - 12);
      doc.moveDown(1);

      doc.rect(40, doc.y, 515, 130).stroke('#CBD5E1');
      const y = doc.y + 12;
      doc.font('Helvetica-Bold').text('Employee Name:', 55, y);
      doc.font('Helvetica').text(`${data.employeeName} (${data.employeeCode})`, 180, y);

      doc.font('Helvetica-Bold').text('Transaction ID:', 55, y + 22);
      doc.font('Helvetica').text(data.transactionId, 180, y + 22);

      doc.font('Helvetica-Bold').text('Payment Mode:', 55, y + 44);
      doc.font('Helvetica').text(data.paymentMode, 180, y + 44);

      doc.font('Helvetica-Bold').text('Amount Paid:', 55, y + 66);
      doc.font('Helvetica-Bold').text(this.formatCurrency(data.amount), 180, y + 66);

      doc.font('Helvetica-Bold').text('Description:', 55, y + 88);
      doc.font('Helvetica').text(data.description || 'N/A', 180, y + 88);

      doc.y = y + 140;
      doc.fontSize(10).font('Helvetica').text(`Authorized By: ${data.authorizedBy}`, 40, doc.y);
      doc.text('Signature: ___________________', 360, doc.y);

      doc.end();
    });
  }
}
