'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  AlertTriangle,
  CheckCircle2,
  Clock,
  User,
  FileText,
  ExternalLink,
  Filter,
  ArrowUp,
  ArrowDown,
  Zap
} from 'lucide-react';

interface ActionItem {
  id: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'in-progress' | 'completed';
  assignee: string;
  dueDate: Date;
  platform: string;
  estimatedTime: string;
  framework: string;
  type: 'policy-update' | 'document-review' | 'training' | 'technical-fix';
}

interface ActionQueueProps {
  items?: ActionItem[];
  onMarkComplete?: (itemId: string) => void;
  onAssign?: (itemId: string, assignee: string) => void;
  onPriorityChange?: (itemId: string, priority: 'high' | 'medium' | 'low') => void;
}

export function ActionQueue({ 
  items, 
  onMarkComplete, 
  onAssign, 
  onPriorityChange 
}: ActionQueueProps) {
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'priority' | 'dueDate' | 'assignee'>('priority');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Default action items data
  const defaultItems: ActionItem[] = [
    {
      id: '1',
      title: 'Update Privacy Policy - Data Retention Section',
      description: 'GDPR compliance requires updating data retention policies to specify exact timeframes',
      priority: 'high',
      status: 'pending',
      assignee: 'Legal Team',
      dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 2), // 2 days
      platform: 'GitHub',
      estimatedTime: '4 hours',
      framework: 'GDPR',
      type: 'policy-update'
    },
    {
      id: '2',
      title: 'Review Employee Handbook Compliance',
      description: 'Annual review of employee handbook for SOC 2 compliance requirements',
      priority: 'medium',
      status: 'in-progress',
      assignee: 'HR Team',
      dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7), // 7 days
      platform: 'Notion',
      estimatedTime: '6 hours',
      framework: 'SOC 2',
      type: 'document-review'
    },
    {
      id: '3',
      title: 'Implement Password Policy Updates',
      description: 'Technical implementation of enhanced password requirements per security audit',
      priority: 'high',
      status: 'pending',
      assignee: 'Dev Team',
      dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3), // 3 days
      platform: 'Confluence',
      estimatedTime: '8 hours',
      framework: 'ISO 27001',
      type: 'technical-fix'
    },
    {
      id: '4',
      title: 'Security Awareness Training Update',
      description: 'Update training materials to include latest phishing protection guidelines',
      priority: 'medium',
      status: 'pending',
      assignee: 'Training Team',
      dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14), // 14 days
      platform: 'SharePoint',
      estimatedTime: '12 hours',
      framework: 'HIPAA',
      type: 'training'
    },
    {
      id: '5',
      title: 'Cookie Consent Banner Implementation',
      description: 'Implement compliant cookie consent banner across all web properties',
      priority: 'high',
      status: 'completed',
      assignee: 'Frontend Team',
      dueDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 1), // 1 day ago
      platform: 'GitHub',
      estimatedTime: '16 hours',
      framework: 'GDPR',
      type: 'technical-fix'
    }
  ];

  const actionItems = items || defaultItems;

  // Filter and sort items
  const filteredAndSortedItems = actionItems
    .filter(item => {
      const matchesPriority = filterPriority === 'all' || item.priority === filterPriority;
      const matchesStatus = filterStatus === 'all' || item.status === filterStatus;
      return matchesPriority && matchesStatus;
    })
    .sort((a, b) => {
      let comparison = 0;
      
      switch (sortBy) {
        case 'priority':
          const priorityOrder = { high: 3, medium: 2, low: 1 };
          comparison = priorityOrder[a.priority] - priorityOrder[b.priority];
          break;
        case 'dueDate':
          comparison = a.dueDate.getTime() - b.dueDate.getTime();
          break;
        case 'assignee':
          comparison = a.assignee.localeCompare(b.assignee);
          break;
      }
      
      return sortOrder === 'desc' ? -comparison : comparison;
    });

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-danger-50 text-danger-700 border-danger-200';
      case 'medium': return 'bg-warning-50 text-warning-700 border-warning-200';
      case 'low': return 'bg-success-50 text-success-700 border-success-200';
      default: return 'bg-neutral-50 text-neutral-700 border-neutral-200';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-success-50 text-success-700 border-success-200';
      case 'in-progress': return 'bg-primary-50 text-primary-700 border-primary-200';
      case 'pending': return 'bg-neutral-50 text-neutral-700 border-neutral-200';
      default: return 'bg-neutral-50 text-neutral-700 border-neutral-200';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'policy-update': return <FileText className="h-4 w-4" />;
      case 'document-review': return <CheckCircle2 className="h-4 w-4" />;
      case 'training': return <User className="h-4 w-4" />;
      case 'technical-fix': return <Zap className="h-4 w-4" />;
      default: return <AlertTriangle className="h-4 w-4" />;
    }
  };

  const formatDueDate = (date: Date) => {
    const now = new Date();
    const diffInDays = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffInDays < 0) return `${Math.abs(diffInDays)} days overdue`;
    if (diffInDays === 0) return 'Due today';
    if (diffInDays === 1) return 'Due tomorrow';
    return `Due in ${diffInDays} days`;
  };

  const handleSort = (field: 'priority' | 'dueDate' | 'assignee') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  return (
    <Card variant="elevated" className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold font-primary text-neutral-900">
            Action Queue
          </h3>
          <p className="text-sm text-neutral-600 font-primary">
            Prioritized compliance actions requiring attention
          </p>
        </div>
        <Badge variant="outline" className="bg-primary-50 text-primary-700 border-primary-200">
          {filteredAndSortedItems.filter(item => item.status !== 'completed').length} pending
        </Badge>
      </div>

      {/* Filters and Sort */}
      <div className="flex flex-wrap gap-3 items-center justify-between border-b border-neutral-200 pb-4">
        <div className="flex gap-2 flex-wrap">
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="text-sm border border-neutral-300 rounded-md px-2 py-1 bg-white"
          >
            <option value="all">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="text-sm border border-neutral-300 rounded-md px-2 py-1 bg-white"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="in-progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleSort('priority')}
            className="text-xs"
          >
            Priority
            {sortBy === 'priority' && (sortOrder === 'desc' ? <ArrowDown className="h-3 w-3 ml-1" /> : <ArrowUp className="h-3 w-3 ml-1" />)}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleSort('dueDate')}
            className="text-xs"
          >
            Due Date
            {sortBy === 'dueDate' && (sortOrder === 'desc' ? <ArrowDown className="h-3 w-3 ml-1" /> : <ArrowUp className="h-3 w-3 ml-1" />)}
          </Button>
        </div>
      </div>

      {/* Action Items List */}
      <div className="space-y-3">
        {filteredAndSortedItems.map((item) => (
          <div
            key={item.id}
            className="border border-neutral-200 rounded-lg p-4 hover:border-neutral-300 transition-colors"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-start space-x-3 flex-1">
                <div className="p-1 bg-neutral-100 rounded">
                  {getTypeIcon(item.type)}
                </div>
                <div className="flex-1">
                  <h4 className="font-medium font-primary text-neutral-900 mb-1">
                    {item.title}
                  </h4>
                  <p className="text-sm text-neutral-600 font-primary mb-2">
                    {item.description}
                  </p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge 
                      variant="outline" 
                      className={getPriorityColor(item.priority)}
                    >
                      {item.priority} priority
                    </Badge>
                    <Badge 
                      variant="outline" 
                      className={getStatusColor(item.status)}
                    >
                      {item.status.replace('-', ' ')}
                    </Badge>
                    <Badge variant="outline" className="bg-primary-50 text-primary-700 border-primary-200">
                      {item.framework}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center space-x-4 text-neutral-600">
                <div className="flex items-center space-x-1">
                  <User className="h-4 w-4" />
                  <span>{item.assignee}</span>
                </div>
                <div className="flex items-center space-x-1">
                  <Clock className="h-4 w-4" />
                  <span>{item.estimatedTime}</span>
                </div>
                <div className="flex items-center space-x-1">
                  <span className="text-neutral-500">from</span>
                  <span className="font-medium">{item.platform}</span>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <span className={`text-sm font-medium ${
                  new Date() > item.dueDate ? 'text-danger-600' : 'text-neutral-700'
                }`}>
                  {formatDueDate(item.dueDate)}
                </span>
                
                {item.status !== 'completed' && (
                  <Button
                    size="sm"
                    onClick={() => onMarkComplete?.(item.id)}
                    className="ml-2"
                  >
                    <CheckCircle2 className="h-4 w-4 mr-1" />
                    Mark Complete
                  </Button>
                )}
                
                <Button variant="ghost" size="sm">
                  <ExternalLink className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Summary Stats */}
      <div className="border-t border-neutral-200 pt-4">
        <div className="grid grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-lg font-bold font-primary text-danger-600">
              {actionItems.filter(item => item.priority === 'high' && item.status !== 'completed').length}
            </div>
            <div className="text-xs text-neutral-600 font-primary">
              High Priority
            </div>
          </div>
          <div>
            <div className="text-lg font-bold font-primary text-warning-600">
              {actionItems.filter(item => new Date() > item.dueDate && item.status !== 'completed').length}
            </div>
            <div className="text-xs text-neutral-600 font-primary">
              Overdue
            </div>
          </div>
          <div>
            <div className="text-lg font-bold font-primary text-primary-600">
              {actionItems.filter(item => item.status === 'in-progress').length}
            </div>
            <div className="text-xs text-neutral-600 font-primary">
              In Progress
            </div>
          </div>
          <div>
            <div className="text-lg font-bold font-primary text-success-600">
              {actionItems.filter(item => item.status === 'completed').length}
            </div>
            <div className="text-xs text-neutral-600 font-primary">
              Completed
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default ActionQueue;
