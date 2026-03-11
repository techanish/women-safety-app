import React from 'react';
import { CheckCircle, XCircle, AlertCircle, Info, Loader2, Trash2, AlertTriangle } from 'lucide-react';
import type { Notification } from '@/types/notification';
import { Button } from '@/components/ui/button';

interface NotificationItemProps {
  notification: Notification;
  onMarkAsRead: (id: string) => void;
  onDelete: (id: string) => void;
}

function getIcon(type: Notification['type']) {
  const icons = {
    success: <CheckCircle className="w-5 h-5 text-green-500" />,
    error: <XCircle className="w-5 h-5 text-red-500" />,
    warning: <AlertTriangle className="w-5 h-5 text-yellow-500" />,
    info: <Info className="w-5 h-5 text-blue-500" />,
    loading: <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />,
  };
  return icons[type];
}

function getTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);

  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export function NotificationItem({ notification, onMarkAsRead, onDelete }: NotificationItemProps) {
  const handleClick = () => {
    if (!notification.read) {
      onMarkAsRead(notification.id);
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(notification.id);
  };

  return (
    <div
      onClick={handleClick}
      className={`
        group relative cursor-pointer rounded-xl p-4 transition-all duration-200
        border hover:shadow-md
        ${notification.isSafetyAlert
          ? notification.read
            ? 'bg-destructive/5 hover:bg-destructive/10 border-destructive/20 hover:border-destructive/40'
            : 'bg-destructive/10 hover:bg-destructive/15 border-destructive/40 shadow-sm'
          : notification.read
          ? 'bg-muted/20 hover:bg-muted/40 border-border/40'
          : 'bg-accent/5 hover:bg-accent/10 border-accent/30 shadow-sm'
        }
      `}
    >
      {!notification.read && (
        <div className="absolute top-3 right-3 w-2 h-2 rounded-full bg-primary animate-pulse" />
      )}

      <div className="flex items-start gap-3.5">
        <div className={`flex-shrink-0 mt-0.5 p-1.5 rounded-lg ${
          notification.isSafetyAlert
            ? 'bg-destructive/10'
            : 'bg-accent/10'
        }`}>
          {getIcon(notification.type)}
        </div>

        <div className="flex-1 min-w-0 pr-8">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1">
              <p className={`text-sm leading-relaxed ${
                notification.read
                  ? 'text-muted-foreground font-medium'
                  : 'text-foreground font-semibold'
              }`}>
                {notification.title}
              </p>
              <p className={`text-sm mt-1 leading-relaxed ${
                notification.read
                  ? 'text-muted-foreground/80'
                  : 'text-foreground/90'
              }`}>
                {notification.message}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 mt-3">
            <span className="text-xs text-muted-foreground font-medium">
              {getTimeAgo(notification.timestamp)}
            </span>
            {notification.isSafetyAlert && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-destructive/20 text-destructive font-semibold border border-destructive/30">
                🚨 Safety
              </span>
            )}
            {!notification.read && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-primary/20 text-primary font-semibold border border-primary/30">
                New
              </span>
            )}
          </div>
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2 h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/10 hover:text-destructive flex-shrink-0"
          onClick={handleDelete}
          title="Delete notification"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}
