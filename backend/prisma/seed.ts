import {
  PrismaClient,
  EmploymentStatus,
  PaymentMode,
  ComponentType,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Sangamam Supermarket Admin-Only CRM database...');

  const mainBranch = await prisma.branch.upsert({
    where: { code: 'SGM-MAIN' },
    update: {},
    create: {
      name: 'Sangamam Supermarket — Main Branch',
      code: 'SGM-MAIN',
      address: '123 Market Street, Chennai, Tamil Nadu 600001',
      phone: '+91 44 4123 4567',
    },
  });

  const deptNames = [
    { name: 'Cashier & Billing', code: 'CASH' },
    { name: 'Fresh Produce', code: 'PROD' },
    { name: 'Inventory & Stock', code: 'INV' },
    { name: 'Bakery & Dairy', code: 'BAKE' },
    { name: 'Store Operations', code: 'OPS' },
  ];

  const departments: Record<string, string> = {};
  for (const d of deptNames) {
    const dept = await prisma.department.upsert({
      where: { name_branchId: { name: d.name, branchId: mainBranch.id } },
      update: {},
      create: { name: d.name, code: d.code, branchId: mainBranch.id },
    });
    departments[d.code] = dept.id;
  }

  const generalShift = await prisma.shift.upsert({
    where: { name_branchId: { name: 'General Shift', branchId: mainBranch.id } },
    update: {},
    create: {
      name: 'General Shift',
      startTime: '09:00',
      endTime: '18:00',
      graceMinutes: 15,
      halfDayThresholdHrs: 4.0,
      fullDayThresholdHrs: 8.0,
      branchId: mainBranch.id,
    },
  });

  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const admin = await prisma.admin.upsert({
    where: { email: 'admin@sangamam.com' },
    update: {},
    create: {
      email: 'admin@sangamam.com',
      passwordHash: adminPasswordHash,
      fullName: 'Vikram Sharma',
      phone: '+91 98765 00001',
      branchId: mainBranch.id,
    },
  });

  const employeesData = [
    {
      employeeCode: 'EMP-0001',
      email: 'rahul@sangamam.com',
      fullName: 'Rahul Verma',
      phone: '+91 98765 11111',
      address: '45 Anna Salai, Chennai',
      designation: 'Senior Cashier',
      departmentId: departments['CASH'],
      baseSalary: 25000,
    },
    {
      employeeCode: 'EMP-0002',
      email: 'priya@sangamam.com',
      fullName: 'Priya Nair',
      phone: '+91 98765 22222',
      address: '12 T. Nagar, Chennai',
      designation: 'Produce Supervisor',
      departmentId: departments['PROD'],
      baseSalary: 22000,
    },
    {
      employeeCode: 'EMP-0003',
      email: 'amit@sangamam.com',
      fullName: 'Amit Patel',
      phone: '+91 98765 33333',
      address: '88 Adyar, Chennai',
      designation: 'Inventory Lead',
      departmentId: departments['INV'],
      baseSalary: 28000,
    },
  ];

  const createdEmployees = [];
  for (const e of employeesData) {
    const emp = await prisma.employee.upsert({
      where: { employeeCode: e.employeeCode },
      update: {},
      create: {
        employeeCode: e.employeeCode,
        email: e.email,
        fullName: e.fullName,
        phone: e.phone,
        address: e.address,
        designation: e.designation,
        category: 'FULL_TIME',
        joiningDate: new Date('2025-01-15T00:00:00Z'),
        status: EmploymentStatus.ACTIVE,
        branchId: mainBranch.id,
        departmentId: e.departmentId,
        shiftId: generalShift.id,
        weeklyOffDays: [0],
      },
    });
    createdEmployees.push(emp);

    await prisma.salaryStructure.upsert({
      where: { employeeId: emp.id },
      update: {},
      create: {
        employeeId: emp.id,
        baseSalary: e.baseSalary,
        components: {
          create: [
            { name: 'HRA', type: ComponentType.EARNING, amount: 2000 },
            { name: 'PF Contribution', type: ComponentType.DEDUCTION, amount: 1200 },
          ],
        },
      },
    });
  }

  const currentYear = new Date().getFullYear();
  const leaveTypesData = [
    { name: 'Casual Leave', code: 'CL', isPaid: true, quota: 12, carry: 2 },
    { name: 'Sick Leave', code: 'SL', isPaid: true, quota: 10, carry: 0 },
    { name: 'Earned Leave', code: 'EL', isPaid: true, quota: 15, carry: 5 },
    { name: 'Leave Without Pay', code: 'LWP', isPaid: false, quota: 30, carry: 0 },
  ];

  for (const lt of leaveTypesData) {
    const createdLt = await prisma.leaveType.upsert({
      where: { code: lt.code },
      update: {},
      create: { name: lt.name, code: lt.code, isPaid: lt.isPaid },
    });

    await prisma.leavePolicy.upsert({
      where: {
        leaveTypeId_employeeCategory_year: {
          leaveTypeId: createdLt.id,
          employeeCategory: 'FULL_TIME',
          year: currentYear,
        },
      },
      update: {},
      create: {
        leaveTypeId: createdLt.id,
        employeeCategory: 'FULL_TIME',
        annualQuota: lt.quota,
        maxCarryForward: lt.carry,
        year: currentYear,
      },
    });
  }

  const rahul = createdEmployees[0];
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const existingAdv = await prisma.advancePayment.findFirst({ where: { employeeId: rahul.id } });
  if (!existingAdv) {
    const adv = await prisma.advancePayment.create({
      data: {
        employeeId: rahul.id,
        amount: 5000,
        paymentDate: now,
        paymentMode: PaymentMode.UPI,
        transactionId: `ADV-${year}${String(month).padStart(2, '0')}-0001`,
        description: 'Medical & family advance',
        month,
        year,
        issuedByAdminId: admin.id,
      },
    });

    await prisma.paymentReceipt.create({
      data: {
        receiptNumber: `RCPT-${year}-0001`,
        employeeId: rahul.id,
        advancePaymentId: adv.id,
        amount: 5000,
        paymentMode: PaymentMode.UPI,
        paymentDate: now,
        transactionId: adv.transactionId,
        authorizedBy: admin.fullName,
      },
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
