import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    private prisma: PrismaService,
    private gateway: NotificationsGateway,
  ) {}

  async notifyUser(data: {
    title: string;
    message: string;
    type: NotificationType;
    employeeId?: string;
    adminId?: string;
    metadata?: any;
  }) {
    const notification = await this.prisma.notification.create({ data });
    if (data.employeeId) {
      this.gateway.emitToUser(data.employeeId, 'notification', notification);
    }
    if (data.adminId) {
      this.gateway.emitToUser(data.adminId, 'notification', notification);
    }
    return notification;
  }

  async notifyAllAdmins(data: {
    title: string;
    message: string;
    type: NotificationType;
    metadata?: any;
  }) {
    const admins = await this.prisma.admin.findMany({
      where: { isActive: true },
      select: { id: true },
    });
    const created = await Promise.all(
      admins.map((a) =>
        this.prisma.notification.create({
          data: { ...data, adminId: a.id },
        }),
      ),
    );
    this.gateway.emitToAdmins('notification', created[0] || data);
    return created;
  }

  async getMyNotifications(userId: string, role: 'ADMIN' | 'EMPLOYEE') {
    return this.prisma.notification.findMany({
      where: role === 'ADMIN' ? { adminId: userId } : { employeeId: userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async markAsRead(id: string) {
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  async markAllAsRead(userId: string, role: 'ADMIN' | 'EMPLOYEE') {
    return this.prisma.notification.updateMany({
      where:
        role === 'ADMIN'
          ? { adminId: userId, isRead: false }
          : { employeeId: userId, isRead: false },
      data: { isRead: true },
    });
  }
}
