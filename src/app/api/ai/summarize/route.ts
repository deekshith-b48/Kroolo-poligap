import { NextRequest, NextResponse } from 'next/server';

/**
 * AI Summarization API
 * POST /api/ai/summarize
 * 
 * Provides AI-powered document summarization and compliance insights
 */

interface SummarizeRequest {
  content: string;
  type: 'document' | 'policy' | 'conversation' | 'code';
  analysisType?: 'compliance' | 'risk' | 'general' | 'technical';
  frameworks?: string[]; // GDPR, HIPAA, SOC2, etc.
  maxLength?: number; // Summary length in words
  userId?: string;
  organizationId?: string;
}

interface SummarizeResponse {
  summary: string;
  keyPoints: string[];
  complianceInsights?: {
    framework: string;
    riskLevel: 'low' | 'medium' | 'high';
    findings: string[];
    recommendations: string[];
  }[];
  sentiment?: 'positive' | 'neutral' | 'negative';
  confidence: number;
  processingTime: number;
}

// Mock AI analysis responses
const mockComplianceInsights = {
  'GDPR': {
    findings: [
      'Personal data processing identified without explicit consent mechanism',
      'No clear data retention policy mentioned',
      'Missing GDPR-compliant privacy notice elements'
    ],
    recommendations: [
      'Implement explicit consent collection before processing personal data',
      'Define and document data retention periods',
      'Add comprehensive privacy notice with GDPR required elements'
    ]
  },
  'HIPAA': {
    findings: [
      'Potential PHI exposure through unencrypted data transmission',
      'Insufficient access controls for healthcare data',
      'Missing audit trail for data access'
    ],
    recommendations: [
      'Implement end-to-end encryption for all PHI transmissions',
      'Establish role-based access controls with minimum necessary principle',
      'Deploy comprehensive audit logging for all PHI access'
    ]
  },
  'SOC2': {
    findings: [
      'Weak authentication mechanisms detected',
      'Insufficient monitoring and alerting systems',
      'Data backup procedures not clearly defined'
    ],
    recommendations: [
      'Implement multi-factor authentication across all systems',
      'Deploy real-time monitoring and automated alerting',
      'Document and test regular data backup and recovery procedures'
    ]
  }
};

export async function POST(request: NextRequest) {
  try {
    const body: SummarizeRequest = await request.json();
    
    // Validate request
    if (!body.content || body.content.trim().length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Content is required for summarization'
        },
        { status: 400 }
      );
    }

    if (body.content.length > 50000) {
      return NextResponse.json(
        {
          success: false,
          error: 'Content too large. Maximum 50,000 characters allowed.'
        },
        { status: 400 }
      );
    }

    const startTime = Date.now();

    // In production, you would:
    // 1. Authenticate user and validate organization access
    // 2. Send content to AI/ML service (OpenAI, HuggingFace, etc.)
    // 3. Process response and extract insights
    // 4. Apply compliance-specific analysis models
    // 5. Store analysis results for future reference
    // 6. Track usage and billing

    // Generate mock summary based on content type
    const summary = generateMockSummary(body.content, body.type, body.maxLength || 150);
    
    // Extract key points
    const keyPoints = extractKeyPoints(body.content, body.type);
    
    // Generate compliance insights if frameworks specified
    let complianceInsights: SummarizeResponse['complianceInsights'] = undefined;
    if (body.frameworks && body.frameworks.length > 0) {
      complianceInsights = body.frameworks.map(framework => ({
        framework,
        riskLevel: calculateRiskLevel(body.content, framework),
        findings: mockComplianceInsights[framework as keyof typeof mockComplianceInsights]?.findings || [],
        recommendations: mockComplianceInsights[framework as keyof typeof mockComplianceInsights]?.recommendations || []
      }));
    }

    // Calculate sentiment for conversations
    const sentiment = body.type === 'conversation' ? analyzeSentiment(body.content) : undefined;
    
    // Calculate confidence score
    const confidence = Math.random() * 0.3 + 0.7; // 70-100%
    
    const processingTime = Date.now() - startTime;

    const response: SummarizeResponse = {
      summary,
      keyPoints,
      complianceInsights,
      sentiment,
      confidence: Math.round(confidence * 100) / 100,
      processingTime
    };

    return NextResponse.json({
      success: true,
      data: response,
      message: 'Content summarized successfully'
    });

  } catch (error) {
    console.error('AI summarization error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to summarize content',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    if (action === 'capabilities') {
      // Return AI service capabilities
      return NextResponse.json({
        success: true,
        data: {
          supportedTypes: ['document', 'policy', 'conversation', 'code'],
          supportedFrameworks: ['GDPR', 'HIPAA', 'SOC2', 'ISO27001', 'PCI DSS'],
          analysisTypes: ['compliance', 'risk', 'general', 'technical'],
          maxContentLength: 50000,
          languages: ['English', 'Spanish', 'French', 'German'],
          features: [
            'Content summarization',
            'Key point extraction',
            'Compliance risk analysis',
            'Sentiment analysis',
            'Technical documentation analysis'
          ]
        }
      });
    }

    if (action === 'models') {
      // Return available AI models
      return NextResponse.json({
        success: true,
        data: {
          summarization: {
            model: 'gpt-3.5-turbo',
            version: '0613',
            maxTokens: 4096,
            temperature: 0.3
          },
          compliance: {
            model: 'distilbert-base-uncased-finetuned-sst-2-english',
            version: '1.0',
            frameworks: ['GDPR', 'HIPAA', 'SOC2']
          },
          sentiment: {
            model: 'cardiffnlp/twitter-roberta-base-sentiment-latest',
            version: '1.0',
            accuracy: 0.89
          }
        }
      });
    }

    return NextResponse.json(
      { success: false, error: 'Invalid action parameter' },
      { status: 400 }
    );

  } catch (error) {
    console.error('AI service info error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to get AI service information',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

function generateMockSummary(content: string, type: string, maxLength: number): string {
  // Simple mock summarization - in production use actual AI service
  const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 10);
  const wordCount = content.split(/\s+/).length;
  
  if (wordCount <= maxLength) {
    return content.trim();
  }

  // Select key sentences based on type
  let selectedSentences: string[] = [];
  
  switch (type) {
    case 'policy':
      selectedSentences = sentences.filter(s => 
        s.toLowerCase().includes('must') || 
        s.toLowerCase().includes('shall') || 
        s.toLowerCase().includes('required') ||
        s.toLowerCase().includes('compliance')
      ).slice(0, 3);
      break;
      
    case 'document':
      selectedSentences = sentences.slice(0, Math.min(4, sentences.length));
      break;
      
    case 'code':
      selectedSentences = sentences.filter(s => 
        s.includes('function') || 
        s.includes('class') || 
        s.includes('import') ||
        s.includes('//')
      ).slice(0, 3);
      break;
      
    case 'conversation':
      selectedSentences = sentences.filter(s => 
        s.includes('?') || 
        s.toLowerCase().includes('agree') || 
        s.toLowerCase().includes('decision')
      ).slice(0, 3);
      break;
      
    default:
      selectedSentences = sentences.slice(0, 3);
  }

  if (selectedSentences.length === 0) {
    selectedSentences = sentences.slice(0, 2);
  }

  return selectedSentences.join('. ').trim() + '.';
}

function extractKeyPoints(content: string, type: string): string[] {
  // Mock key point extraction
  const points: string[] = [];
  
  switch (type) {
    case 'policy':
      points.push(
        'Data protection requirements specified',
        'Access control measures defined',
        'Compliance monitoring procedures outlined'
      );
      break;
      
    case 'document':
      points.push(
        'Main objectives clearly stated',
        'Implementation timeline provided',
        'Stakeholder responsibilities defined'
      );
      break;
      
    case 'code':
      points.push(
        'Security best practices implemented',
        'Error handling mechanisms present',
        'Documentation coverage adequate'
      );
      break;
      
    case 'conversation':
      points.push(
        'Key decisions made during discussion',
        'Action items assigned to team members',
        'Follow-up meeting scheduled'
      );
      break;
  }

  return points;
}

function calculateRiskLevel(content: string, framework: string): 'low' | 'medium' | 'high' {
  // Mock risk calculation based on keywords
  const riskKeywords = {
    high: ['breach', 'violation', 'unauthorized', 'exposed', 'vulnerable'],
    medium: ['missing', 'incomplete', 'unclear', 'potential'],
    low: ['compliant', 'secure', 'protected', 'implemented']
  };

  const contentLower = content.toLowerCase();
  
  const highRiskCount = riskKeywords.high.filter(keyword => contentLower.includes(keyword)).length;
  const mediumRiskCount = riskKeywords.medium.filter(keyword => contentLower.includes(keyword)).length;
  const lowRiskCount = riskKeywords.low.filter(keyword => contentLower.includes(keyword)).length;

  if (highRiskCount > 0) return 'high';
  if (mediumRiskCount > lowRiskCount) return 'medium';
  return 'low';
}

function analyzeSentiment(content: string): 'positive' | 'neutral' | 'negative' {
  // Mock sentiment analysis
  const positiveWords = ['good', 'great', 'excellent', 'agree', 'success', 'approve'];
  const negativeWords = ['bad', 'terrible', 'disagree', 'failed', 'reject', 'concern'];
  
  const contentLower = content.toLowerCase();
  const positiveCount = positiveWords.filter(word => contentLower.includes(word)).length;
  const negativeCount = negativeWords.filter(word => contentLower.includes(word)).length;

  if (positiveCount > negativeCount) return 'positive';
  if (negativeCount > positiveCount) return 'negative';
  return 'neutral';
}
