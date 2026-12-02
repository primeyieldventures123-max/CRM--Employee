import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import { Button, Card } from '../components/ui/Primitives';

export const NotificationsPage: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    const res = await api.get('/notifications');
    setItems(res.data);
  };

  useEffect(() => {
    load();
    const socket = getSocket();
    const handler = (notif: any) => {
      setItems((prev) => [notif, ...prev]);
    };
    socket.on('notification', handler);
    return () => {
      socket.off('notification', handler);
    };
  }, []);

  const markAll = async () => {
    await api.patch('/notifications/read-all');
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={markAll}>
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </Button>
      </div>
      <div className="space-y-2.5">
        {items.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            No notifications yet.
          </Card>
        ) : (
          items.map((n) => (
            <Card key={n.id} className={`p-4 ${!n.isRead ? 'border-blue-500/50' : ''}`}>
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="text-xs text-muted-foreground">{n.message}</p>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};
