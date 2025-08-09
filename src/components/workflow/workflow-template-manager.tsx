'use client';

import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  Search,
  Filter,
  Play,
  Clock,
  Users,
  FileText,
  Zap,
  CheckCircle2
} from 'lucide-react';
import { 
  workflowTemplates, 
  workflowCategories, 
  getTemplateSummaries,
  getTemplatesByCategory 
} from './workflow-templates';
import { useWorkflowEngine } from './workflow-engine';

interface TemplateManagerProps {
  onStartWorkflow?: (templateId: string) => void;
}

export function WorkflowTemplateManager({ onStartWorkflow }: TemplateManagerProps) {
  const { startWorkflow } = useWorkflowEngine();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [templates] = useState(getTemplateSummaries());

  // Filter templates based on search and category
  const filteredTemplates = templates.filter(template => {
    const matchesSearch = template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         template.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || template.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleStartWorkflow = (templateId: string) => {
    const template = workflowTemplates[templateId as keyof typeof workflowTemplates];
    if (template) {
      const workflowInstance = {
        ...template,
        id: `${template.id}-${Date.now()}`,
        status: 'draft' as const,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        progress: 0,
        version: '1.0',
        context: {
          userId: 'current-user', // This would come from auth context
          selectedPlatforms: [],
          analysisResults: [],
          complianceScore: 0
        },
        steps: template.steps.map((step: any) => ({
          ...step,
          name: step.title || step.name || step.id
        }))
      };
      
      startWorkflow(workflowInstance);
      onStartWorkflow?.(templateId);
    }
  };

  const getCategoryIcon = (category: string = '') => {
    switch (category) {
      case 'Assessment': return CheckCircle2;
      case 'Review': return FileText;
      case 'Remediation': return Zap;
      default: return Users;
    }
  };

  const getCategoryColor = (category: string = '') => {
    switch (category) {
      case 'Assessment': return 'bg-success-50 text-success-700 border-success-200';
      case 'Review': return 'bg-primary-50 text-primary-700 border-primary-200';
      case 'Remediation': return 'bg-warning-50 text-warning-700 border-warning-200';
      default: return 'bg-neutral-50 text-neutral-700 border-neutral-200';
    }
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="space-y-2">
        <h2 className="text-2xl font-bold font-primary text-neutral-900">
          Workflow Templates
        </h2>
        <p className="text-neutral-600 font-primary">
          Choose from pre-built compliance workflow templates to streamline your processes
        </p>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <Input
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={selectedCategory === '' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setSelectedCategory('')}
          >
            <Filter className="h-4 w-4 mr-2" />
            All Categories
          </Button>
          {workflowCategories.map(category => (
            <Button
              key={category}
              variant={selectedCategory === category ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </Button>
          ))}
        </div>
      </div>

      {/* Templates Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTemplates.map((template) => {
          const CategoryIcon = getCategoryIcon(template.category);
          
          return (
            <Card 
              key={template.id} 
              variant="interactive"
              className="p-6 space-y-4 hover:scale-105 transition-all duration-200"
            >
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-primary-50 rounded-lg">
                    <CategoryIcon className="h-5 w-5 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold font-primary text-neutral-900 text-sm">
                      {template.name}
                    </h3>
                  </div>
                </div>
                <Badge 
                  variant="outline" 
                  className={getCategoryColor(template.category)}
                >
                  {template.category}
                </Badge>
              </div>

              {/* Description */}
              <p className="text-sm text-neutral-600 font-primary line-clamp-3">
                {template.description}
              </p>

              {/* Metadata */}
              <div className="flex items-center justify-between text-sm text-neutral-500">
                <div className="flex items-center space-x-1">
                  <Clock className="h-4 w-4" />
                  <span>{template.estimatedDuration}</span>
                </div>
                <div className="flex items-center space-x-1">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{template.stepCount} steps</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <Button
                  size="sm"
                  onClick={() => handleStartWorkflow(template.id)}
                  className="flex-1"
                >
                  <Play className="h-4 w-4 mr-2" />
                  Start Workflow
                </Button>
                <Button variant="outline" size="sm">
                  Preview
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Empty State */}
      {filteredTemplates.length === 0 && (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Search className="h-8 w-8 text-neutral-400" />
          </div>
          <h3 className="text-lg font-semibold font-primary text-neutral-900 mb-2">
            No templates found
          </h3>
          <p className="text-neutral-600 font-primary">
            Try adjusting your search criteria or browse all categories
          </p>
        </div>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-6 border-t border-neutral-200">
        <div className="text-center space-y-1">
          <div className="text-2xl font-bold font-primary text-neutral-900">
            {templates.length}
          </div>
          <div className="text-sm text-neutral-600 font-primary">
            Total Templates
          </div>
        </div>
        <div className="text-center space-y-1">
          <div className="text-2xl font-bold font-primary text-primary-600">
            {workflowCategories.length}
          </div>
          <div className="text-sm text-neutral-600 font-primary">
            Categories
          </div>
        </div>
        <div className="text-center space-y-1">
          <div className="text-2xl font-bold font-primary text-success-600">
            {templates.filter(t => t.category === 'Assessment').length}
          </div>
          <div className="text-sm text-neutral-600 font-primary">
            Assessments
          </div>
        </div>
        <div className="text-center space-y-1">
          <div className="text-2xl font-bold font-primary text-warning-600">
            {templates.filter(t => t.category === 'Review').length}
          </div>
          <div className="text-sm text-neutral-600 font-primary">
            Reviews
          </div>
        </div>
      </div>
    </div>
  );
}

export default WorkflowTemplateManager;
