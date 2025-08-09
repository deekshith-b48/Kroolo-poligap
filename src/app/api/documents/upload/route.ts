import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase } from '@/lib/database';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const files = formData.getAll('files') as File[];
    const framework = formData.get('framework') as string;
    const organizationId = formData.get('organizationId') as string;

    if (!files.length || !framework) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Validate file types and sizes
    const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'];
    const maxSize = 10 * 1024 * 1024; // 10MB

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        return NextResponse.json({ 
          error: `File type ${file.type} not supported. Please use PDF, DOCX, or DOC files.` 
        }, { status: 400 });
      }
      
      if (file.size > maxSize) {
        return NextResponse.json({ 
          error: `File ${file.name} exceeds 10MB limit.` 
        }, { status: 400 });
      }
    }

    const { db } = await connectToDatabase();
    
    // Process each file
    const uploadResults: any[] = [];
    
    for (const file of files) {
      const fileBuffer = Buffer.from(await file.arrayBuffer());
      
      // Create document record
      const document = {
        filename: file.name,
        originalName: file.name,
        mimeType: file.type,
        size: file.size,
        uploadedBy: session.user.email,
        organizationId,
        framework,
        status: 'uploaded',
        uploadedAt: new Date(),
        metadata: {
          checksum: '', // You would calculate this
          version: '1.0'
        }
      };

      // Insert document record
      const result = await db.collection('documents').insertOne(document);
      
      // In a real implementation, you would:
      // 1. Store the file in cloud storage (AWS S3, Google Cloud Storage, etc.)
      // 2. Extract text content using libraries like pdf-parse, mammoth (for docx)
      // 3. Store the extracted content in vector database (AstraDB)
      // 4. Generate embeddings for semantic search
      
      uploadResults.push({
        id: result.insertedId,
        filename: file.name,
        size: file.size,
        status: 'uploaded'
      });
    }

    // Trigger async compliance analysis
    // In a real implementation, this would be a background job
    setTimeout(async () => {
      await triggerComplianceAnalysis(uploadResults.map(r => r.id), framework, organizationId);
    }, 1000);

    return NextResponse.json({
      success: true,
      message: `${files.length} files uploaded successfully`,
      documents: uploadResults
    });

  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

async function triggerComplianceAnalysis(documentIds: string[], framework: string, organizationId: string) {
  try {
    const { db } = await connectToDatabase();
    
    // Create analysis job
    const analysisJob = {
      documentIds,
      framework,
      organizationId,
      status: 'processing',
      createdAt: new Date(),
      progress: 0
    };
    
    const result = await db.collection('analysis_jobs').insertOne(analysisJob);
    
    // In a real implementation, you would:
    // 1. Extract text from documents
    // 2. Send to AI service for gap analysis
    // 3. Process results and store compliance gaps
    // 4. Generate remediation recommendations
    // 5. Update job status to 'completed'
    
    // Simulate analysis completion
    setTimeout(async () => {
      await db.collection('analysis_jobs').updateOne(
        { _id: result.insertedId },
        { 
          $set: { 
            status: 'completed', 
            progress: 100,
            completedAt: new Date()
          }
        }
      );
    }, 5000);
    
  } catch (error) {
    console.error('Analysis trigger error:', error);
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const organizationId = searchParams.get('organizationId');
    
    if (!organizationId) {
      return NextResponse.json({ error: 'Organization ID required' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    
    const documents = await db.collection('documents')
      .find({ organizationId })
      .sort({ uploadedAt: -1 })
      .limit(50)
      .toArray();

    return NextResponse.json({ documents });

  } catch (error) {
    console.error('Get documents error:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}
