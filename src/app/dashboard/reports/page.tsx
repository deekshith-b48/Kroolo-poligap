'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, 
  Download, 
  Calendar,
  Filter,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Share2,
  Eye,
  BarChart3,
  PieChart
} from 'lucide-react';
import { LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart as RechartsPie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadialBarChart, RadialBar } from 'recharts';

interface Report {
  id: string;
  title: string;
  type: 'compliance-summary' | 'gap-analysis' | 'remediation-progress' | 'audit-trail' | 'custom';
  framework: string;
  status: 'draft' | 'final' | 'archived';
  createdBy: string;
  createdAt: string;
  lastModified: string;
  size: string;
  description: string;
  recipients: string[];
  schedule?: 'weekly' | 'monthly' | 'quarterly';
}

const mockReports: Report[] = [
  {
    id: '1',
    title: 'Q4 2024 GDPR Compliance Summary',
    type: 'compliance-summary',
    framework: 'GDPR',
    status: 'final',
    createdBy: 'Sarah Johnson',
    createdAt: '2024-01-15',
    lastModified: '2024-01-15',
    size: '2.4 MB',
    description: 'Comprehensive quarterly compliance summary with gap analysis and remediation progress',
    recipients: ['legal@company.com', 'ceo@company.com', 'dpo@company.com'],
    schedule: 'quarterly'
  },
  {
    id: '2',
    title: 'Data Processing Activities Audit',
    type: 'audit-trail',
    framework: 'GDPR',
    status: 'final',
    createdBy: 'Mike Chen',
    createdAt: '2024-01-10',
    lastModified: '2024-01-12',
    size: '1.8 MB',
    description: 'Detailed audit of all data processing activities and Article 30 compliance',
    recipients: ['audit@company.com', 'dpo@company.com']
  },
  {
    id: '3',
    title: 'Remediation Progress Report',
    type: 'remediation-progress',
    framework: 'GDPR',
    status: 'draft',
    createdBy: 'Lisa Park',
    createdAt: '2024-01-12',
    lastModified: '2024-01-14',
    size: '3.1 MB',
    description: 'Monthly progress update on ongoing remediation activities and task completion',
    recipients: ['project-team@company.com'],
    schedule: 'monthly'
  },
  {
    id: '4',
    title: 'HIPAA Security Assessment',
    type: 'gap-analysis',
    framework: 'HIPAA',
    status: 'final',
    createdBy: 'David Kumar',
    createdAt: '2024-01-08',
    lastModified: '2024-01-09',
    size: '4.2 MB',
    description: 'Technical and administrative safeguards assessment for healthcare data',
    recipients: ['security@company.com', 'compliance@company.com']
  },
  {
    id: '5',
    title: 'ISO27001 Readiness Assessment',
    type: 'compliance-summary',
    framework: 'ISO27001',
    status: 'draft',
    createdBy: 'Emily Rodriguez',
    createdAt: '2024-01-14',
    lastModified: '2024-01-14',
    size: '1.9 MB',
    description: 'Preliminary assessment of information security management system',
    recipients: ['security@company.com']
  }
];

// Mock analytics data
const complianceScoreData = [
  { month: 'Jul', GDPR: 65, HIPAA: 58, ISO27001: 45 },
  { month: 'Aug', GDPR: 68, HIPAA: 62, ISO27001: 52 },
  { month: 'Sep', GDPR: 71, HIPAA: 65, ISO27001: 58 },
  { month: 'Oct', GDPR: 74, HIPAA: 68, ISO27001: 63 },
  { month: 'Nov', GDPR: 76, HIPAA: 71, ISO27001: 67 },
  { month: 'Dec', GDPR: 78, HIPAA: 74, ISO27001: 72 }
];

const gapDistributionData = [
  { name: 'Documentation', value: 8, color: '#3b82f6' },
  { name: 'Technical Controls', value: 6, color: '#ef4444' },
  { name: 'Training', value: 4, color: '#f59e0b' },
  { name: 'Policies', value: 3, color: '#10b981' },
  { name: 'Monitoring', value: 2, color: '#8b5cf6' }
];

const remediationProgressData = [
  { category: 'High Priority', completed: 12, total: 15, percentage: 80 },
  { category: 'Medium Priority', completed: 18, total: 22, percentage: 82 },
  { category: 'Low Priority', completed: 8, total: 10, percentage: 80 }
];

export default function ReportsPage() {
  const [reports, setReports] = useState<Report[]>(mockReports);
  const [selectedFramework, setSelectedFramework] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  const reportTypeConfig = {
    'compliance-summary': { label: 'Compliance Summary', icon: BarChart3, color: 'bg-blue-100 text-blue-800' },
    'gap-analysis': { label: 'Gap Analysis', icon: AlertTriangle, color: 'bg-orange-100 text-orange-800' },
    'remediation-progress': { label: 'Remediation Progress', icon: TrendingUp, color: 'bg-green-100 text-green-800' },
    'audit-trail': { label: 'Audit Trail', icon: FileText, color: 'bg-purple-100 text-purple-800' },
    'custom': { label: 'Custom Report', icon: PieChart, color: 'bg-gray-100 text-gray-800' }
  };

  const statusConfig = {
    'draft': { label: 'Draft', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
    'final': { label: 'Final', color: 'bg-green-100 text-green-800', icon: CheckCircle2 },
    'archived': { label: 'Archived', color: 'bg-gray-100 text-gray-800', icon: FileText }
  };

  const filteredReports = reports.filter(report => {
    const matchesFramework = selectedFramework === 'all' || report.framework === selectedFramework;
    const matchesType = selectedType === 'all' || report.type === selectedType;
    const matchesStatus = selectedStatus === 'all' || report.status === selectedStatus;
    return matchesFramework && matchesType && matchesStatus;
  });

  const getReportStats = () => {
    const total = reports.length;
    const final = reports.filter(r => r.status === 'final').length;
    const draft = reports.filter(r => r.status === 'draft').length;
    const scheduled = reports.filter(r => r.schedule).length;
    return { total, final, draft, scheduled };
  };

  const stats = getReportStats();

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Compliance Reports</h1>
            <p className="text-gray-600 mt-1">
              Generate, schedule, and manage compliance reports
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline">
              <Calendar className="h-4 w-4 mr-2" />
              Schedule Report
            </Button>
            <Button className="poligap-button-primary">
              <FileText className="h-4 w-4 mr-2" />
              Create Report
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Reports</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
                </div>
                <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <FileText className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Final Reports</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.final}</p>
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
                  <p className="text-sm font-medium text-gray-600">Draft Reports</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.draft}</p>
                </div>
                <div className="h-12 w-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <Clock className="h-6 w-6 text-yellow-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Scheduled</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.scheduled}</p>
                </div>
                <div className="h-12 w-12 bg-purple-100 rounded-lg flex items-center justify-center">
                  <Calendar className="h-6 w-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Analytics Dashboard */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Compliance Score Trends */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Compliance Score Trends</CardTitle>
              <CardDescription>
                Track compliance improvements across frameworks
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={complianceScoreData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="GDPR" stroke="#3b82f6" strokeWidth={2} />
                  <Line type="monotone" dataKey="HIPAA" stroke="#ef4444" strokeWidth={2} />
                  <Line type="monotone" dataKey="ISO27001" stroke="#10b981" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Gap Distribution */}
          <Card>
            <CardHeader>
              <CardTitle>Gap Distribution</CardTitle>
              <CardDescription>
                Current gaps by category
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <RechartsPie>
                  <RechartsPie
                    data={gapDistributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    dataKey="value"
                  >
                    {gapDistributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </RechartsPie>
                  <Tooltip />
                </RechartsPie>
              </ResponsiveContainer>
              <div className="mt-4 space-y-2">
                {gapDistributionData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.name}</span>
                    </div>
                    <span className="font-medium">{item.value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Remediation Progress */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Remediation Progress by Priority</CardTitle>
              <CardDescription>
                Track completion status of remediation tasks
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={remediationProgressData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="category" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="completed" fill="#10b981" name="Completed" />
                  <Bar dataKey="total" fill="#e5e7eb" name="Total" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-700">Filters:</span>
              </div>
              
              <select
                value={selectedFramework}
                onChange={(e) => setSelectedFramework(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Frameworks</option>
                <option value="GDPR">GDPR</option>
                <option value="HIPAA">HIPAA</option>
                <option value="ISO27001">ISO27001</option>
                <option value="SOC2">SOC2</option>
                <option value="PCI-DSS">PCI-DSS</option>
              </select>

              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Types</option>
                <option value="compliance-summary">Compliance Summary</option>
                <option value="gap-analysis">Gap Analysis</option>
                <option value="remediation-progress">Remediation Progress</option>
                <option value="audit-trail">Audit Trail</option>
                <option value="custom">Custom Report</option>
              </select>

              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Status</option>
                <option value="draft">Draft</option>
                <option value="final">Final</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Reports List */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Reports ({filteredReports.length})</CardTitle>
            <CardDescription>
              Manage and download compliance reports
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {filteredReports.map((report) => {
                const typeConfig = reportTypeConfig[report.type];
                const statusConfig_report = statusConfig[report.status];
                const TypeIcon = typeConfig.icon;
                const StatusIcon = statusConfig_report.icon;

                return (
                  <div
                    key={report.id}
                    className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <div className={`p-2 rounded-lg ${typeConfig.color}`}>
                            <TypeIcon className="h-4 w-4" />
                          </div>
                          <h4 className="font-medium text-gray-900">{report.title}</h4>
                          <Badge className={`${statusConfig_report.color} border`}>
                            <span className="flex items-center gap-1">
                              <StatusIcon className="h-3 w-3" />
                              {statusConfig_report.label}
                            </span>
                          </Badge>
                          <Badge variant="outline">{report.framework}</Badge>
                          {report.schedule && (
                            <Badge variant="outline" className="bg-blue-50 text-blue-700">
                              {report.schedule}
                            </Badge>
                          )}
                        </div>
                        
                        <p className="text-gray-600 text-sm mb-3">{report.description}</p>
                        
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <span className="text-gray-500">Created by:</span>
                            <span className="ml-1 font-medium">{report.createdBy}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Created:</span>
                            <span className="ml-1 font-medium">
                              {new Date(report.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-500">Size:</span>
                            <span className="ml-1 font-medium">{report.size}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Recipients:</span>
                            <span className="ml-1 font-medium">{report.recipients.length}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Share2 className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
              
              {filteredReports.length === 0 && (
                <div className="text-center py-12">
                  <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">No reports found matching your criteria</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
