import { PrismaClient, RoleType, EmploymentStatus, PaymentMode, ComponentType, LeaveStatus, AttendanceStatus, PayrollStatus, TransactionType, NotificationType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Supermarket CRM database...');

  // 1. Roles
  const adminRole = await prisma.role.upsert({
    where: { name: RoleType.ADMIN },
    update: {},
    create: { name: RoleType.ADMIN, description: 'Supermarket Administrator' },
  });

  const employeeRole = await prisma.role.upsert({
    where: { name: RoleType.EMPLOYEE },
    update: {},
    create: { name: RoleType.EMPLOYEE, description: 'Supermarket Employee' },
  });

  // 2. Branch
  const mainBranch = await prisma.branch.upsert({
    where: { code: 'PY-MAIN' },
    update: {},
    create: {
      name: 'PrimeYield Main Supermarket',
      code: 'PY-MAIN',
      address: '123 Market Street, Indiranagar, Bengaluru 560038',
      phone: '+91 80 4123 4567',
    },
  });

  // 3. Departments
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

  // 4. Shifts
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

  // 5. Admin
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const admin = await prisma.admin.upsert({
    where: { email: 'admin@primeyield.com' },
    update: {},
    create: {
      email: 'admin@primeyield.com',
      passwordHash: adminPasswordHash,
      fullName: 'Vikram Sharma',
      phone: '+91 98765 00001',
      roleId: adminRole.id,
      branchId: mainBranch.id,
    },
  });

  // 6. Employees
  const empPasswordHash = await bcrypt.hash('Employee@123', 10);
  const employeesData = [
    {
      employeeCode: 'EMP-0001',
      email: 'rahul@primeyield.com',
      fullName: 'Rahul Verma',
      phone: '+91 98765 11111',
      address: '45 MG Road, Bengaluru',
      designation: 'Senior Cashier',
      departmentId: departments['CASH'],
      baseSalary: 25000,
    },
    {
      employeeCode: 'EMP-0002',
      email: 'priya@primeyield.com',
      fullName: 'Priya Nair',
      phone: '+91 98765 22222',
      address: '12 Koramangala 4th Block, Bengaluru',
      designation: 'Produce Supervisor',
      departmentId: departments['PROD'],
      baseSalary: 22000,
    },
    {
      employeeCode: 'EMP-0003',
      email: 'amit@primeyield.com',
      fullName: 'Amit Patel',
      phone: '+91 98765 33333',
      address: '88 HSR Layout, Bengaluru',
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
        passwordHash: empPasswordHash,
        fullName: e.fullName,
        phone: e.phone,
        address: e.address,
        designation: e.designation,
        category: 'FULL_TIME',
        joiningDate: new Date('2025-01-15T00:00:00Z'),
        status: EmploymentStatus.ACTIVE,
        roleId: employeeRole.id,
        branchId: mainBranch.id,
        departmentId: e.departmentId,
        shiftId: generalShift.id,
        weeklyOffDays: [0],
      },
    });
    createdEmployees.push(emp);

    // Salary Structure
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

  // 7. Leave Types & Policies
  const currentYear = new Date().getFullYear();
  const leaveTypesData = [
    { name: 'Casual Leave', code: 'CL', isPaid: true, requiresDocument: false, quota: 12, carry: 2 },
    { name: 'Sick Leave', code: 'SL', isPaid: true, requiresDocument: true, quota: 10, carry: 0 },
    { name: 'Earned Leave', code: 'EL', isPaid: true, requiresDocument: false, quota: 15, carry: 5 },
    { name: 'Leave Without Pay', code: 'LWP', isPaid: false, requiresDocument: false, quota: 30, carry: 0 },
  ];

  const leaveTypeMap: Record<string, string> = {};
  for (const lt of leaveTypesData) {
    const createdLt = await prisma.leaveType.upsert({
      where: { code: lt.code },
      update: {},
      create: {
        name: lt.name,
        code: lt.code,
        isPaid: lt.isPaid,
        requiresDocument: lt.requiresDocument,
      },
    });
    leaveTypeMap[lt.code] = createdLt.id;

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

  // 8. Sample Holiday
  await prisma.holiday.upsert({
    where: { date_branchId: { date: new Date(`${currentYear}-01-26T00:00:00Z`), branchId: mainBranch.id } },
    update: {},
    create: {
      name: 'Republic Day',
      date: new Date(`${currentYear}-01-26T00:00:00Z`),
      branchId: mainBranch.id,
    },
  });

  // 9. Sample Advance Payment & Receipt for EMP-0001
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
