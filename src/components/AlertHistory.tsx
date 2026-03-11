import React from 'react';
import { AlertTriangle, CheckCircle, MapPin, Clock, Play, Video, Mic, ExternalLink, Route } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSafety } from '@/contexts/SafetyContext';
import { Button } from '@/components/ui/button';

export function AlertHistory() {
  const { alertHistory } = useSafety();

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'sos':
        return <AlertTriangle className="w-5 h-5 text-primary" />;
      case 'checkin':
        return <Clock className="w-5 h-5 text-accent" />;
      case 'safezone':
        return <MapPin className="w-5 h-5 text-warning" />;
      case 'route_deviation':
        return <Route className="w-5 h-5 text-primary" />;
      default:
        return <CheckCircle className="w-5 h-5 text-safe" />;
    }
  };

  const getLabel = (type: string) => {
    switch (type) {
      case 'sos':
        return 'SOS Alert';
      case 'checkin':
        return 'Check-In Timer';
      case 'safezone':
        return 'Safe Zone Alert';
      case 'lowbattery':
        return 'Low Battery Alert';
      case 'route_deviation':
        return 'Route Deviation';
      default:
        return 'Alert';
    }
  };

  const resolvedCount = alertHistory.filter(a => a.resolved).length;
  const resolvedPercentage = alertHistory.length > 0 
    ? Math.round((resolvedCount / alertHistory.length) * 100) 
    : 100;

  return (
    <div className="min-h-screen bg-background px-8 py-6 pb-28 space-y-8">
      <div>
        <h2 className="text-3xl font-display font-bold text-foreground mb-2">History</h2>
        <p className="text-muted-foreground">Past alerts and safety events</p>
      </div>

      {alertHistory.length === 0 ? (
        <div className="glass p-8 rounded-2xl text-center">
          <div className="p-3 rounded-2xl bg-safe/20 border border-safe/30 w-fit mx-auto mb-4">
            <CheckCircle className="w-12 h-12 text-safe" />
          </div>
          <h3 className="font-semibold text-foreground mb-2">No Alerts Yet</h3>
          <p className="text-sm text-muted-foreground">
            Your alert history will appear here when you trigger an SOS or other safety feature.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {alertHistory.map((alert) => (
              <div
                key={alert.id}
                className="glass p-5 rounded-2xl hover:bg-card/90 transition-all"
              >
                <div className="flex items-start gap-3">
                  <div className={cn(
                    "p-2.5 rounded-xl border shadow-md",
                    alert.type === 'sos' && "bg-primary/20 border-primary/30",
                    alert.type === 'checkin' && "bg-accent/20 border-accent/30",
                    alert.type === 'safezone' && "bg-warning/20 border-warning/30",
                    alert.type === 'route_deviation' && "bg-primary/20 border-primary/30",
                    alert.type === 'lowbattery' && "bg-muted border-border/40"
                  )}>
                    {getIcon(alert.type)}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-foreground">
                        {getLabel(alert.type)}
                      </span>
                      {alert.resolved ? (
                        <span className="text-xs px-2.5 py-1 rounded-full bg-safe/20 text-safe border border-safe/30 font-semibold">
                          Resolved
                        </span>
                      ) : (
                        <span className="text-xs px-2.5 py-1 rounded-full bg-warning/20 text-warning border border-warning/30 font-semibold">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mb-1">
                      {formatDate(alert.timestamp)}
                    </p>
                    {alert.location && (
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-xs text-muted-foreground">
                          📍 {alert.location.latitude.toFixed(4)}, {alert.location.longitude.toFixed(4)}
                        </p>
                        {alert.googleMapsUrl && (
                          <a
                            href={alert.googleMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-accent hover:underline flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            View Map
                          </a>
                        )}
                      </div>
                    )}
                    {alert.notes && (
                      <p className="text-sm text-foreground/80">{alert.notes}</p>
                    )}
                    
                    {/* Recordings */}
                    {alert.recordings && alert.recordings.length > 0 && (
                      <div className="mt-3 space-y-2">
                        <p className="text-xs font-medium text-muted-foreground uppercase">Recordings</p>
                        <div className="flex flex-wrap gap-2">
                          {alert.recordings.map((recording) => (
                            <a
                              key={recording.id}
                              href={recording.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                            >
                              {recording.type === 'video' ? (
                                <Video className="w-4 h-4 text-accent" />
                              ) : (
                                <Mic className="w-4 h-4 text-accent" />
                              )}
                              <span className="text-xs text-foreground">
                                {recording.type === 'video' ? 'Video' : 'Audio'}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {formatDuration(recording.duration)}
                              </span>
                              <Play className="w-3 h-3 text-muted-foreground" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Quick stats */}
          <div className="mt-8 grid grid-cols-2 gap-3">
            <div className="glass p-4 rounded-2xl text-center">
              <p className="text-3xl font-display font-bold text-accent">{alertHistory.length}</p>
              <p className="text-sm text-muted-foreground">Total Alerts</p>
            </div>
            <div className="glass p-4 rounded-2xl text-center">
              <p className="text-3xl font-display font-bold text-safe">{resolvedPercentage}%</p>
              <p className="text-sm text-muted-foreground">Resolved</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
