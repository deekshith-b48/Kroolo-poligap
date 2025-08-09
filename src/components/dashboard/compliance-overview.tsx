'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { 
  Shield, 
  AlertTriangle, 
  CheckCircle2, 
  TrendingUp,
  AlertCircle,
  Clock
} from 'lucide-react';
import { DashboardStats } from '@/types';

interface ComplianceOverviewProps {
  stats: DashboardStats;
}

const SEVERITY_COLORS = {
  critical: '#dc2626',
  high: '#ea580c',
  medium: '#d97706',
  low: '#65a30d',
};

const FRAMEWORK_COLORS = [
  '#3b82f6', // blue
  '#10b981', // emerald
  '#8b5cf6', // violet
  '#f59e0b', // amber
  '#ef4444', // red
  '#06b6d4', // cyan
  '#84cc16', // lime
  '#ec4899', // pink
];

export function ComplianceOverview({ stats }: ComplianceOverviewProps) {
  // Prepare data for charts
  const severityData = Object.entries(stats.gapsBySeverity).map(([severity, count]) => ({
    name: severity.charAt(0).toUpperCase() + severity.slice(1),
    value: count,
    color: SEVERITY_COLORS[severity as keyof typeof SEVERITY_COLORS],
  }));

  const frameworkData = Object.entries(stats.gapsByFramework)
    .filter(([, count]) => count > 0)
    .map(([framework, count]) => ({
      framework,
      gaps: count,
    }));

  const complianceProgress = [
    {
      framework: 'GDPR',
      score: 85,
      gaps: stats.gapsByFramework.GDPR,
      status: stats.gapsByFramework.GDPR === 0 ? 'compliant' : stats.gapsByFramework.GDPR <= 2 ? 'partial' : 'needs-work',
    },
    {
      framework: 'HIPAA',
      score: 78,
      gaps: stats.gapsByFramework.HIPAA,
      status: stats.gapsByFramework.HIPAA === 0 ? 'compliant' : stats.gapsByFramework.HIPAA <= 2 ? 'partial' : 'needs-work',
    },
    {
      framework: 'ISO27001',
      score: 72,
      gaps: stats.gapsByFramework.ISO27001,
      status: stats.gapsByFramework.ISO27001 === 0 ? 'compliant' : stats.gapsByFramework.ISO27001 <= 2 ? 'partial' : 'needs-work',
    },
    {
      framework: 'SOC2',
      score: 92,
      gaps: stats.gapsByFramework.SOC2,
      status: stats.gapsByFramework.SOC2 === 0 ? 'compliant' : stats.gapsByFramework.SOC2 <= 2 ? 'partial' : 'needs-work',
    },
  ];

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'compliant':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'partial':
        return <AlertTriangle className="h-4 w-4 text-orange-500" />;
      default:
        return <AlertCircle className="h-4 w-4 text-red-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'compliant':
        return 'text-green-600';
      case 'partial':
        return 'text-orange-600';
      default:
        return 'text-red-600';
    }
  };

  return (
    <div className="space-y-6">
      {/* Overall Compliance Score */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-blue-600" />
            Overall Compliance Score
          </CardTitle>
          <CardDescription>
            Your organization's compliance health across all frameworks
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="text-3xl font-bold text-blue-600">{stats.complianceScore}%</span>
              <TrendingUp className="h-5 w-5 text-green-500" />
              <span className="text-sm text-green-600">+5% this month</span>
            </div>
            <Button variant="outline" size="sm">
              View Report
            </Button>
          </div>
          <Progress value={stats.complianceScore} className="h-2" />
          <div className="flex justify-between text-sm text-gray-600 mt-2">
            <span>Good progress</span>
            <span>Target: 90%</span>
          </div>
        </CardContent>
      </Card>

      {/* Framework-specific Compliance */}
      <Card>
        <CardHeader>
          <CardTitle>Compliance by Framework</CardTitle>
          <CardDescription>
            Detailed breakdown of compliance status for each framework
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {complianceProgress.map((item) => (
            <div key={item.framework} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{item.framework}</span>
                  {getStatusIcon(item.status)}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-medium ${getStatusColor(item.status)}`}>
                    {item.score}%
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {item.gaps} gaps
                  </Badge>
                </div>
              </div>
              <Progress value={item.score} className="h-1.5" />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gaps by Severity */}
        <Card>
          <CardHeader>
            <CardTitle>Gaps by Severity</CardTitle>
            <CardDescription>
              Distribution of compliance gaps by severity level
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={severityData}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {severityData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="grid grid-cols-2 gap-2 mt-4">
              {severityData.map((item) => (
                <div key={item.name} className="flex items-center gap-2 text-sm">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: item.color }}
                  />
                  <span>{item.name}: {item.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Gaps by Framework */}
        <Card>
          <CardHeader>
            <CardTitle>Active Gaps by Framework</CardTitle>
            <CardDescription>
              Number of open compliance gaps per framework
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={frameworkData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="framework" 
                  tick={{ fontSize: 12 }}
                  angle={-45}
                  textAnchor="end"
                  height={60}
                />
                <YAxis />
                <Tooltip />
                <Bar dataKey="gaps" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Action Items */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-orange-500" />
            Priority Action Items
          </CardTitle>
          <CardDescription>
            Critical compliance gaps that need immediate attention
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {stats.gapsBySeverity.critical > 0 && (
              <div className="flex items-center justify-between p-3 border border-red-200 bg-red-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <AlertCircle className="h-5 w-5 text-red-500" />
                  <div>
                    <p className="font-medium text-red-900">
                      {stats.gapsBySeverity.critical} Critical Gaps
                    </p>
                    <p className="text-sm text-red-700">
                      Require immediate attention to maintain compliance
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm" className="border-red-300 text-red-700">
                  Review Now
                </Button>
              </div>
            )}
            
            {stats.gapsBySeverity.high > 0 && (
              <div className="flex items-center justify-between p-3 border border-orange-200 bg-orange-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-orange-500" />
                  <div>
                    <p className="font-medium text-orange-900">
                      {stats.gapsBySeverity.high} High Priority Gaps
                    </p>
                    <p className="text-sm text-orange-700">
                      Should be addressed within 30 days
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm" className="border-orange-300 text-orange-700">
                  Schedule Fix
                </Button>
              </div>
            )}

            {stats.gapsBySeverity.critical === 0 && stats.gapsBySeverity.high === 0 && (
              <div className="flex items-center gap-3 p-3 border border-green-200 bg-green-50 rounded-lg">
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                <div>
                  <p className="font-medium text-green-900">No Critical Issues</p>
                  <p className="text-sm text-green-700">
                    All high-priority compliance items are addressed
                  </p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
