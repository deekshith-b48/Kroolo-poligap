'use client';

import React, { useState } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { ComplianceScoreCard } from '@/components/Dashboard/ComplianceScoreCard';
import { PlatformMatrix } from '@/components/Dashboard/PlatformMatrix';
import { ActionQueue } from '@/components/Dashboard/ActionQueue';
import { WorkflowEngineProvider } from '@/components/workflow/workflow-engine';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Play,
  Zap,
  BarChart3,
  Users,
  Settings,
  Download,
  Bell,
  Shield,
  FileText,
  Database,
  Brain
} from 'lucide-react';

interface PolicyAnalyzerPageProps {
  // Props for different analysis modes
  mode?: 'dashboard' | 'analysis' | 'results';
}

function PolicyAnalyzerContent({ mode = 'dashboard' }: PolicyAnalyzerPageProps) {
  const [activeTab, setActiveTab] = useState('overview');
  const [isAnalysisRunning, setIsAnalysisRunning] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);

  const handleStartAnalysis = () => {
    setIsAnalysisRunning(true);
    setAnalysisProgress(0);
    
    // Simulate analysis progress
    const interval = setInterval(() => {
      setAnalysisProgress(prev => {
        if (prev >= 100) {
          setIsAnalysisRunning(false);
          clearInterval(interval);
          return 100;
        }
        return prev + Math.random() * 10;
      });
    }, 500);
  };

  const quickActions = [
    {
      title: 'Run AI Analysis',
      description: 'Start comprehensive AI-powered policy analysis',
      icon: Brain,
      color: 'bg-primary-500',
      action: handleStartAnalysis,
      disabled: isAnalysisRunning
    },
    {
      title: 'Generate Report',
      description: 'Export detailed compliance report',
      icon: BarChart3,
      color: 'bg-success-500',
      action: () => console.log('Generate report')
    },
    {
      title: 'Send Notifications',
      description: 'Notify stakeholders of policy updates',
      icon: Bell,
      color: 'bg-warning-500',
      action: () => console.log('Send notifications')
    },
    {
      title: 'Configure Platforms',
      description: 'Manage platform connections',
      icon: Settings,
      color: 'bg-neutral-500',
      action: () => console.log('Configure platforms')
    }
  ];

  const recentAnalyses = [
    {
      id: '1',
      name: 'GDPR Compliance Scan',
      platform: 'GitHub + Notion',
      completedAt: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2 hours ago
      score: 87,
      issues: 12,
      status: 'completed'
    },
    {
      id: '2', 
      name: 'SOC 2 Policy Review',
      platform: 'Confluence',
      completedAt: new Date(Date.now() - 1000 * 60 * 60 * 24), // 1 day ago
      score: 92,
      issues: 3,
      status: 'completed'
    },
    {
      id: '3',
      name: 'HIPAA Assessment',
      platform: 'SharePoint',
      completedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3), // 3 days ago
      score: 76,
      issues: 18,
      status: 'completed'
    }
  ];

  return (
    <WorkflowEngineProvider>
      <DashboardLayout>
        <div className="min-h-screen bg-neutral-50">
          {/* Header */}
          <div className="px-6 py-8 border-b border-neutral-200 bg-white">
            <div className="max-w-7xl mx-auto">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="text-3xl font-bold font-primary text-neutral-900">
                    AI Policy Analyzer
                  </h1>
                  <p className="text-neutral-600 mt-2 font-primary">
                    Comprehensive AI-powered compliance analysis across all your platforms
                  </p>
                </div>
                <div className="flex gap-3">
                  <Button variant="outline" size="md">
                    <Download className="h-4 w-4 mr-2" />
                    Export Data
                  </Button>
                  <Button 
                    size="md"
                    onClick={handleStartAnalysis}
                    disabled={isAnalysisRunning}
                  >
                    <Brain className="h-4 w-4 mr-2" />
                    {isAnalysisRunning ? 'Analyzing...' : 'Start AI Analysis'}
                  </Button>
                </div>
              </div>

              {/* Analysis Progress Banner */}
              {isAnalysisRunning && (
                <div className="bg-primary-50 border border-primary-200 rounded-lg p-4 mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                      <Brain className="h-5 w-5 text-primary-600 animate-pulse" />
                      <span className="font-medium text-primary-900">AI Analysis in Progress</span>
                    </div>
                    <span className="text-sm text-primary-700">{Math.round(analysisProgress)}%</span>
                  </div>
                  <div className="w-full bg-primary-200 rounded-full h-2">
                    <div 
                      className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${analysisProgress}%` }}
                    />
                  </div>
                  <p className="text-sm text-primary-700 mt-2">
                    Scanning documents across platforms and running compliance analysis...
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Main Content */}
          <div className="max-w-7xl mx-auto p-6">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
              <TabsList className="grid w-full max-w-md grid-cols-3">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="platforms">Platforms</TabsTrigger>
                <TabsTrigger value="actions">Actions</TabsTrigger>
              </TabsList>

              {/* Overview Tab */}
              <TabsContent value="overview" className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Compliance Score */}
                  <div className="lg:col-span-1">
                    <ComplianceScoreCard />
                  </div>

                  {/* Quick Actions */}
                  <div className="lg:col-span-2">
                    <Card variant="elevated" className="p-6">
                      <h3 className="text-lg font-semibold font-primary text-neutral-900 mb-4">
                        Quick Actions
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {quickActions.map((action, index) => {
                          const ActionIcon = action.icon;
                          return (
                            <Button
                              key={index}
                              variant="outline"
                              className="h-20 flex flex-col gap-2 p-4"
                              onClick={action.action}
                              disabled={action.disabled}
                            >
                              <div className={`p-2 ${action.color} rounded-lg`}>
                                <ActionIcon className="h-5 w-5 text-white" />
                              </div>
                              <div className="text-center">
                                <div className="font-medium text-sm">{action.title}</div>
                                <div className="text-xs text-neutral-600">{action.description}</div>
                              </div>
                            </Button>
                          );
                        })}
                      </div>
                    </Card>
                  </div>
                </div>

                {/* Recent Analyses */}
                <Card variant="elevated" className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold font-primary text-neutral-900">
                      Recent Analyses
                    </h3>
                    <Button variant="ghost" size="sm">
                      View All
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {recentAnalyses.map((analysis) => (
                      <div 
                        key={analysis.id}
                        className="flex items-center justify-between p-4 border border-neutral-200 rounded-lg hover:border-neutral-300 transition-colors"
                      >
                        <div className="flex items-center space-x-4">
                          <div className="p-2 bg-primary-50 rounded-lg">
                            <Shield className="h-5 w-5 text-primary-600" />
                          </div>
                          <div>
                            <h4 className="font-medium font-primary text-neutral-900">
                              {analysis.name}
                            </h4>
                            <p className="text-sm text-neutral-600">
                              {analysis.platform} • {analysis.completedAt.toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          <div className="text-right">
                            <div className="text-lg font-bold text-primary-600">
                              {analysis.score}%
                            </div>
                            <div className="text-sm text-neutral-600">
                              {analysis.issues} issues
                            </div>
                          </div>
                          <Button variant="outline" size="sm">
                            View Results
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* AI Insights */}
                <Card variant="elevated" className="p-6">
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="p-2 bg-primary-50 rounded-lg">
                      <Brain className="h-6 w-6 text-primary-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold font-primary text-neutral-900">
                        AI Insights
                      </h3>
                      <p className="text-sm text-neutral-600">
                        Key findings from your latest analysis
                      </p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="bg-warning-50 border border-warning-200 rounded-lg p-4">
                      <div className="flex items-start space-x-3">
                        <FileText className="h-5 w-5 text-warning-600 mt-0.5" />
                        <div>
                          <h4 className="font-medium text-warning-900 mb-1">
                            Data Retention Policy Gap Detected
                          </h4>
                          <p className="text-sm text-warning-800">
                            Your privacy policy lacks specific data retention timeframes required by GDPR. 
                            This affects 12 documents across GitHub and Notion.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="bg-success-50 border border-success-200 rounded-lg p-4">
                      <div className="flex items-start space-x-3">
                        <Shield className="h-5 w-5 text-success-600 mt-0.5" />
                        <div>
                          <h4 className="font-medium text-success-900 mb-1">
                            SOC 2 Compliance Improved
                          </h4>
                          <p className="text-sm text-success-800">
                            Recent security policy updates have improved your SOC 2 compliance score by 15%.
                            Great progress on access control documentation!
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              </TabsContent>

              {/* Platforms Tab */}
              <TabsContent value="platforms" className="space-y-6">
                <PlatformMatrix />
              </TabsContent>

              {/* Actions Tab */}
              <TabsContent value="actions" className="space-y-6">
                <ActionQueue />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </DashboardLayout>
    </WorkflowEngineProvider>
  );
}

export default function PolicyAnalyzerPage() {
  return <PolicyAnalyzerContent />;
}
