import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { auditLog } from '@/lib/audit';
import { ObjectId } from 'mongodb';

/**
 * GET /api/v1/orgs/:orgId/search
 * Semantic search across documents
 */
export async function GET(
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
    const url = new URL(request.url);
    
    // Parse query parameters
    const query = url.searchParams.get('q');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '10'), 50);
    const frameworks = url.searchParams.get('frameworks')?.split(',').filter(Boolean);
    const documentTypes = url.searchParams.get('types')?.split(',').filter(Boolean);
    const minScore = parseFloat(url.searchParams.get('minScore') || '0.7');

    if (!query) {
      return NextResponse.json({ 
        error: 'Query parameter "q" is required' 
      }, { status: 400 });
    }

    const db = await connectToDatabase();
    
    // Verify user belongs to organization
    const user = await db.collection('users').findOne({
      _id: new ObjectId(userId),
      orgId: new ObjectId(orgId)
    });

    if (!user) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Build search filter for documents
    const documentFilter: any = { 
      orgId: new ObjectId(orgId),
      status: { $ne: 'deleted' },
      isActive: true
    };

    if (documentTypes && documentTypes.length > 0) {
      documentFilter.type = { $in: documentTypes };
    }

    // 1. Text search in documents
    const textSearchResults = await db.collection('documents')
      .find({
        ...documentFilter,
        $text: { $search: query }
      })
      .project({ score: { $meta: 'textScore' }, title: 1, description: 1, type: 1, category: 1 })
      .sort({ score: { $meta: 'textScore' } })
      .limit(limit)
      .toArray();

    // 2. TODO: Semantic search in AstraDB embeddings would go here
    // For now, we'll simulate semantic search results
    const semanticResults = await simulateSemanticSearch(db, orgId, query, limit, minScore);

    // 3. Search in document clauses for more granular results
    const clauseResults = await db.collection('document_clauses')
      .aggregate([
        {
          $match: {
            $text: { $search: query }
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
            start: 1,
            end: 1,
            pageNumber: 1,
            confidence: 1,
            score: { $meta: 'textScore' },
            documentId: { $arrayElemAt: ['$document._id', 0] },
            documentTitle: { $arrayElemAt: ['$document.title', 0] },
            documentType: { $arrayElemAt: ['$document.type', 0] }
          }
        },
        { $sort: { score: -1 } },
        { $limit: limit }
      ])
      .toArray();

    // Combine and rank results
    const combinedResults = [
      ...textSearchResults.map(doc => ({
        type: 'document',
        id: doc._id.toString(),
        title: doc.title,
        description: doc.description,
        documentType: doc.type,
        category: doc.category,
        score: doc.score || 0,
        relevanceType: 'title_description'
      })),
      ...semanticResults,
      ...clauseResults.map(clause => ({
        type: 'clause',
        id: clause._id.toString(),
        title: `${clause.documentTitle} - Page ${clause.pageNumber}`,
        description: clause.clauseText.substring(0, 200) + '...',
        documentId: clause.documentId.toString(),
        documentTitle: clause.documentTitle,
        documentType: clause.documentType,
        pageNumber: clause.pageNumber,
        score: clause.score || 0,
        relevanceType: 'content_match'
      }))
    ];

    // Sort by score and remove duplicates
    const uniqueResults = Array.from(
      new Map(combinedResults.map(item => [item.id, item])).values()
    ).sort((a, b) => b.score - a.score);

    // Get related analysis results if frameworks specified
    let analysisResults: any[] = [];
    if (frameworks && frameworks.length > 0) {
      analysisResults = await db.collection('document_analysis')
        .aggregate([
          {
            $match: {
              frameworks: { $in: frameworks },
              $or: [
                { 'gaps.issue': { $regex: query, $options: 'i' } },
                { 'recommendations.title': { $regex: query, $options: 'i' } }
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
              frameworks: 1,
              gaps: 1,
              recommendations: 1,
              documentId: { $arrayElemAt: ['$document._id', 0] },
              documentTitle: { $arrayElemAt: ['$document.title', 0] }
            }
          },
          { $limit: 10 }
        ])
        .toArray();
    }

    // Log the search
    await auditLog({
      orgId: orgId,
      userId: userId,
      action: 'search.performed',
      resourceType: 'search',
      resourceId: `search_${Date.now()}`,
      details: {
        query: query,
        resultsCount: uniqueResults.length,
        frameworks: frameworks,
        documentTypes: documentTypes
      },
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    });

    return NextResponse.json({
      success: true,
      data: {
        query: query,
        results: uniqueResults.slice(0, limit),
        analysisResults: analysisResults,
        totalResults: uniqueResults.length,
        searchTypes: ['document', 'clause', 'semantic'],
        filters: {
          frameworks,
          documentTypes,
          minScore
        }
      }
    });

  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json({
      error: 'Internal server error'
    }, { status: 500 });
  }
}

// Simulate semantic search until AstraDB integration is complete
async function simulateSemanticSearch(
  db: any, 
  orgId: string, 
  query: string, 
  limit: number, 
  minScore: number
): Promise<any[]> {
  // This would be replaced with actual AstraDB vector search
  // For now, return basic keyword matching with semantic-like scoring
  
  const keywords = query.toLowerCase().split(' ').filter(word => word.length > 2);
  
  const documents = await db.collection('documents')
    .find({
      orgId: new ObjectId(orgId),
      status: { $ne: 'deleted' },
      isActive: true,
      $or: keywords.map(keyword => ({
        $or: [
          { title: { $regex: keyword, $options: 'i' } },
          { description: { $regex: keyword, $options: 'i' } },
          { tags: { $regex: keyword, $options: 'i' } }
        ]
      }))
    })
    .limit(limit)
    .toArray();

  return documents.map((doc: any) => ({
    type: 'semantic',
    id: doc._id.toString(),
    title: doc.title,
    description: doc.description,
    documentType: doc.type,
    category: doc.category,
    score: 0.85 + Math.random() * 0.1, // Simulated semantic score
    relevanceType: 'semantic_similarity'
  }));
}
