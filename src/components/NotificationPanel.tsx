import React, { useState } from 'react';
import { X, Trash2, Bell, BellOff, CheckCheck } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { useNotifications } from '@/contexts/NotificationContext';
import { NotificationItem } from '@/components/NotificationItem';
import type { NotificationCategory } from '@/types/notification';

interface NotificationPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type FilterType = 'all' | 'safety' | 'general';

export function NotificationPanel({ open, onOpenChange }: NotificationPanelProps) {
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearAll,
    deleteNotification,
    getNotificationsByCategory,
  } = useNotifications();

  const [filter, setFilter] = useState<FilterType>('all');

  const filteredNotifications = React.useMemo(() => {
    if (filter === 'all') {
      return notifications;
    } else if (filter === 'safety') {
      return notifications.filter(n => n.isSafetyAlert);
    } else {
      return notifications.filter(n => !n.isSafetyAlert);
    }
  }, [notifications, filter]);

  const handleClearAll = () => {
    if (confirm('Are you sure you want to delete all notifications?')) {
      clearAll();
    }
  };

  const safetyCount = notifications.filter(n => n.isSafetyAlert).length;
  const generalCount = notifications.filter(n => !n.isSafetyAlert).length;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col bg-gradient-to-b from-background to-background/95">
        <SheetHeader className="px-6 py-6 border-b border-border/50 backdrop-blur-sm bg-background/80">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/20">
                <Bell className="w-5 h-5 text-primary" />
              </div>
              <div>
                <SheetTitle className="text-xl font-bold">
                  Notifications
                </SheetTitle>
                {unreadCount > 0 && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {unreadCount} unread notification{unreadCount > 1 ? 's' : ''}
                  </p>
                )}
              </div>
            </div>

            {notifications.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearAll}
                className="text-xs text-muted-foreground hover:text-destructive flex-shrink-0 gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear All
              </Button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-2 mt-5">
            <Button
              variant={filter === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter('all')}
              className="text-xs flex-1 transition-all"
            >
              All
              {notifications.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-background/20 text-[10px] font-bold">
                  {notifications.length}
                </span>
              )}
            </Button>
            <Button
              variant={filter === 'safety' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter('safety')}
              className="text-xs flex-1 transition-all"
            >
              Safety
              {safetyCount > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-destructive/30 text-[10px] font-bold">
                  {safetyCount}
                </span>
              )}
            </Button>
            <Button
              variant={filter === 'general' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter('general')}
              className="text-xs flex-1 transition-all"
            >
              General
              {generalCount > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-background/20 text-[10px] font-bold">
                  {generalCount}
                </span>
              )}
            </Button>
          </div>

          {unreadCount > 0 && (
            <Button
              variant="link"
              size="sm"
              onClick={markAllAsRead}
              className="text-xs text-primary hover:text-primary/80 mt-2 self-start gap-1.5 px-0"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark all as read
            </Button>
          )}
        </SheetHeader>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {filteredNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-16">
              <div className="relative mb-6">
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center border-2 border-border/50">
                  <BellOff className="w-10 h-10 text-muted-foreground" />
                </div>
                <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-background border-2 border-border flex items-center justify-center">
                  <span className="text-lg">✨</span>
                </div>
              </div>
              <h3 className="text-base font-semibold text-foreground mb-1">
                {filter === 'all'
                  ? 'All caught up!'
                  : filter === 'safety'
                  ? 'No safety alerts'
                  : 'No general notifications'}
              </h3>
              <p className="text-sm text-muted-foreground max-w-xs">
                {filter === 'all'
                  ? 'Your notifications will appear here when you receive them'
                  : filter === 'safety'
                  ? 'Safety alerts and emergency notifications will show up here'
                  : 'General app notifications will be displayed here'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredNotifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onMarkAsRead={markAsRead}
                  onDelete={deleteNotification}
                />
              ))}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
