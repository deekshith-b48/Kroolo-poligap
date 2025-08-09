'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, Suspense } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { DynamicDashboard } from '@/components/dashboard/dynamic-dashboard';
import { WorkflowEngineProvider } from '@/components/workflow/workflow-engine';
import { Button } from '@/components/ui/button';
import { 
  FileText, 
  BarChart3
} from 'lucide-react';

// Mock data for demonstration
const mockStats = {
  totalDocuments: 24,
  totalGaps: 15,
  openGaps: 8,
  fixedGaps: 7,
  clientsNotified: 12,
  activeTasks: 6,
  overdueTasks: 2,
  complianceScore: 78,
  gapsByFramework: {
    GDPR: 5,
    HIPAA: 3,
    'ISO27001': 4,
    SOC2: 2,
    'PCI-DSS': 1,
    CCPA: 0,
    NIST: 0,
    Custom: 0,
  },
  gapsBySeverity: {
    critical: 2,
    high: 3,
    medium: 6,
    low: 4,
  },
  recentActivity: [
    {
      id: '1',
      orgId: 'demo-org',
      userId: 'demo-user',
      userName: 'John Doe',
      action: 'Uploaded new policy document',
      resourceType: 'document' as const,
      resourceId: 'doc-1',
      resourceName: 'Privacy Policy v2.1',
      timestamp: new Date(Date.now() - 1000 * 60 * 30), // 30 minutes ago
    },
    {
      id: '2',
      orgId: 'demo-org',
      userId: 'demo-user',
      userName: 'Jane Smith',
      action: 'Fixed compliance gap',
      resourceType: 'gap' as const,
      resourceId: 'gap-1',
      resourceName: 'Data Retention Policy',
      timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2 hours ago
    },
    {
      id: '3',
      orgId: 'demo-org',
      userId: 'demo-user',
      userName: 'Mike Johnson',
      action: 'Generated new policy',
      resourceType: 'policy' as const,
      resourceId: 'policy-1',
      resourceName: 'GDPR Cookie Policy',
      timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24), // 1 day ago
    },
  ],
};

function DashboardPageContent() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'loading') return; // Still loading

    if (status === 'unauthenticated') {
      router.push('/auth/signin');
      return;
    }
  }, [status, router]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full mx-auto"></div>
          <p className="text-neutral-600 font-primary">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <WorkflowEngineProvider>
      <DashboardLayout>
        <div className="min-h-screen bg-neutral-50">
          {/* Enhanced Header */}
          <div className="px-6 py-8 border-b border-neutral-200 bg-white">
            <div className="max-w-7xl mx-auto flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold font-primary text-neutral-900">
                  Welcome back, {session?.user?.name || 'User'}!
                </h1>
                <p className="text-neutral-600 mt-2 font-primary">
                  Here's your real-time compliance status and insights
                </p>
              </div>
              <div className="flex gap-3">
                <Button variant="outline" size="md">
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Export Report
                </Button>
                <Button size="md">
                  <FileText className="h-4 w-4 mr-2" />
                  Upload Document
                </Button>
              </div>
            </div>
          </div>
          
          <DynamicDashboard />
        </div>
      </DashboardLayout>
    </WorkflowEngineProvider>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full mx-auto"></div>
          <p className="text-neutral-600 font-primary">Loading dashboard...</p>
        </div>
      </div>
    }>
      <DashboardPageContent />
    </Suspense>
  );
}
