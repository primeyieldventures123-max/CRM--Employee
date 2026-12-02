# PrimeYield Supermarket — Employee Management & Payroll CRM

A full-stack, production-ready Supermarket Employee Management & Payroll CRM built with **React 19**, **TypeScript**, **Tailwind CSS**, **NestJS**, **PostgreSQL**, **Prisma ORM**, **Socket.IO**, and **PDFKit**.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Hook Form + Zod, Lucide React, Socket.IO Client
- **Backend**: NestJS, TypeScript, REST APIs, Passport JWT + Refresh Tokens, PDFKit, ExcelJS, Socket.IO
- **Database**: PostgreSQL with Prisma ORM (21 normalized models)

## Quick Start

### 1. Database Setup
Ensure PostgreSQL is running, then configure `backend/.env` from `backend/.env.example`:
```bash
cd backend
cp .env.example .env
# Edit DATABASE_URL in .env to point to your PostgreSQL instance
```

### 2. Backend Setup
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
npm run start:dev
```
The backend runs on `http://localhost:4000/api`.

### 3. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
The frontend runs on `http://localhost:5173`.

## Demo Credentials (from `prisma/seed.ts`)
- **Admin**: `admin@primeyield.com` / `Admin@123`
- **Employee**: `EMP-0001` (or `rahul@primeyield.com`) / `Employee@123`
# -employee-CRM
