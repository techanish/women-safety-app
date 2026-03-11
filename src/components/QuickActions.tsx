import React from 'react';
import { Phone, MapPin, Route, Shield, Volume2, Clock, Users, Map } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface QuickActionProps {
  icon: React.ReactNode;
  label: string;
  description?: string;
  onClick: () => void;
  variant?: 'default' | 'accent' | 'warning';
  className?: string;
}

function QuickAction({ icon, label, description, onClick, variant = 'default', className }: QuickActionProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-3 p-5 rounded-2xl transition-all duration-200 border-2",
        "hover:scale-105 active:scale-95 shadow-xl hover:shadow-2xl",
        variant === 'default' && "glass hover:bg-card/95 hover:border-border/60",
        variant === 'accent' && "bg-accent/10 hover:bg-accent/20 border-accent/40 hover:border-accent/60",
        variant === 'warning' && "bg-warning/10 hover:bg-warning/20 border-warning/40 hover:border-warning/60",
        className
      )}
    >
      <div className={cn(
        "p-3.5 rounded-xl shadow-lg border-2",
        variant === 'default' && "bg-secondary/20 text-secondary border-secondary/30",
        variant === 'accent' && "bg-accent/30 text-accent border-accent/40",
        variant === 'warning' && "bg-warning/30 text-warning border-warning/40"
      )}>
        {icon}
      </div>
      <span className="text-sm font-bold text-foreground">{label}</span>
      {description && (
        <span className="text-xs text-muted-foreground">{description}</span>
      )}
    </button>
  );
}

interface QuickActionsProps {
  onFakeCall: () => void;
  onShareLocation: () => void;
  onSafeRoute: () => void;
  onCheckIn: () => void;
  onContacts: () => void;
  onNearby: () => void;
}

export function QuickActions({
  onFakeCall,
  onShareLocation,
  onSafeRoute,
  onCheckIn,
  onContacts,
  onNearby,
}: QuickActionsProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
      <QuickAction
        icon={<Phone className="w-6 h-6" />}
        label="Fake Call"
        onClick={onFakeCall}
        variant="warning"
      />
      <QuickAction
        icon={<MapPin className="w-6 h-6" />}
        label="Share Location"
        onClick={onShareLocation}
        variant="accent"
      />
      <QuickAction
        icon={<Route className="w-6 h-6" />}
        label="Safe Route"
        onClick={onSafeRoute}
      />
      <QuickAction
        icon={<Clock className="w-6 h-6" />}
        label="Check-In Timer"
        onClick={onCheckIn}
        variant="accent"
      />
      <QuickAction
        icon={<Users className="w-6 h-6" />}
        label="Contacts"
        onClick={onContacts}
      />
      <QuickAction
        icon={<Map className="w-6 h-6" />}
        label="Nearby Help"
        onClick={onNearby}
        variant="warning"
      />
    </div>
  );
}
