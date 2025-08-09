'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, 
  Upload, 
  Shield, 
  Users, 
  Brain, 
  MessageSquare, 
  Plus,
  Zap,
  Target,
  Clock
} from 'lucide-react';
import Link from 'next/link';

const quickActions = [
  {
    title: 'Upload Document',
    description: 'Upload a new policy document for compliance analysis',
    icon: Upload,
    href: '/dashboard/documents/upload',
    color: 'bg-blue-500',
    bgColor: 'bg-blue-50',
    textColor: 'text-blue-700',
  },
  {
    title: 'Run Gap Analysis',
    description: 'Analyze existing documents for compliance gaps',
    icon: Shield,
    href: '/dashboard/compliance',
    color: 'bg-green-500',
    bgColor: 'bg-green-50',
    textColor: 'text-green-700',
  },
  {
    title: 'Generate Policy',
    description: 'Create custom policies with AI assistance',
    icon: Brain,
    href: '/dashboard/policies/generate',
    color: 'bg-purple-500',
    bgColor: 'bg-purple-50',
    textColor: 'text-purple-700',
  },
  {
    title: 'Assign Task',
    description: 'Create and assign compliance tasks to team members',
    icon: Users,
    href: '/dashboard/tasks',
    color: 'bg-orange-500',
    bgColor: 'bg-orange-50',
    textColor: 'text-orange-700',
  },
];

const recentTasks = [
  {
    id: '1',
    title: 'Update Data Retention Policy',
    type: 'Policy Review',
    priority: 'high',
    dueDate: '2024-08-15',
    assignee: 'Sarah Johnson',
    status: 'in-progress',
  },
  {
    id: '2',
    title: 'GDPR Compliance Audit',
    type: 'Compliance Check',
    priority: 'medium',
    dueDate: '2024-08-20',
    assignee: 'Mike Chen',
    status: 'todo',
  },
  {
    id: '3',
    title: 'Review Cookie Policy',
    type: 'Document Review',
    priority: 'low',
    dueDate: '2024-08-25',
    assignee: 'Emma Davis',
    status: 'review',
  },
];

const upcomingDeadlines = [
  {
    id: '1',
    title: 'HIPAA Risk Assessment',
    framework: 'HIPAA',
    dueDate: '2024-08-12',
    daysLeft: 4,
    severity: 'critical',
  },
  {
    id: '2',
    title: 'SOC2 Control Testing',
    framework: 'SOC2',
    dueDate: '2024-08-18',
    daysLeft: 10,
    severity: 'high',
  },
  {
    id: '3',
    title: 'ISO27001 Policy Review',
    framework: 'ISO27001',
    dueDate: '2024-08-30',
    daysLeft: 22,
    severity: 'medium',
  },
];

export function QuickActions() {
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'in-progress':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'review':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'todo':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'text-red-600';
      case 'high':
        return 'text-orange-600';
      case 'medium':
        return 'text-yellow-600';
      default:
        return 'text-green-600';
    }
  };

  return (
    <div className="space-y-6">
      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-yellow-500" />
            Quick Actions
          </CardTitle>
          <CardDescription>
            Common tasks to manage your compliance workflow
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {quickActions.map((action) => (
            <Link key={action.title} href={action.href}>
              <div className={`p-4 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors ${action.bgColor} group cursor-pointer`}>
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-md ${action.color}`}>
                    <action.icon className="h-4 w-4 text-white" />
                  </div>
                  <div className="flex-1">
                    <h4 className={`font-medium ${action.textColor} group-hover:underline`}>
                      {action.title}
                    </h4>
                    <p className="text-sm text-gray-600 mt-1">
                      {action.description}
                    </p>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </CardContent>
      </Card>

      {/* Recent Tasks */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-blue-500" />
              Recent Tasks
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/tasks">
                View All
              </Link>
            </Button>
          </CardTitle>
          <CardDescription>
            Your recently assigned compliance tasks
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {recentTasks.map((task) => (
            <div key={task.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
              <div className="flex-1">
                <h4 className="font-medium text-gray-900">{task.title}</h4>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs">
                    {task.type}
                  </Badge>
                  <span className="text-sm text-gray-500">•</span>
                  <span className="text-sm text-gray-500">Due {task.dueDate}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className={`text-xs ${getPriorityColor(task.priority)}`}>
                  {task.priority}
                </Badge>
                <Badge className={`text-xs ${getStatusColor(task.status)}`}>
                  {task.status}
                </Badge>
              </div>
            </div>
          ))}
          
          <Button variant="outline" className="w-full" asChild>
            <Link href="/dashboard/tasks">
              <Plus className="h-4 w-4 mr-2" />
              Create New Task
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Upcoming Deadlines */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-red-500" />
            Upcoming Deadlines
          </CardTitle>
          <CardDescription>
            Important compliance deadlines approaching
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {upcomingDeadlines.map((deadline) => (
            <div key={deadline.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
              <div className="flex-1">
                <h4 className="font-medium text-gray-900">{deadline.title}</h4>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs">
                    {deadline.framework}
                  </Badge>
                  <span className="text-sm text-gray-500">•</span>
                  <span className="text-sm text-gray-500">Due {deadline.dueDate}</span>
                </div>
              </div>
              <div className="text-right">
                <div className={`text-sm font-medium ${getSeverityColor(deadline.severity)}`}>
                  {deadline.daysLeft} days left
                </div>
                <div className="text-xs text-gray-500">
                  {deadline.severity}
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
