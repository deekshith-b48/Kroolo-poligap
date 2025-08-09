import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog } from '@/lib/audit';
import { ObjectId } from 'mongodb';
import { z } from 'zod';

const qnaRequestSchema = z.object({
  question: z.string().min(1).max(1000),
  context: z.object({
    documentIds: z.array(z.string()).optional(),
    frameworks: z.array(z.string()).optional(),
    maxSources: z.number().min(1).max(10).optional().default(5),
    includeAnalysis: z.boolean().optional().default(true)
  }).optional()
});

/**
 * POST /api/v1/orgs/:orgId/qna
 * RAG-powered question answering
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { orgId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sessionUser = session.user as any;
    const userId = sessionUser.id || sessionUser.userId;
    
    if (!userId) {
      return NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    }

    const { orgId } = params;
    const body = await request.json();
    const validatedData = qnaRequestSchema.parse(body);

    const db = await connectToDatabase();
    
    // Verify user belongs to organization
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId)
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const { question, context } = validatedData;

    // 1. Retrieve relevant context using semantic search
    const relevantSources = await retrieveRelevantContext(
      db, 
      orgId, 
      question, 
      context
    );

    // 2. Generate answer using RAG
    const ragResponse = await generateRAGAnswer(
      question,
      relevantSources,
      context
    );

    // 3. Create conversation record for tracking
    const conversationId = new ObjectId();
    const conversationRecord = {
      _id: conversationId,
      orgId: new ObjectId(orgId),
      userId: new ObjectId(userId),
      question: question,
      answer: ragResponse.answer,
      sources: ragResponse.sources,
      context: context,
      confidence: ragResponse.confidence,
      model: ragResponse.model,
      tokensUsed: ragResponse.tokensUsed,
      processingTime: ragResponse.processingTime,
      createdAt: new Date()
    };

    // Save conversation (optional - for analytics and improvement)
    await db.collection('qna_conversations').insertOne(conversationRecord);

    // Log the QnA interaction
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'qna.question_asked',
      resourceType: 'qna',
      resourceId: conversationId.toString(),
      details: {
        question: question.substring(0, 100) + (question.length > 100 ? '...' : ''),
        sourcesCount: ragResponse.sources.length,
        confidence: ragResponse.confidence,
        processingTime: ragResponse.processingTime
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    return NextResponse.json({
      success: true,
      data: {
        conversationId: conversationId.toString(),
        question: question,
        answer: ragResponse.answer,
        sources: ragResponse.sources,
        confidence: ragResponse.confidence,
        metadata: {
          model: ragResponse.model,
          tokensUsed: ragResponse.tokensUsed,
          processingTime: ragResponse.processingTime,
          sourcesRetrieved: relevantSources.length,
          timestamp: new Date().toISOString()
        }
      }
    });

  } catch (error) {
    console.error('QnA error:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Invalid request data',
        details: error.errors
      }, { status: 400 });
    }

    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * Retrieve relevant context for RAG
 */
async function retrieveRelevantContext(
  db: any,
  orgId: string,
  question: string,
  context?: any
): Promise<any[]> {
  const sources: any[] = [];
  
  try {
    // Build document filter
    const documentFilter: any = {
      orgId: new ObjectId(orgId),
      status: { $ne: 'deleted' },
      isActive: true
    };

    if (context?.documentIds && context.documentIds.length > 0) {
      documentFilter._id = { 
        $in: context.documentIds.map((id: string) => new ObjectId(id)) 
      };
    }

    // 1. Search in document clauses for granular content
    const clauseMatches = await db.collection('document_clauses')
      .aggregate([
        {
          $match: {
            $text: { $search: question }
          }
        },
        {
          $lookup: {
            from: 'document_versions',
            localField: 'versionId',
            foreignField: '_id',
            as: 'version'
          }
        },
        {
          $lookup: {
            from: 'documents',
            localField: 'version.docId',
            foreignField: '_id',
            as: 'document'
          }
        },
        {
          $match: {
            'document.orgId': new ObjectId(orgId),
            'document.status': { $ne: 'deleted' },
            'document.isActive': true
          }
        },
        {
          $project: {
            clauseText: 1,
            pageNumber: 1,
            confidence: 1,
            score: { $meta: 'textScore' },
            documentId: { $arrayElemAt: ['$document._id', 0] },
            documentTitle: { $arrayElemAt: ['$document.title', 0] },
            documentType: { $arrayElemAt: ['$document.type', 0] }
          }
        },
        { $sort: { score: -1 } },
        { $limit: context?.maxSources || 5 }
      ])
      .toArray();

    // Add clause matches to sources
    clauseMatches.forEach((clause: any) => {
      sources.push({
        type: 'clause',
        id: clause._id.toString(),
        content: clause.clauseText,
        documentId: clause.documentId.toString(),
        documentTitle: clause.documentTitle,
        documentType: clause.documentType,
        pageNumber: clause.pageNumber,
        confidence: clause.confidence,
        score: clause.score,
        metadata: {
          source: 'document_clause'
        }
      });
    });

    // 2. If analysis context requested, get relevant analysis results
    if (context?.includeAnalysis && context?.frameworks) {
      const analysisMatches = await db.collection('document_analysis')
        .aggregate([
          {
            $match: {
              frameworks: { $in: context.frameworks },
              $or: [
                { 'gaps.issue': { $regex: question, $options: 'i' } },
                { 'gaps.recommendation': { $regex: question, $options: 'i' } },
                { 'recommendations.title': { $regex: question, $options: 'i' } },
                { 'recommendations.description': { $regex: question, $options: 'i' } }
              ]
            }
          },
          {
            $lookup: {
              from: 'document_versions',
              localField: 'docVersionId',
              foreignField: '_id',
              as: 'version'
            }
          },
          {
            $lookup: {
              from: 'documents',
              localField: 'version.docId',
              foreignField: '_id',
              as: 'document'
            }
          },
          {
            $match: {
              'document.orgId': new ObjectId(orgId)
            }
          },
          {
            $project: {
              complianceScore: 1,
              gaps: 1,
              recommendations: 1,
              frameworks: 1,
              documentId: { $arrayElemAt: ['$document._id', 0] },
              documentTitle: { $arrayElemAt: ['$document.title', 0] }
            }
          },
          { $limit: 3 }
        ])
        .toArray();

      // Add analysis matches to sources
      analysisMatches.forEach((analysis: any) => {
        // Add relevant gaps
        analysis.gaps?.forEach((gap: any) => {
          if (gap.issue.toLowerCase().includes(question.toLowerCase()) ||
              gap.recommendation.toLowerCase().includes(question.toLowerCase())) {
            sources.push({
              type: 'analysis_gap',
              id: `${analysis._id}_gap_${gap.id}`,
              content: `Gap: ${gap.issue}. Recommendation: ${gap.recommendation}`,
              documentId: analysis.documentId.toString(),
              documentTitle: analysis.documentTitle,
              framework: gap.framework,
              severity: gap.severity,
              score: 0.8,
              metadata: {
                source: 'compliance_analysis',
                type: 'gap',
                complianceScore: analysis.complianceScore
              }
            });
          }
        });

        // Add relevant recommendations
        analysis.recommendations?.forEach((rec: any) => {
          if (rec.title.toLowerCase().includes(question.toLowerCase()) ||
              rec.description.toLowerCase().includes(question.toLowerCase())) {
            sources.push({
              type: 'analysis_recommendation',
              id: `${analysis._id}_rec_${rec.id}`,
              content: `Recommendation: ${rec.title}. ${rec.description}`,
              documentId: analysis.documentId.toString(),
              documentTitle: analysis.documentTitle,
              priority: rec.priority,
              category: rec.category,
              score: 0.9,
              metadata: {
                source: 'compliance_analysis',
                type: 'recommendation',
                effort: rec.effort,
                impact: rec.impact
              }
            });
          }
        });
      });
    }

    // TODO: Add semantic search from AstraDB embeddings
    // This would provide the most relevant vector-based matches

    return sources.sort((a, b) => b.score - a.score);

  } catch (error) {
    console.error('Context retrieval error:', error);
    return [];
  }
}

/**
 * Generate RAG answer using retrieved context
 */
async function generateRAGAnswer(
  question: string,
  sources: any[],
  context?: any
): Promise<{
  answer: string;
  sources: any[];
  confidence: number;
  model: string;
  tokensUsed: number;
  processingTime: number;
}> {
  const startTime = Date.now();
  
  try {
    // TODO: Implement actual LLM call (OpenAI, Claude, etc.)
    // For now, return a structured mock response
    
    const relevantSources = sources.slice(0, context?.maxSources || 5);
    
    // Simulate processing time
    await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));
    
    // Generate mock answer based on sources
    const answer = generateMockAnswer(question, relevantSources);
    
    const processingTime = Date.now() - startTime;
    
    return {
      answer: answer,
      sources: relevantSources.map(source => ({
        id: source.id,
        type: source.type,
        documentTitle: source.documentTitle,
        content: source.content.substring(0, 200) + '...',
        relevanceScore: source.score,
        metadata: source.metadata
      })),
      confidence: 0.85 + Math.random() * 0.1,
      model: 'gpt-4', // Mock model
      tokensUsed: 150 + Math.floor(Math.random() * 300),
      processingTime: processingTime
    };
    
  } catch (error) {
    console.error('RAG generation error:', error);
    
    return {
      answer: "I'm sorry, I encountered an error while processing your question. Please try again or rephrase your question.",
      sources: [],
      confidence: 0,
      model: 'error',
      tokensUsed: 0,
      processingTime: Date.now() - startTime
    };
  }
}

/**
 * Generate mock answer for demonstration
 */
function generateMockAnswer(question: string, sources: any[]): string {
  if (sources.length === 0) {
    return "I couldn't find specific information related to your question in the available documents. Please try rephrasing your question or ensure that relevant documents have been uploaded and analyzed.";
  }

  const frameworks = Array.from(new Set(sources.map(s => s.framework).filter(Boolean)));
  const documentTitles = Array.from(new Set(sources.map(s => s.documentTitle)));
  
  let answer = `Based on the analysis of ${documentTitles.length} document(s)`;
  
  if (frameworks.length > 0) {
    answer += ` covering ${frameworks.join(', ')} compliance`;
  }
  
  answer += `, here's what I found:\n\n`;
  
  // Add insights from sources
  const gapSources = sources.filter(s => s.type === 'analysis_gap');
  const recSources = sources.filter(s => s.type === 'analysis_recommendation');
  const clauseSources = sources.filter(s => s.type === 'clause');
  
  if (gapSources.length > 0) {
    answer += `**Compliance Gaps Identified:**\n`;
    gapSources.slice(0, 2).forEach((gap, index) => {
      answer += `${index + 1}. ${gap.content}\n`;
    });
    answer += `\n`;
  }
  
  if (recSources.length > 0) {
    answer += `**Recommendations:**\n`;
    recSources.slice(0, 2).forEach((rec, index) => {
      answer += `${index + 1}. ${rec.content}\n`;
    });
    answer += `\n`;
  }
  
  if (clauseSources.length > 0) {
    answer += `**Relevant Document Content:**\n`;
    answer += `The following sections contain information related to your question:\n`;
    clauseSources.slice(0, 2).forEach((clause, index) => {
      answer += `${index + 1}. From "${clause.documentTitle}" (Page ${clause.pageNumber}): ${clause.content.substring(0, 150)}...\n`;
    });
  }
  
  answer += `\n*This answer is based on ${sources.length} source(s) from your organization's documents and compliance analysis.*`;
  
  return answer;
}
