'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Shield, 
  AlertTriangle, 
  CheckCircle2, 
  FileText, 
  Download,
  TrendingUp,
  Clock,
  Users,
  Target,
  ArrowRight,
  Eye,
  Calendar
} from 'lucide-react';
import { LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

interface ComplianceGap {
  id: string;
  title: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
  category: string;
  requirement: string;
  currentState: string;
  targetState: string;
  effort: string;
  timeline: string;
  responsible: string;
  impact: number;
}

interface ComplianceResult {
  framework: string;
  overallScore: number;
  totalGaps: number;
  criticalGaps: number;
  gaps: ComplianceGap[];
  categories: {
    name: string;
    score: number;
    gaps: number;
  }[];
}

const mockComplianceData: ComplianceResult = {
  framework: 'GDPR',
  overallScore: 72,
  totalGaps: 23,
  criticalGaps: 5,
  gaps: [
    {
      id: '1',
      title: 'Data Processing Record Maintenance',
      description: 'Article 30 requires maintaining records of processing activities. Current documentation is incomplete.',
      severity: 'high',
      category: 'Documentation',
      requirement: 'Article 30 - Records of processing activities',
      currentState: 'Partial documentation exists for major processing activities',
      targetState: 'Complete records for all processing activities including lawful basis',
      effort: '3-4 weeks',
      timeline: '30 days',
      responsible: 'Data Protection Officer',
      impact: 85
    },
    {
      id: '2',
      title: 'Cookie Consent Management',
      description: 'Current cookie implementation lacks proper consent mechanisms for non-essential cookies.',
      severity: 'high',
      category: 'Consent Management',
      requirement: 'Article 7 - Conditions for consent',
      currentState: 'Basic cookie notice without granular consent',
      targetState: 'Granular consent with clear opt-in/opt-out mechanisms',
      effort: '2-3 weeks',
      timeline: '21 days',
      responsible: 'Development Team',
      impact: 75
    },
    {
      id: '3',
      title: 'Data Subject Rights Implementation',
      description: 'Automated systems for handling data subject requests are not fully implemented.',
      severity: 'medium',
      category: 'Data Subject Rights',
      requirement: 'Articles 15-22 - Data subject rights',
      currentState: 'Manual process for handling requests',
      targetState: 'Automated workflow with 30-day response tracking',
      effort: '4-6 weeks',
      timeline: '45 days',
      responsible: 'Legal & IT Teams',
      impact: 60
    },
    {
      id: '4',
      title: 'Privacy Impact Assessments',
      description: 'Systematic process for conducting PIAs for high-risk processing is missing.',
      severity: 'medium',
      category: 'Privacy Management',
      requirement: 'Article 35 - Data protection impact assessment',
      currentState: 'Ad-hoc privacy reviews',
      targetState: 'Systematic PIA process with templates and triggers',
      effort: '2-3 weeks',
      timeline: '30 days',
      responsible: 'Data Protection Officer',
      impact: 55
    },
    {
      id: '5',
      title: 'Vendor Data Processing Agreements',
      description: 'Several vendor contracts lack proper data processing agreements as required by GDPR.',
      severity: 'high',
      category: 'Third Party Management',
      requirement: 'Article 28 - Processor agreements',
      currentState: 'Some vendors have basic agreements',
      targetState: 'All vendors have compliant data processing agreements',
      effort: '3-4 weeks',
      timeline: '45 days',
      responsible: 'Legal Team',
      impact: 70
    }
  ],
  categories: [
    { name: 'Documentation', score: 65, gaps: 6 },
    { name: 'Consent Management', score: 45, gaps: 4 },
    { name: 'Data Subject Rights', score: 70, gaps: 5 },
    { name: 'Privacy Management', score: 80, gaps: 3 },
    { name: 'Third Party Management', score: 55, gaps: 5 }
  ]
};

const trendData = [
  { month: 'Jan', score: 45 },
  { month: 'Feb', score: 52 },
  { month: 'Mar', score: 58 },
  { month: 'Apr', score: 65 },
  { month: 'May', score: 70 },
  { month: 'Jun', score: 72 }
];

const severityData = [
  { name: 'High', value: 5, color: '#ef4444' },
  { name: 'Medium', value: 12, color: '#f59e0b' },
  { name: 'Low', value: 6, color: '#10b981' }
];

export default function ComplianceAnalysisPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
      <ComplianceAnalysisPageContent />
    </Suspense>
  );
}

function ComplianceAnalysisPageContent() {
  const searchParams = useSearchParams();
  const framework = searchParams.get('framework') || 'GDPR';
  const [selectedGap, setSelectedGap] = useState<ComplianceGap | null>(null);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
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

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'high':
        return <AlertTriangle className="h-4 w-4" />;
      case 'medium':
        return <Clock className="h-4 w-4" />;
      case 'low':
        return <CheckCircle2 className="h-4 w-4" />;
      default:
        return null;
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              {framework} Compliance Analysis
            </h1>
            <p className="text-gray-600 mt-1">
              Comprehensive analysis results and remediation recommendations
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export Report
            </Button>
            <Button className="poligap-button-primary">
              <Target className="h-4 w-4 mr-2" />
              Generate Action Plan
            </Button>
          </div>
        </div>

        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Overall Score</p>
                  <p className="text-3xl font-bold text-gray-900">
                    {mockComplianceData.overallScore}%
                  </p>
                </div>
                <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Shield className="h-6 w-6 text-blue-600" />
                </div>
              </div>
              <div className="mt-4">
                <Progress value={mockComplianceData.overallScore} className="h-2" />
                <p className="text-xs text-gray-500 mt-2">
                  +8% from last assessment
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Gaps</p>
                  <p className="text-3xl font-bold text-gray-900">
                    {mockComplianceData.totalGaps}
                  </p>
                </div>
                <div className="h-12 w-12 bg-orange-100 rounded-lg flex items-center justify-center">
                  <AlertTriangle className="h-6 w-6 text-orange-600" />
                </div>
              </div>
              <div className="mt-4">
                <p className="text-xs text-gray-500">
                  -{mockComplianceData.criticalGaps} critical issues to address
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Avg. Timeline</p>
                  <p className="text-3xl font-bold text-gray-900">34</p>
                  <p className="text-sm text-gray-500">days</p>
                </div>
                <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <Calendar className="h-6 w-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Est. Effort</p>
                  <p className="text-3xl font-bold text-gray-900">16</p>
                  <p className="text-sm text-gray-500">weeks</p>
                </div>
                <div className="h-12 w-12 bg-purple-100 rounded-lg flex items-center justify-center">
                  <TrendingUp className="h-6 w-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Charts */}
          <div className="lg:col-span-2 space-y-6">
            {/* Compliance Trend */}
            <Card>
              <CardHeader>
                <CardTitle>Compliance Score Trend</CardTitle>
                <CardDescription>
                  Monthly improvement in compliance score
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={trendData}>
                    <defs>
                      <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="month" />
                    <YAxis />
                    <CartesianGrid strokeDasharray="3 3" />
                    <Tooltip />
                    <Area type="monotone" dataKey="score" stroke="#3b82f6" fillOpacity={1} fill="url(#colorScore)" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Category Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle>Category Performance</CardTitle>
                <CardDescription>
                  Compliance score by category
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={mockComplianceData.categories}>
                    <XAxis dataKey="name" />
                    <YAxis />
                    <CartesianGrid strokeDasharray="3 3" />
                    <Tooltip />
                    <Bar dataKey="score" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Severity Distribution */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Gap Severity</CardTitle>
                <CardDescription>
                  Distribution of compliance gaps by severity
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={severityData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {severityData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-4 space-y-2">
                  {severityData.map((item) => (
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

            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button variant="outline" className="w-full justify-start">
                  <FileText className="h-4 w-4 mr-2" />
                  View Detailed Report
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  <Users className="h-4 w-4 mr-2" />
                  Assign Responsibilities
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  <Calendar className="h-4 w-4 mr-2" />
                  Schedule Reviews
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Compliance Gaps List */}
        <Card>
          <CardHeader>
            <CardTitle>Identified Compliance Gaps</CardTitle>
            <CardDescription>
              Detailed analysis of areas requiring attention
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {mockComplianceData.gaps.map((gap) => (
                <div
                  key={gap.id}
                  className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors cursor-pointer"
                  onClick={() => setSelectedGap(gap)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h4 className="font-medium text-gray-900">{gap.title}</h4>
                        <Badge className={`${getSeverityColor(gap.severity)} border`}>
                          <span className="flex items-center gap-1">
                            {getSeverityIcon(gap.severity)}
                            {gap.severity.toUpperCase()}
                          </span>
                        </Badge>
                        <Badge variant="outline">{gap.category}</Badge>
                      </div>
                      <p className="text-gray-600 text-sm mb-3">{gap.description}</p>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="text-gray-500">Timeline:</span>
                          <span className="ml-1 font-medium">{gap.timeline}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">Effort:</span>
                          <span className="ml-1 font-medium">{gap.effort}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">Responsible:</span>
                          <span className="ml-1 font-medium">{gap.responsible}</span>
                        </div>
                        <div>
                          <span className="text-gray-500">Impact:</span>
                          <span className="ml-1 font-medium">{gap.impact}%</span>
                        </div>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm">
                      <Eye className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Gap Detail Modal would go here */}
        {selectedGap && (
          <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
            <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>{selectedGap.title}</CardTitle>
                    <CardDescription className="mt-1">
                      {selectedGap.requirement}
                    </CardDescription>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => setSelectedGap(null)}
                  >
                    ×
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Description</h4>
                  <p className="text-gray-600">{selectedGap.description}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Current State</h4>
                    <p className="text-gray-600 text-sm">{selectedGap.currentState}</p>
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Target State</h4>
                    <p className="text-gray-600 text-sm">{selectedGap.targetState}</p>
                  </div>
                </div>

                <div className="flex gap-4 pt-4 border-t">
                  <Button variant="outline" className="flex-1">
                    Create Task
                  </Button>
                  <Button className="flex-1 poligap-button-primary">
                    Generate Action Plan
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
