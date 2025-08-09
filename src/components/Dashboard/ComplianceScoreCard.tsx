'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Shield, 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle,
  CheckCircle2,
  Clock,
  Users,
  RefreshCw
} from 'lucide-react';

interface ComplianceScoreData {
  score: number;
  trend: 'up' | 'down' | 'stable';
  change: number;
  lastUpdated: Date;
  breakdown: {
    framework: string;
    score: number;
    status: 'compliant' | 'partial' | 'non-compliant';
  }[];
}

interface ComplianceScoreCardProps {
  data?: ComplianceScoreData;
  isLoading?: boolean;
  onRefresh?: () => void;
}

export function ComplianceScoreCard({ 
  data, 
  isLoading = false, 
  onRefresh 
}: ComplianceScoreCardProps) {
  const [animatedScore, setAnimatedScore] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Default mock data
  const defaultData: ComplianceScoreData = {
    score: 84,
    trend: 'up',
    change: 5.2,
    lastUpdated: new Date(),
    breakdown: [
      { framework: 'GDPR', score: 92, status: 'compliant' },
      { framework: 'HIPAA', score: 78, status: 'partial' },
      { framework: 'SOC 2', score: 88, status: 'compliant' },
      { framework: 'ISO 27001', score: 76, status: 'partial' },
      { framework: 'PCI DSS', score: 95, status: 'compliant' }
    ]
  };

  const scoreData = data || defaultData;

  // Animate score on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      setAnimatedScore(scoreData.score);
    }, 500);
    return () => clearTimeout(timer);
  }, [scoreData.score]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate API call
    setIsRefreshing(false);
    onRefresh?.();
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-success-600';
    if (score >= 70) return 'text-warning-600';
    return 'text-danger-600';
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 90) return 'from-success-500 to-success-600';
    if (score >= 70) return 'from-warning-500 to-warning-600';
    return 'from-danger-500 to-danger-600';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'compliant': return 'bg-success-50 text-success-700 border-success-200';
      case 'partial': return 'bg-warning-50 text-warning-700 border-warning-200';
      case 'non-compliant': return 'bg-danger-50 text-danger-700 border-danger-200';
      default: return 'bg-neutral-50 text-neutral-700 border-neutral-200';
    }
  };

  const getTrendIcon = () => {
    switch (scoreData.trend) {
      case 'up': return <TrendingUp className="h-4 w-4 text-success-600" />;
      case 'down': return <TrendingDown className="h-4 w-4 text-danger-600" />;
      default: return <Clock className="h-4 w-4 text-neutral-600" />;
    }
  };

  return (
    <Card variant="elevated" className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-primary-50 rounded-lg">
            <Shield className="h-6 w-6 text-primary-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold font-primary text-neutral-900">
              Compliance Score
            </h3>
            <p className="text-sm text-neutral-600 font-primary">
              Overall compliance health
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleRefresh}
          disabled={isRefreshing}
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {/* Main Score Display */}
      <div className="text-center space-y-4">
        <div className="relative">
          {/* Circular Progress */}
          <div className="w-32 h-32 mx-auto relative">
            <svg className="w-32 h-32 transform -rotate-90" viewBox="0 0 100 100">
              {/* Background circle */}
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-neutral-200"
              />
              {/* Progress circle */}
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="none"
                strokeWidth="8"
                strokeLinecap="round"
                className={`bg-gradient-to-r ${getScoreBgColor(scoreData.score)}`}
                style={{
                  strokeDasharray: `${2 * Math.PI * 40}`,
                  strokeDashoffset: `${2 * Math.PI * 40 * (1 - animatedScore / 100)}`,
                  transition: 'stroke-dashoffset 2s ease-in-out',
                  stroke: scoreData.score >= 90 ? '#22c55e' : scoreData.score >= 70 ? '#f59e0b' : '#ef4444'
                }}
              />
            </svg>
            
            {/* Score Text */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <div className={`text-3xl font-bold font-primary ${getScoreColor(scoreData.score)}`}>
                  {Math.round(animatedScore)}%
                </div>
                <div className="text-xs text-neutral-500 font-primary">Score</div>
              </div>
            </div>
          </div>
        </div>

        {/* Trend Indicator */}
        <div className="flex items-center justify-center space-x-2">
          {getTrendIcon()}
          <span className={`text-sm font-medium font-primary ${
            scoreData.trend === 'up' ? 'text-success-600' : 
            scoreData.trend === 'down' ? 'text-danger-600' : 'text-neutral-600'
          }`}>
            {scoreData.trend === 'up' ? '+' : scoreData.trend === 'down' ? '-' : ''}
            {scoreData.change}% from last month
          </span>
        </div>
      </div>

      {/* Framework Breakdown */}
      <div className="space-y-3">
        <h4 className="text-sm font-semibold font-primary text-neutral-900">
          Framework Breakdown
        </h4>
        <div className="space-y-2">
          {scoreData.breakdown.map((framework, index) => (
            <div key={index} className="flex items-center justify-between p-3 bg-neutral-50 rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 rounded-full bg-primary-500" />
                <span className="text-sm font-medium font-primary text-neutral-900">
                  {framework.framework}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <span className={`text-sm font-semibold ${getScoreColor(framework.score)}`}>
                  {framework.score}%
                </span>
                <Badge 
                  variant="outline" 
                  className={getStatusColor(framework.status)}
                >
                  {framework.status === 'compliant' ? 'Compliant' : 
                   framework.status === 'partial' ? 'Partial' : 'Non-compliant'}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Last Updated */}
      <div className="text-xs text-neutral-500 font-primary text-center border-t border-neutral-200 pt-3">
        Last updated: {scoreData.lastUpdated.toLocaleString()}
      </div>

      {/* Quick Actions */}
      <div className="flex gap-2">
        <Button size="sm" className="flex-1">
          <AlertTriangle className="h-4 w-4 mr-2" />
          View Issues
        </Button>
        <Button variant="outline" size="sm" className="flex-1">
          <Users className="h-4 w-4 mr-2" />
          Team Report
        </Button>
      </div>
    </Card>
  );
}

export default ComplianceScoreCard;
