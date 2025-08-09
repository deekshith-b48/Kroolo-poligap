'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  CheckSquare, 
  Clock, 
  AlertTriangle, 
  Users, 
  Calendar,
  Filter,
  Plus,
  Search,
  MoreHorizontal,
  FileText,
  Target,
  CheckCircle2
} from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface Task {
  id: string;
  title: string;
  description: string;
  status: 'todo' | 'in-progress' | 'review' | 'completed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignee: string;
  dueDate: string;
  framework: string;
  category: string;
  progress: number;
  estimatedHours: number;
  actualHours?: number;
  tags: string[];
  relatedGapId?: string;
  createdAt: string;
  updatedAt: string;
}

const mockTasks: Task[] = [
  {
    id: '1',
    title: 'Update Data Processing Records',
    description: 'Complete Article 30 documentation for all data processing activities',
    status: 'in-progress',
    priority: 'high',
    assignee: 'Sarah Johnson',
    dueDate: '2024-01-15',
    framework: 'GDPR',
    category: 'Documentation',
    progress: 65,
    estimatedHours: 40,
    actualHours: 26,
    tags: ['Article 30', 'Documentation', 'High Priority'],
    relatedGapId: 'gap_1',
    createdAt: '2024-01-01',
    updatedAt: '2024-01-10'
  },
  {
    id: '2',
    title: 'Implement Cookie Consent Banner',
    description: 'Deploy granular consent management for website cookies',
    status: 'todo',
    priority: 'high',
    assignee: 'Mike Chen',
    dueDate: '2024-01-20',
    framework: 'GDPR',
    category: 'Consent Management',
    progress: 0,
    estimatedHours: 32,
    tags: ['Article 7', 'Consent', 'Technical'],
    relatedGapId: 'gap_2',
    createdAt: '2024-01-02',
    updatedAt: '2024-01-02'
  },
  {
    id: '3',
    title: 'Data Subject Rights Portal',
    description: 'Build automated system for handling data subject requests',
    status: 'in-progress',
    priority: 'medium',
    assignee: 'Lisa Park',
    dueDate: '2024-02-01',
    framework: 'GDPR',
    category: 'Data Subject Rights',
    progress: 30,
    estimatedHours: 80,
    actualHours: 24,
    tags: ['Articles 15-22', 'Automation', 'Portal'],
    relatedGapId: 'gap_3',
    createdAt: '2024-01-03',
    updatedAt: '2024-01-08'
  },
  {
    id: '4',
    title: 'Privacy Impact Assessment Template',
    description: 'Create standardized PIA template and approval workflow',
    status: 'review',
    priority: 'medium',
    assignee: 'David Kumar',
    dueDate: '2024-01-25',
    framework: 'GDPR',
    category: 'Privacy Management',
    progress: 90,
    estimatedHours: 24,
    actualHours: 22,
    tags: ['Article 35', 'PIA', 'Template'],
    relatedGapId: 'gap_4',
    createdAt: '2024-01-04',
    updatedAt: '2024-01-11'
  },
  {
    id: '5',
    title: 'Vendor DPA Review',
    description: 'Review and update data processing agreements with all vendors',
    status: 'completed',
    priority: 'high',
    assignee: 'Emily Rodriguez',
    dueDate: '2024-01-12',
    framework: 'GDPR',
    category: 'Third Party Management',
    progress: 100,
    estimatedHours: 56,
    actualHours: 52,
    tags: ['Article 28', 'Contracts', 'Vendors'],
    relatedGapId: 'gap_5',
    createdAt: '2023-12-20',
    updatedAt: '2024-01-12'
  }
];

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>(mockTasks);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');

  const statusConfig = {
    'todo': { label: 'To Do', color: 'bg-gray-100 text-gray-800 border-gray-200', icon: Clock },
    'in-progress': { label: 'In Progress', color: 'bg-blue-100 text-blue-800 border-blue-200', icon: Clock },
    'review': { label: 'Review', color: 'bg-yellow-100 text-yellow-800 border-yellow-200', icon: AlertTriangle },
    'completed': { label: 'Completed', color: 'bg-green-100 text-green-800 border-green-200', icon: CheckCircle2 }
  };

  const priorityConfig = {
    'low': { label: 'Low', color: 'bg-green-100 text-green-800 border-green-200' },
    'medium': { label: 'Medium', color: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
    'high': { label: 'High', color: 'bg-orange-100 text-orange-800 border-orange-200' },
    'critical': { label: 'Critical', color: 'bg-red-100 text-red-800 border-red-200' }
  };

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         task.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         task.assignee.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || task.status === statusFilter;
    const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter;
    const matchesAssignee = assigneeFilter === 'all' || task.assignee === assigneeFilter;
    
    return matchesSearch && matchesStatus && matchesPriority && matchesAssignee;
  });

  const getStatusIcon = (status: string) => {
    const config = statusConfig[status as keyof typeof statusConfig];
    const IconComponent = config?.icon || Clock;
    return <IconComponent className="h-4 w-4" />;
  };

  const getDaysUntilDue = (dueDate: string) => {
    const due = new Date(dueDate);
    const today = new Date();
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getOverallProgress = () => {
    if (tasks.length === 0) return 0;
    const totalProgress = tasks.reduce((sum, task) => sum + task.progress, 0);
    return Math.round(totalProgress / tasks.length);
  };

  const getTaskStats = () => {
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === 'completed').length;
    const inProgress = tasks.filter(t => t.status === 'in-progress').length;
    const overdue = tasks.filter(t => {
      const daysUntilDue = getDaysUntilDue(t.dueDate);
      return daysUntilDue < 0 && t.status !== 'completed';
    }).length;
    
    return { total, completed, inProgress, overdue };
  };

  const stats = getTaskStats();
  const uniqueAssignees = Array.from(new Set(tasks.map(t => t.assignee)));

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Compliance Tasks</h1>
            <p className="text-gray-600 mt-1">
              Track and manage compliance remediation tasks
            </p>
          </div>
          <Button className="poligap-button-primary">
            <Plus className="h-4 w-4 mr-2" />
            Create Task
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Tasks</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
                </div>
                <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <CheckSquare className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">In Progress</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.inProgress}</p>
                </div>
                <div className="h-12 w-12 bg-orange-100 rounded-lg flex items-center justify-center">
                  <Clock className="h-6 w-6 text-orange-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Completed</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.completed}</p>
                </div>
                <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <CheckCircle2 className="h-6 w-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Overdue</p>
                  <p className="text-3xl font-bold text-red-600">{stats.overdue}</p>
                </div>
                <div className="h-12 w-12 bg-red-100 rounded-lg flex items-center justify-center">
                  <AlertTriangle className="h-6 w-6 text-red-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-3 top-3 text-gray-400" />
                  <Input
                    placeholder="Search tasks..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Status</option>
                <option value="todo">To Do</option>
                <option value="in-progress">In Progress</option>
                <option value="review">Review</option>
                <option value="completed">Completed</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Priority</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Assignees</option>
                {uniqueAssignees.map(assignee => (
                  <option key={assignee} value={assignee}>{assignee}</option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Task List */}
        <Card>
          <CardHeader>
            <CardTitle>Tasks ({filteredTasks.length})</CardTitle>
            <CardDescription>
              Manage compliance remediation and implementation tasks
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {filteredTasks.map((task) => {
                const daysUntilDue = getDaysUntilDue(task.dueDate);
                const isOverdue = daysUntilDue < 0 && task.status !== 'completed';
                const statusConfig_task = statusConfig[task.status];
                const priorityConfig_task = priorityConfig[task.priority];

                return (
                  <div
                    key={task.id}
                    className={`border rounded-lg p-4 hover:border-gray-300 transition-colors ${
                      isOverdue ? 'border-red-200 bg-red-50' : 'border-gray-200'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h4 className="font-medium text-gray-900">{task.title}</h4>
                          <Badge className={`${statusConfig_task.color} border`}>
                            <span className="flex items-center gap-1">
                              {getStatusIcon(task.status)}
                              {statusConfig_task.label}
                            </span>
                          </Badge>
                          <Badge className={`${priorityConfig_task.color} border`}>
                            {priorityConfig_task.label}
                          </Badge>
                          <Badge variant="outline">{task.framework}</Badge>
                        </div>
                        
                        <p className="text-gray-600 text-sm mb-3">{task.description}</p>
                        
                        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 text-sm">
                          <div>
                            <span className="text-gray-500">Assignee:</span>
                            <div className="flex items-center gap-1 mt-1">
                              <Users className="h-3 w-3 text-gray-400" />
                              <span className="font-medium">{task.assignee}</span>
                            </div>
                          </div>
                          
                          <div>
                            <span className="text-gray-500">Due Date:</span>
                            <div className="flex items-center gap-1 mt-1">
                              <Calendar className="h-3 w-3 text-gray-400" />
                              <span className={`font-medium ${isOverdue ? 'text-red-600' : ''}`}>
                                {new Date(task.dueDate).toLocaleDateString()}
                                {isOverdue && ` (${Math.abs(daysUntilDue)} days overdue)`}
                                {daysUntilDue > 0 && daysUntilDue <= 7 && ` (${daysUntilDue} days left)`}
                              </span>
                            </div>
                          </div>
                          
                          <div>
                            <span className="text-gray-500">Progress:</span>
                            <div className="mt-1">
                              <div className="flex items-center gap-2">
                                <Progress value={task.progress} className="h-1 flex-1" />
                                <span className="font-medium text-xs">{task.progress}%</span>
                              </div>
                            </div>
                          </div>
                          
                          <div>
                            <span className="text-gray-500">Effort:</span>
                            <div className="mt-1">
                              <span className="font-medium">
                                {task.actualHours || 0}/{task.estimatedHours}h
                              </span>
                            </div>
                          </div>
                          
                          <div>
                            <span className="text-gray-500">Category:</span>
                            <div className="mt-1">
                              <span className="font-medium">{task.category}</span>
                            </div>
                          </div>
                        </div>
                        
                        {task.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-3">
                            {task.tags.map((tag) => (
                              <Badge key={tag} variant="outline" className="text-xs">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                      
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>
                            <FileText className="h-4 w-4 mr-2" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Target className="h-4 w-4 mr-2" />
                            Update Progress
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Users className="h-4 w-4 mr-2" />
                            Reassign
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Calendar className="h-4 w-4 mr-2" />
                            Change Due Date
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                );
              })}
              
              {filteredTasks.length === 0 && (
                <div className="text-center py-12">
                  <CheckSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">No tasks found matching your criteria</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
