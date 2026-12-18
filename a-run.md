# Sangamam Supermarket CRM — Run & Build Guide

## 1. Local Development
```bash
# Backend
cd backend
npm run start:dev

# Frontend (Web)
cd frontend
npm run dev

# Frontend (Electron Desktop Dev)
cd frontend
npm run electron:dev
```

## 2. Build Windows Desktop App (.exe)
```bash
cd frontend

# Production .exe (uses .env.production)
npm run build:exe

# Local-backend .exe (uses .env)
npm run build:exe:local
```
Generated installers and portable `.exe` files are placed in `frontend/release/`.
