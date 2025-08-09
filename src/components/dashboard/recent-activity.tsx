'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Activity, 
  FileText, 
  Shield, 
  Users, 
  Settings, 
  Upload,
  CheckCircle,
  Clock
} from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils';
import { ActivityLog } from '@/types';
import Link from 'next/link';

interface RecentActivityProps {
  activities: ActivityLog[];
}

export function RecentActivity({ activities }: RecentActivityProps) {
  const getActivityIcon = (resourceType: string) => {
    switch (resourceType) {
      case 'document':
        return FileText;
      case 'gap':
        return Shield;
      case 'task':
        return CheckCircle;
      case 'policy':
        return Settings;
      case 'user':
        return Users;
      default:
        return Activity;
    }
  };

  const getActivityColor = (resourceType: string) => {
    switch (resourceType) {
      case 'document':
        return 'text-blue-600 bg-blue-50';
      case 'gap':
        return 'text-green-600 bg-green-50';
      case 'task':
        return 'text-purple-600 bg-purple-50';
      case 'policy':
        return 'text-orange-600 bg-orange-50';
      case 'user':
        return 'text-indigo-600 bg-indigo-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  const getActionDescription = (action: string, resourceType: string) => {
    const actionMap: Record<string, Record<string, string>> = {
      document: {
        'Uploaded new policy document': 'uploaded a document',
        'Updated document': 'updated a document',
        'Deleted document': 'deleted a document',
      },
      gap: {
        'Fixed compliance gap': 'fixed a compliance gap',
        'Identified new gap': 'identified a gap',
        'Assigned gap for review': 'assigned a gap',
      },
      task: {
        'Created new task': 'created a task',
        'Completed task': 'completed a task',
        'Updated task status': 'updated a task',
      },
      policy: {
        'Generated new policy': 'generated a policy',
        'Updated policy': 'updated a policy',
        'Approved policy': 'approved a policy',
      },
      user: {
        'Added team member': 'added a team member',
        'Updated user role': 'updated user role',
        'Removed team member': 'removed team member',
      },
    };

    return actionMap[resourceType]?.[action] || action.toLowerCase();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-gray-600" />
            Recent Activity
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/activity">
              View All
            </Link>
          </Button>
        </CardTitle>
        <CardDescription>
          Latest actions and updates in your organization
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {activities.length === 0 ? (
            <div className="text-center py-6">
              <Activity className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No recent activity</p>
              <p className="text-sm text-gray-400 mt-1">
                Activity will appear here as your team works on compliance tasks
              </p>
            </div>
          ) : (
            activities.map((activity) => {
              const IconComponent = getActivityIcon(activity.resourceType);
              const colorClasses = getActivityColor(activity.resourceType);
              
              return (
                <div key={activity.id} className="flex items-start gap-3">
                  <div className={`p-2 rounded-full ${colorClasses}`}>
                    <IconComponent className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-medium text-gray-900">
                        {activity.userName}
                      </p>
                      <span className="text-sm text-gray-500">
                        {getActionDescription(activity.action, activity.resourceType)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 truncate">
                      {activity.resourceName}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="text-xs">
                        {activity.resourceType}
                      </Badge>
                      <span className="text-xs text-gray-500">
                        {formatRelativeTime(activity.timestamp)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {activities.length > 0 && (
          <div className="mt-6 pt-4 border-t border-gray-200">
            <Button variant="outline" className="w-full" asChild>
              <Link href="/dashboard/activity">
                <Clock className="h-4 w-4 mr-2" />
                View Full Activity Log
              </Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
