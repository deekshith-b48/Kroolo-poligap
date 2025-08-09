'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Github,
  FileText,
  Slack,
  Database,
  Globe,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Settings,
  Plus,
  RefreshCw
} from 'lucide-react';

interface PlatformData {
  id: string;
  name: string;
  icon: React.ComponentType<any>;
  connected: boolean;
  lastScan: Date | null;
  documentsFound: number;
  complianceIssues: number;
  status: 'healthy' | 'warning' | 'error' | 'scanning';
  connectionHealth: number; // 0-100
}

interface PlatformMatrixProps {
  platforms?: PlatformData[];
  onConnect?: (platformId: string) => void;
  onScan?: (platformId: string) => void;
  onConfigure?: (platformId: string) => void;
}

export function PlatformMatrix({ 
  platforms, 
  onConnect, 
  onScan, 
  onConfigure 
}: PlatformMatrixProps) {
  const [isScanning, setIsScanning] = useState<string | null>(null);
  const [scanProgress, setScanProgress] = useState(0);

  // Default platform data
  const defaultPlatforms: PlatformData[] = [
    {
      id: 'github',
      name: 'GitHub',
      icon: Github,
      connected: true,
      lastScan: new Date(Date.now() - 1000 * 60 * 30), // 30 min ago
      documentsFound: 147,
      complianceIssues: 12,
      status: 'warning',
      connectionHealth: 95
    },
    {
      id: 'notion',
      name: 'Notion',
      icon: FileText,
      connected: true,
      lastScan: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2 hours ago
      documentsFound: 89,
      complianceIssues: 3,
      status: 'healthy',
      connectionHealth: 98
    },
    {
      id: 'slack',
      name: 'Slack',
      icon: Slack,
      connected: false,
      lastScan: null,
      documentsFound: 0,
      complianceIssues: 0,
      status: 'error',
      connectionHealth: 0
    },
    {
      id: 'confluence',
      name: 'Confluence',
      icon: Database,
      connected: true,
      lastScan: new Date(Date.now() - 1000 * 60 * 60 * 6), // 6 hours ago
      documentsFound: 234,
      complianceIssues: 8,
      status: 'healthy',
      connectionHealth: 87
    },
    {
      id: 'sharepoint',
      name: 'SharePoint',
      icon: Globe,
      connected: true,
      lastScan: new Date(Date.now() - 1000 * 60 * 15), // 15 min ago
      documentsFound: 156,
      complianceIssues: 0,
      status: 'scanning',
      connectionHealth: 92
    }
  ];

  const platformData = platforms || defaultPlatforms;

  // Simulate scanning progress
  useEffect(() => {
    if (isScanning) {
      const interval = setInterval(() => {
        setScanProgress(prev => {
          if (prev >= 100) {
            setIsScanning(null);
            return 0;
          }
          return prev + Math.random() * 15;
        });
      }, 500);

      return () => clearInterval(interval);
    }
  }, [isScanning]);

  const handleScan = (platformId: string) => {
    setIsScanning(platformId);
    setScanProgress(0);
    onScan?.(platformId);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'bg-success-50 text-success-700 border-success-200';
      case 'warning': return 'bg-warning-50 text-warning-700 border-warning-200';
      case 'error': return 'bg-danger-50 text-danger-700 border-danger-200';
      case 'scanning': return 'bg-primary-50 text-primary-700 border-primary-200';
      default: return 'bg-neutral-50 text-neutral-700 border-neutral-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy': return <CheckCircle2 className="h-4 w-4 text-success-600" />;
      case 'warning': return <AlertTriangle className="h-4 w-4 text-warning-600" />;
      case 'error': return <AlertTriangle className="h-4 w-4 text-danger-600" />;
      case 'scanning': return <RefreshCw className="h-4 w-4 text-primary-600 animate-spin" />;
      default: return <Clock className="h-4 w-4 text-neutral-600" />;
    }
  };

  const formatTimeAgo = (date: Date | null) => {
    if (!date) return 'Never';
    
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / 60000);
    
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return `${Math.floor(diffInMinutes / 1440)}d ago`;
  };

  return (
    <Card variant="elevated" className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold font-primary text-neutral-900">
            Platform Matrix
          </h3>
          <p className="text-sm text-neutral-600 font-primary">
            Connected platforms and their compliance status
          </p>
        </div>
        <Button size="sm" variant="outline">
          <Plus className="h-4 w-4 mr-2" />
          Add Platform
        </Button>
      </div>

      {/* Platform Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-4">
        {platformData.map((platform) => {
          const PlatformIcon = platform.icon;
          const isCurrentlyScanning = isScanning === platform.id;
          
          return (
            <div
              key={platform.id}
              className="border border-neutral-200 rounded-lg p-4 hover:border-neutral-300 transition-colors"
            >
              {/* Platform Header */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-neutral-100 rounded-lg">
                    <PlatformIcon className="h-5 w-5 text-neutral-600" />
                  </div>
                  <div>
                    <h4 className="font-medium font-primary text-neutral-900">
                      {platform.name}
                    </h4>
                    <div className="flex items-center space-x-2">
                      {getStatusIcon(isCurrentlyScanning ? 'scanning' : platform.status)}
                      <Badge 
                        variant="outline" 
                        className={getStatusColor(isCurrentlyScanning ? 'scanning' : platform.status)}
                      >
                        {isCurrentlyScanning ? 'Scanning' : platform.status}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Connection Health */}
                <div className="text-right">
                  <div className="text-sm font-medium text-neutral-900">
                    {platform.connectionHealth}%
                  </div>
                  <div className="w-12 h-1 bg-neutral-200 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary-500 transition-all duration-300"
                      style={{ width: `${platform.connectionHealth}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Platform Stats */}
              <div className="grid grid-cols-3 gap-4 mb-3">
                <div className="text-center">
                  <div className="text-lg font-bold font-primary text-neutral-900">
                    {platform.documentsFound}
                  </div>
                  <div className="text-xs text-neutral-600 font-primary">
                    Documents
                  </div>
                </div>
                <div className="text-center">
                  <div className={`text-lg font-bold font-primary ${
                    platform.complianceIssues > 0 ? 'text-warning-600' : 'text-success-600'
                  }`}>
                    {platform.complianceIssues}
                  </div>
                  <div className="text-xs text-neutral-600 font-primary">
                    Issues
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-sm font-medium text-neutral-900">
                    {formatTimeAgo(platform.lastScan)}
                  </div>
                  <div className="text-xs text-neutral-600 font-primary">
                    Last Scan
                  </div>
                </div>
              </div>

              {/* Scanning Progress */}
              {isCurrentlyScanning && (
                <div className="mb-3">
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-neutral-600 font-primary">Scanning progress</span>
                    <span className="font-medium text-neutral-900">{Math.round(scanProgress)}%</span>
                  </div>
                  <div className="w-full bg-neutral-200 rounded-full h-2">
                    <div 
                      className="bg-primary-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${scanProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Platform Actions */}
              <div className="flex gap-2">
                {platform.connected ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleScan(platform.id)}
                      disabled={isCurrentlyScanning}
                      className="flex-1"
                    >
                      <RefreshCw className={`h-4 w-4 mr-2 ${isCurrentlyScanning ? 'animate-spin' : ''}`} />
                      {isCurrentlyScanning ? 'Scanning...' : 'Scan'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onConfigure?.(platform.id)}
                    >
                      <Settings className="h-4 w-4" />
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => onConnect?.(platform.id)}
                    className="flex-1"
                  >
                    Connect
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary Stats */}
      <div className="border-t border-neutral-200 pt-4">
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="text-xl font-bold font-primary text-success-600">
              {platformData.filter(p => p.connected).length}
            </div>
            <div className="text-sm text-neutral-600 font-primary">
              Connected
            </div>
          </div>
          <div>
            <div className="text-xl font-bold font-primary text-neutral-900">
              {platformData.reduce((sum, p) => sum + p.documentsFound, 0)}
            </div>
            <div className="text-sm text-neutral-600 font-primary">
              Total Documents
            </div>
          </div>
          <div>
            <div className="text-xl font-bold font-primary text-warning-600">
              {platformData.reduce((sum, p) => sum + p.complianceIssues, 0)}
            </div>
            <div className="text-sm text-neutral-600 font-primary">
              Total Issues
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default PlatformMatrix;
