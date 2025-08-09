import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  AreaChart, 
  Area, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
  ComposedChart
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Shield,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Users,
  FileText,
  BarChart3,
  Eye,
  Zap,
  Target,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Minus
} from 'lucide-react';

// Real-time data simulation
function useRealTimeData<T>(initialData: T, updateInterval: number = 5000): T {
  const [data, setData] = useState<T>(initialData);

  useEffect(() => {
    const interval = setInterval(() => {
      setData(prev => {
        if (Array.isArray(prev)) {
          return prev.map(item => ({
            ...item,
            value: typeof item.value === 'number' 
              ? Math.max(0, item.value + (Math.random() - 0.5) * 10)
              : item.value
          })) as T;
        }
        return prev;
      });
    }, updateInterval);

    return () => clearInterval(interval);
  }, [updateInterval]);

  return data;
}

// Metric Card Component
interface MetricCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeType?: 'increase' | 'decrease' | 'neutral';
  icon: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'danger';
  loading?: boolean;
  onClick?: () => void;
}

function MetricCard({ 
  title, 
  value, 
  change, 
  changeType = 'neutral', 
  icon, 
  variant = 'default',
  loading = false,
  onClick
}: MetricCardProps) {
  const variantStyles = {
    default: 'border-neutral-200 bg-neutral-white',
    success: 'border-accent-green-200 bg-accent-green-50',
    warning: 'border-yellow-200 bg-yellow-50',
    danger: 'border-secondary-200 bg-secondary-50'
  };

  const iconStyles = {
    default: 'text-primary-500 bg-primary-50',
    success: 'text-accent-green-600 bg-accent-green-100',
    warning: 'text-yellow-600 bg-yellow-100',
    danger: 'text-secondary-600 bg-secondary-100'
  };

  const ChangeIcon = changeType === 'increase' ? ArrowUpRight 
    : changeType === 'decrease' ? ArrowDownRight 
    : Minus;

  return (
    <Card 
      variant="default" 
      hover={!!onClick}
      className={`${variantStyles[variant]} transition-all duration-base ${onClick ? 'cursor-pointer' : ''}`}
      onClick={onClick}
    >
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-neutral-600">{title}</p>
            <div className="flex items-center gap-2">
              {loading ? (
                <div className="animate-pulse bg-neutral-200 h-8 w-20 rounded"></div>
              ) : (
                <p className="text-2xl font-bold text-neutral-900">{value}</p>
              )}
              {change !== undefined && (
                <div className={`flex items-center text-xs font-medium ${
                  changeType === 'increase' ? 'text-accent-green-600' :
                  changeType === 'decrease' ? 'text-secondary-600' :
                  'text-neutral-500'
                }`}>
                  <ChangeIcon className="w-3 h-3 mr-1" />
                  {Math.abs(change)}%
                </div>
              )}
            </div>
          </div>
          <div className={`w-12 h-12 rounded-design-lg flex items-center justify-center ${iconStyles[variant]}`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Chart Card Component
interface ChartCardProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  loading?: boolean;
}

function ChartCard({ title, description, children, actions, loading }: ChartCardProps) {
  return (
    <Card variant="default" className="h-full">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle level={4}>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        {loading ? (
          <div className="h-64 flex items-center justify-center">
            <div className="animate-spin w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full"></div>
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}

// Main Dynamic Dashboard Component
export function DynamicDashboard() {
  const [timeRange, setTimeRange] = useState('7d');
  const [refreshInterval, setRefreshInterval] = useState(5000);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Mock real-time data
  const complianceData = useRealTimeData([
    { month: 'Jan', score: 65, gaps: 23, resolved: 12 },
    { month: 'Feb', score: 72, gaps: 18, resolved: 15 },
    { month: 'Mar', score: 78, gaps: 15, resolved: 18 },
    { month: 'Apr', score: 82, gaps: 12, resolved: 20 },
    { month: 'May', score: 85, gaps: 10, resolved: 22 },
    { month: 'Jun', score: 88, gaps: 8, resolved: 25 }
  ], refreshInterval);

  const riskDistribution = useRealTimeData([
    { name: 'High Risk', value: 8, color: 'rgb(239, 68, 68)' },
    { name: 'Medium Risk', value: 15, color: 'rgb(245, 158, 11)' },
    { name: 'Low Risk', value: 12, color: 'rgb(34, 197, 94)' }
  ], refreshInterval);

  const taskProgress = useRealTimeData([
    { name: 'Documentation', completed: 85, total: 100 },
    { name: 'Implementation', completed: 62, total: 100 },
    { name: 'Review', completed: 78, total: 100 },
    { name: 'Testing', completed: 45, total: 100 }
  ], refreshInterval);

  // Calculated metrics
  const metrics = useMemo(() => {
    const latestData = complianceData[complianceData.length - 1];
    const previousData = complianceData[complianceData.length - 2];
    
    return {
      overallScore: {
        value: latestData?.score || 0,
        change: previousData ? ((latestData.score - previousData.score) / previousData.score) * 100 : 0
      },
      totalGaps: {
        value: latestData?.gaps || 0,
        change: previousData ? ((previousData.gaps - latestData.gaps) / previousData.gaps) * 100 : 0
      },
      resolvedIssues: {
        value: latestData?.resolved || 0,
        change: previousData ? ((latestData.resolved - previousData.resolved) / previousData.resolved) * 100 : 0
      },
      activeWorkflows: {
        value: 12,
        change: 8.5
      }
    };
  }, [complianceData]);

  return (
    <div className="space-y-6 p-6 bg-neutral-50 min-h-screen">
      {/* Header Controls */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 font-primary">
            Live Compliance Dashboard
          </h1>
          <p className="text-neutral-600 mt-1">
            Real-time monitoring and analytics for your compliance program
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <select 
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="px-3 py-2 border border-neutral-200 rounded-design-md bg-neutral-white text-sm"
          >
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
          
          <Button
            variant={autoRefresh ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
            leftIcon={<Activity className="w-4 h-4" />}
          >
            {autoRefresh ? 'Live' : 'Paused'}
          </Button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="Compliance Score"
          value={`${metrics.overallScore.value}%`}
          change={metrics.overallScore.change}
          changeType={metrics.overallScore.change > 0 ? 'increase' : 'decrease'}
          icon={<Shield className="w-6 h-6" />}
          variant="success"
        />
        
        <MetricCard
          title="Open Gaps"
          value={metrics.totalGaps.value}
          change={metrics.totalGaps.change}
          changeType={metrics.totalGaps.change > 0 ? 'increase' : 'decrease'}
          icon={<AlertTriangle className="w-6 h-6" />}
          variant={metrics.totalGaps.value > 20 ? 'danger' : 'warning'}
        />
        
        <MetricCard
          title="Resolved Issues"
          value={metrics.resolvedIssues.value}
          change={metrics.resolvedIssues.change}
          changeType={metrics.resolvedIssues.change > 0 ? 'increase' : 'decrease'}
          icon={<CheckCircle2 className="w-6 h-6" />}
          variant="success"
        />
        
        <MetricCard
          title="Active Workflows"
          value={metrics.activeWorkflows.value}
          change={metrics.activeWorkflows.change}
          changeType="increase"
          icon={<Zap className="w-6 h-6" />}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Compliance Trend */}
        <div className="lg:col-span-2">
          <ChartCard
            title="Compliance Trend"
            description="Score progression and gap resolution over time"
            actions={
              <Button variant="ghost" size="sm" leftIcon={<Eye className="w-4 h-4" />}>
                View Details
              </Button>
            }
          >
            <ResponsiveContainer width="100%" height={300}>
              <ComposedChart data={complianceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(229, 231, 235)" />
                <XAxis dataKey="month" stroke="rgb(107, 114, 128)" fontSize={12} />
                <YAxis stroke="rgb(107, 114, 128)" fontSize={12} />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'rgb(255, 255, 255)',
                    border: '1px solid rgb(229, 231, 235)',
                    borderRadius: '8px',
                    boxShadow: 'rgba(0, 0, 0, 0.1) 0px 4px 6px -1px'
                  }}
                />
                <Area 
                  type="monotone" 
                  dataKey="score" 
                  fill="rgb(99, 102, 241)" 
                  fillOpacity={0.1}
                  stroke="rgb(99, 102, 241)"
                  strokeWidth={3}
                />
                <Bar dataKey="resolved" fill="rgb(34, 197, 94)" radius={[4, 4, 0, 0]} />
                <Line 
                  type="monotone" 
                  dataKey="gaps" 
                  stroke="rgb(239, 68, 68)"
                  strokeWidth={2}
                  dot={{ fill: 'rgb(239, 68, 68)', strokeWidth: 2, r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* Risk Distribution */}
        <ChartCard
          title="Risk Distribution"
          description="Current risk levels across all areas"
        >
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={riskDistribution}
                cx="50%"
                cy="50%"
                outerRadius={80}
                innerRadius={40}
                paddingAngle={5}
                dataKey="value"
              >
                {riskDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-4 space-y-2">
            {riskDistribution.map((item, index) => (
              <div key={index} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-neutral-700">{item.name}</span>
                </div>
                <span className="font-medium text-neutral-900">{item.value}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Task Progress */}
      <ChartCard
        title="Implementation Progress"
        description="Progress across different compliance areas"
        actions={
          <Button variant="outline" size="sm" leftIcon={<Target className="w-4 h-4" />}>
            Manage Tasks
          </Button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {taskProgress.map((task, index) => (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-neutral-700">{task.name}</span>
                <span className="text-sm text-neutral-500">{task.completed}%</span>
              </div>
              <div className="w-full bg-neutral-200 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-primary-500 to-accent-blue-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${task.completed}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </ChartCard>

      {/* Activity Feed */}
      <Card variant="default">
        <CardHeader>
          <CardTitle level={4}>Recent Activity</CardTitle>
          <CardDescription>Latest updates and system events</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[
              { type: 'success', message: 'GDPR assessment completed', time: '2 minutes ago', icon: CheckCircle2 },
              { type: 'warning', message: 'New compliance gap identified', time: '15 minutes ago', icon: AlertTriangle },
              { type: 'info', message: 'Workflow "Document Review" started', time: '1 hour ago', icon: Activity },
              { type: 'success', message: 'Security policy updated', time: '3 hours ago', icon: Shield },
            ].map((activity, index) => {
              const Icon = activity.icon;
              const typeStyles = {
                success: 'text-accent-green-600 bg-accent-green-50',
                warning: 'text-yellow-600 bg-yellow-50',
                info: 'text-accent-blue-600 bg-accent-blue-50'
              };
              
              return (
                <div key={index} className="flex items-center gap-3 p-3 rounded-design-md hover:bg-neutral-50 transition-colors">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${typeStyles[activity.type as keyof typeof typeStyles]}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-neutral-900">{activity.message}</p>
                    <p className="text-xs text-neutral-500">{activity.time}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
