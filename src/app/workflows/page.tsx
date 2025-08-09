'use client';

import React, { useState } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { WorkflowEngineProvider, useWorkflowEngine } from '@/components/workflow/workflow-engine';
import { WorkflowTemplateManager } from '@/components/workflow/workflow-template-manager';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Play, 
  Pause, 
  CheckCircle2, 
  Clock, 
  AlertTriangle,
  Plus,
  Eye,
  Trash2,
  BarChart3,
  Users
} from 'lucide-react';

function WorkflowsPageContent() {
  const { state, getActiveWorkflows } = useWorkflowEngine();
  const [activeTab, setActiveTab] = useState('templates');
  
  const activeWorkflows = getActiveWorkflows();
  const allWorkflows = Object.values(state.workflows);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active': return <Play className="h-4 w-4 text-primary-600" />;
      case 'paused': return <Pause className="h-4 w-4 text-warning-600" />;
      case 'completed': return <CheckCircle2 className="h-4 w-4 text-success-600" />;
      case 'failed': return <AlertTriangle className="h-4 w-4 text-danger-600" />;
      default: return <Clock className="h-4 w-4 text-neutral-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-primary-50 text-primary-700 border-primary-200';
      case 'paused': return 'bg-warning-50 text-warning-700 border-warning-200';
      case 'completed': return 'bg-success-50 text-success-700 border-success-200';
      case 'failed': return 'bg-danger-50 text-danger-700 border-danger-200';
      default: return 'bg-neutral-50 text-neutral-700 border-neutral-200';
    }
  };

  const formatDuration = (milliseconds: number) => {
    const minutes = Math.floor(milliseconds / 60000);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    return `${minutes}m`;
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-neutral-50">
        {/* Header */}
        <div className="px-6 py-8 border-b border-neutral-200 bg-white">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold font-primary text-neutral-900">
                Compliance Workflows
              </h1>
              <p className="text-neutral-600 mt-2 font-primary">
                Streamline your compliance processes with automated workflows
              </p>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" size="md">
                <BarChart3 className="h-4 w-4 mr-2" />
                View Analytics
              </Button>
              <Button size="md">
                <Plus className="h-4 w-4 mr-2" />
                Create Custom Workflow
              </Button>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-7xl mx-auto p-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="grid w-full max-w-md grid-cols-3">
              <TabsTrigger value="templates">Templates</TabsTrigger>
              <TabsTrigger value="active">Active ({activeWorkflows.length})</TabsTrigger>
              <TabsTrigger value="history">History</TabsTrigger>
            </TabsList>

            {/* Templates Tab */}
            <TabsContent value="templates" className="space-y-6">
              <WorkflowTemplateManager 
                onStartWorkflow={(templateId) => setActiveTab('active')}
              />
            </TabsContent>

            {/* Active Workflows Tab */}
            <TabsContent value="active" className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold font-primary text-neutral-900">
                    Active Workflows
                  </h2>
                  <p className="text-sm text-neutral-600 font-primary">
                    {activeWorkflows.length} workflows running
                  </p>
                </div>

                {activeWorkflows.length === 0 ? (
                  <Card className="p-12 text-center">
                    <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Play className="h-8 w-8 text-neutral-400" />
                    </div>
                    <h3 className="text-lg font-semibold font-primary text-neutral-900 mb-2">
                      No active workflows
                    </h3>
                    <p className="text-neutral-600 font-primary mb-4">
                      Start a workflow from templates to begin your compliance process
                    </p>
                    <Button onClick={() => setActiveTab('templates')}>
                      Browse Templates
                    </Button>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {activeWorkflows.map((workflow) => (
                      <Card key={workflow.id} className="p-6 space-y-4">
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <h3 className="font-semibold font-primary text-neutral-900">
                              {workflow.name}
                            </h3>
                            <p className="text-sm text-neutral-600 font-primary">
                              {workflow.description}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            {getStatusIcon(workflow.status)}
                            <Badge 
                              variant="outline" 
                              className={getStatusColor(workflow.status)}
                            >
                              {workflow.status}
                            </Badge>
                          </div>
                        </div>

                        {/* Progress */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-neutral-600 font-primary">Progress</span>
                            <span className="font-medium text-neutral-900">{workflow.progress || 0}%</span>
                          </div>
                          <div className="w-full bg-neutral-200 rounded-full h-2">
                            <div 
                              className="bg-primary-500 h-2 rounded-full transition-all duration-300"
                              style={{ width: `${workflow.progress || 0}%` }}
                            />
                          </div>
                        </div>

                        {/* Current Step */}
                        {workflow.currentStep && (
                          <div className="bg-primary-50 rounded-lg p-3">
                            <div className="flex items-center space-x-2">
                              <div className="w-2 h-2 bg-primary-500 rounded-full animate-pulse" />
                              <p className="text-sm font-medium text-primary-900">
                                Current: {workflow.steps.find(s => s.id === workflow.currentStep)?.title || workflow.currentStep}
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Actions */}
                        <div className="flex gap-2 pt-2">
                          <Button size="sm" variant="outline" className="flex-1">
                            <Eye className="h-4 w-4 mr-2" />
                            View Details
                          </Button>
                          <Button size="sm" variant="outline">
                            <Pause className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="outline">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* History Tab */}
            <TabsContent value="history" className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold font-primary text-neutral-900">
                    Workflow History
                  </h2>
                  <p className="text-sm text-neutral-600 font-primary">
                    {allWorkflows.length} total workflows
                  </p>
                </div>

                <div className="space-y-4">
                  {allWorkflows.map((workflow) => (
                    <Card key={workflow.id} className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <div className="flex items-center space-x-2">
                            {getStatusIcon(workflow.status)}
                            <div>
                              <h4 className="font-medium font-primary text-neutral-900">
                                {workflow.name}
                              </h4>
                              <p className="text-sm text-neutral-600 font-primary">
                                {workflow.description}
                              </p>
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center space-x-4 text-sm text-neutral-600">
                          {workflow.completedAt && (
                            <span>
                              Completed {new Date(workflow.completedAt).toLocaleDateString()}
                            </span>
                          )}
                          {workflow.startedAt && workflow.completedAt && (
                            <span>
                              Duration: {formatDuration(workflow.completedAt - workflow.startedAt)}
                            </span>
                          )}
                          <Badge 
                            variant="outline" 
                            className={getStatusColor(workflow.status)}
                          >
                            {workflow.status}
                          </Badge>
                        </div>
                      </div>
                    </Card>
                  ))}

                  {allWorkflows.length === 0 && (
                    <Card className="p-12 text-center">
                      <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Clock className="h-8 w-8 text-neutral-400" />
                      </div>
                      <h3 className="text-lg font-semibold font-primary text-neutral-900 mb-2">
                        No workflow history
                      </h3>
                      <p className="text-neutral-600 font-primary">
                        Your completed workflows will appear here
                      </p>
                    </Card>
                  )}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default function WorkflowsPage() {
  return (
    <WorkflowEngineProvider>
      <WorkflowsPageContent />
    </WorkflowEngineProvider>
  );
}
