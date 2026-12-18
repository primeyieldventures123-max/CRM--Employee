import { Injectable } from '@nestjs/common';
import * as PDFDocument from 'pdfkit';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class PdfService {
  private getFonts(): { regular: string; bold: string; hasRupee: boolean } {
    const regPath = path.join(process.cwd(), 'assets', 'fonts', 'regular.ttf');
    const boldPath = path.join(process.cwd(), 'assets', 'fonts', 'bold.ttf');
    if (fs.existsSync(regPath) && fs.existsSync(boldPath)) {
      return { regular: regPath, bold: boldPath, hasRupee: true };
    }
    return { regular: 'Helvetica', bold: 'Helvetica-Bold', hasRupee: false };
  }

  private formatCurrency(amount: number | string, hasRupee = true): string {
    const num = Number(amount || 0);
    const formatted = num.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return hasRupee ? `₹${formatted}` : `INR ${formatted}`;
  }

  async generateSalarySlipPdf(data: {
    slipNumber: string;
    monthName: string;
    year: number;
    payPeriod?: string;
    companyAddress?: string;
    employeeName: string;
    employeeCode: string;
    department: string;
    designation: string;
    baseSalary: number;
    earnings: { name: string; amount: number }[];
    deductions: { name: string; amount: number }[];
    overtimePay?: number;
    totalDailyBata?: number;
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

      const fonts = this.getFonts();
      if (fonts.hasRupee) {
        doc.registerFont('AppRegular', fonts.regular);
        doc.registerFont('AppBold', fonts.bold);
      }
      const regularFont = fonts.hasRupee ? 'AppRegular' : 'Helvetica';
      const boldFont = fonts.hasRupee ? 'AppBold' : 'Helvetica-Bold';

      const indigo = '#3832B8';
      const darkText = '#0F172A';
      const mutedText = '#64748B';
      const softLavender = '#F5F4FB';
      const dividerColor = '#E2E8F0';
      const pageLeft = 40;
      const contentWidth = 515;

      const companyName = process.env.COMPANY_NAME || 'Sangamam Supermarket';
      const companyAddress =
        data.companyAddress ||
        process.env.COMPANY_ADDRESS ||
        '123 Market Street, Chennai, Tamil Nadu 600001';

      // Top Indigo Accent Stripe
      doc.rect(0, 0, doc.page.width, 5).fill(indigo);

      // Header: Logo + Company Info (Left) & SALARY SLIP / Month / Slip no (Right)
      const headerY = 34;
      const logoCandidates = [
        path.join(process.cwd(), 'assets', 'Sangamam-logo.png'),
        path.join(process.cwd(), '..', 'frontend', 'public', 'Sangamam-logo.png'),
      ];
      const logoPath = logoCandidates.find((p) => fs.existsSync(p));

      if (logoPath) {
        doc.save();
        doc.roundedRect(pageLeft, headerY, 44, 44, 10).clip();
        doc.image(logoPath, pageLeft, headerY, { width: 44, height: 44 });
        doc.restore();
      } else {
        doc.roundedRect(pageLeft, headerY, 44, 44, 10).fill(indigo);
        doc
          .fillColor('#FFFFFF')
          .font(boldFont)
          .fontSize(20)
          .text(companyName.charAt(0).toUpperCase(), pageLeft, headerY + 10, {
            width: 44,
            align: 'center',
          });
      }

      doc
        .fillColor(darkText)
        .font(boldFont)
        .fontSize(15)
        .text(companyName, pageLeft + 56, headerY + 2, { width: 250 });
      doc
        .fillColor(mutedText)
        .font(regularFont)
        .fontSize(8.5)
        .text(companyAddress, pageLeft + 56, headerY + 22, { width: 240, lineGap: 2 });

      // Right Header
      doc
        .fillColor(indigo)
        .font(boldFont)
        .fontSize(9)
        .text('SALARY SLIP', pageLeft + 305, headerY, {
          width: 210,
          align: 'right',
        });
      doc
        .fillColor(darkText)
        .font(boldFont)
        .fontSize(16)
        .text(`${data.monthName} ${data.year}`, pageLeft + 305, headerY + 14, {
          width: 210,
          align: 'right',
        });
      doc
        .fillColor(mutedText)
        .font(regularFont)
        .fontSize(8.5)
        .text(`Slip no. ${data.slipNumber}`, pageLeft + 305, headerY + 38, {
          width: 210,
          align: 'right',
        });

      // Employee Info Rounded Card
      const cardY = headerY + 68;
      const cardHeight = 128;
      doc.roundedRect(pageLeft, cardY, contentWidth, cardHeight, 14).fill(softLavender);

      const col1X = pageLeft + 22;
      const col2X = pageLeft + 290;

      const drawInfoField = (label: string, value: string, x: number, y: number) => {
        doc.fillColor(mutedText).font(regularFont).fontSize(8.5).text(label, x, y);
        doc.fillColor(darkText).font(boldFont).fontSize(10.5).text(value, x, y + 13, {
          width: 210,
        });
      };

      drawInfoField('Employee name', data.employeeName, col1X, cardY + 16);
      drawInfoField('Employee ID', data.employeeCode, col2X, cardY + 16);
      drawInfoField('Department', data.department, col1X, cardY + 52);
      drawInfoField('Designation', data.designation, col2X, cardY + 52);
      drawInfoField(
        'Pay period',
        data.payPeriod || `${data.monthName} ${data.year}`,
        col1X,
        cardY + 88,
      );

      // Payment Status Pill
      doc
        .fillColor(mutedText)
        .font(regularFont)
        .fontSize(8.5)
        .text('Payment status', col2X, cardY + 88);

      const isPaid = data.remainingAmount <= 0 && data.netSalary > 0;
      const isPartial = !isPaid && data.totalPaid > 0;
      const statusLabel = isPaid ? 'Paid' : isPartial ? 'Partially paid' : 'Unpaid';
      const pillBg = isPaid ? '#DCFCE7' : isPartial ? '#E0F2FE' : '#FEF3C7';
      const pillText = isPaid ? '#15803D' : isPartial ? '#0369A1' : '#92400E';

      doc.roundedRect(col2X, cardY + 102, 74, 18, 9).fill(pillBg);
      doc
        .fillColor(pillText)
        .font(boldFont)
        .fontSize(8.5)
        .text(statusLabel, col2X, cardY + 105.5, { width: 74, align: 'center' });

      // Earnings & Deductions Breakdown
      let cursorY = cardY + cardHeight + 24;

      const drawLineRow = (
        label: string,
        value: string,
        options: { bold?: boolean; color?: string; divider?: boolean } = {},
      ) => {
        const font = options.bold ? boldFont : regularFont;
        doc
          .fillColor(options.color || darkText)
          .font(font)
          .fontSize(10.5)
          .text(label, pageLeft + 4, cursorY, { width: 320 });
        doc
          .fillColor(options.color || darkText)
          .font(font)
          .fontSize(10.5)
          .text(value, pageLeft + 320, cursorY, { width: 191, align: 'right' });
        cursorY += 20;

        if (options.divider) {
          doc
            .moveTo(pageLeft + 4, cursorY - 4)
            .lineTo(pageLeft + contentWidth - 4, cursorY - 4)
            .lineWidth(0.75)
            .strokeColor(dividerColor)
            .stroke();
          cursorY += 6;
        }
      };

      // EARNINGS Section
      doc
        .fillColor(indigo)
        .font(boldFont)
        .fontSize(9)
        .text('EARNINGS', pageLeft + 4, cursorY);
      cursorY += 18;

      const extraEarnings = [
        ...data.earnings,
        ...(data.overtimePay && data.overtimePay > 0
          ? [{ name: 'Overtime pay', amount: data.overtimePay }]
          : []),
        ...(data.totalDailyBata && data.totalDailyBata > 0
          ? [{ name: 'Daily bata', amount: data.totalDailyBata }]
          : []),
      ];

      const computedTotalEarnings =
        Number(data.baseSalary || 0) +
        extraEarnings.reduce((sum, item) => sum + Number(item.amount || 0), 0);

      drawLineRow(
        'Base monthly salary',
        this.formatCurrency(data.baseSalary, fonts.hasRupee),
        { divider: true },
      );
      extraEarnings.forEach((e) => {
        drawLineRow(e.name, this.formatCurrency(e.amount, fonts.hasRupee), {
          divider: true,
        });
      });
      drawLineRow(
        'Total earnings',
        this.formatCurrency(computedTotalEarnings, fonts.hasRupee),
        { bold: true },
      );

      cursorY += 12;

      // DEDUCTIONS Section
      doc
        .fillColor(indigo)
        .font(boldFont)
        .fontSize(9)
        .text('DEDUCTIONS', pageLeft + 4, cursorY);
      cursorY += 18;

      if (data.deductions.length === 0) {
        drawLineRow('No deductions', this.formatCurrency(0, fonts.hasRupee), {
          color: mutedText,
          divider: true,
        });
      } else {
        data.deductions.forEach((d) => {
          drawLineRow(d.name, this.formatCurrency(d.amount, fonts.hasRupee), {
            divider: true,
          });
        });
      }

      const computedTotalDeductions = data.deductions.reduce(
        (sum, d) => sum + Number(d.amount || 0),
        0,
      );
      drawLineRow(
        'Total deductions',
        this.formatCurrency(computedTotalDeductions, fonts.hasRupee),
        { bold: true },
      );

      cursorY += 12;

      // Net Salary Highlight Strip
      const computedNetSalary = Math.max(
        0,
        computedTotalEarnings - computedTotalDeductions,
      );
      doc.roundedRect(pageLeft, cursorY, contentWidth, 38, 10).fill(softLavender);
      doc
        .fillColor(darkText)
        .font(boldFont)
        .fontSize(12)
        .text('Net salary', pageLeft + 18, cursorY + 11);
      doc
        .fillColor(darkText)
        .font(boldFont)
        .fontSize(12)
        .text(
          this.formatCurrency(computedNetSalary, fonts.hasRupee),
          pageLeft + 300,
          cursorY + 11,
          { width: 197, align: 'right' },
        );

      cursorY += 54;

      // Less: Advances & Paid
      drawLineRow(
        'Less: advance payments',
        `- ${this.formatCurrency(data.totalAdvances, fonts.hasRupee)}`,
        { color: mutedText, divider: true },
      );
      drawLineRow(
        'Less: salary already paid',
        `- ${this.formatCurrency(data.totalPaid, fonts.hasRupee)}`,
        { color: mutedText },
      );

      cursorY += 12;

      // Remaining Payable Balance Banner
      const computedRemaining = Math.max(
        0,
        computedNetSalary - Number(data.totalAdvances || 0) - Number(data.totalPaid || 0),
      );
      doc.roundedRect(pageLeft, cursorY, contentWidth, 58, 12).fill(indigo);
      doc
        .fillColor('#FFFFFF')
        .font(boldFont)
        .fontSize(11.5)
        .text('Remaining payable balance', pageLeft + 20, cursorY + 13);
      doc
        .fillColor('#E0E7FF')
        .font(regularFont)
        .fontSize(8.5)
        .text(
          'Net salary – advances – salary already paid',
          pageLeft + 20,
          cursorY + 31,
        );
      doc
        .fillColor('#FFFFFF')
        .font(boldFont)
        .fontSize(18)
        .text(
          this.formatCurrency(computedRemaining, fonts.hasRupee),
          pageLeft + 290,
          cursorY + 16,
          { width: 205, align: 'right' },
        );

      // Footer
      const footerY = Math.min(doc.page.height - 68, cursorY + 86);
      const generatedDate = new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

      doc
        .fillColor(mutedText)
        .font(regularFont)
        .fontSize(8.5)
        .text(`Generated on ${generatedDate}`, pageLeft, footerY)
        .text('This is a computer-generated payslip.', pageLeft, footerY + 13);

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

      const footerY = y + 140;
      doc.fontSize(10).font('Helvetica').text(`Authorized By: ${data.authorizedBy}`, 40, footerY);
      doc.text('Signature: ___________________', 360, footerY);

      doc.end();
    });
  }
}
