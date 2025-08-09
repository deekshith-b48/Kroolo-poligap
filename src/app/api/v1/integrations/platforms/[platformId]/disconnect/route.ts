import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, connectToClient } from '@/lib/mongodb';
import { verifyJWT } from '@/lib/auth';
import { ObjectId } from 'mongodb';

/**
 * Disconnect Platform API - Disconnect from a platform integration
 * DELETE /api/v1/integrations/platforms/{platformId}/disconnect
 */

interface DisconnectPlatformResponse {
  success: boolean;
  message: string;
  data?: {
    platform: string;
    disconnectedAt: string;
  };
  errors?: string[];
}

export async function DELETE(request: NextRequest): Promise<NextResponse<DisconnectPlatformResponse>> {
  try {
    // Verify authentication
    const authResult = await verifyJWT(request);
    if (!authResult.success || !authResult.user) {
      return NextResponse.json({
        success: false,
        message: 'Authentication required',
        errors: ['Please log in to disconnect platforms']
      }, { status: 401 });
    }

    const userId = authResult.user.id;
    const organizationId = (authResult.user as any).organizationId;

    // Get platform ID from URL path
    const url = new URL(request.url);
    const pathParts = url.pathname.split('/');
    const platformIdIndex = pathParts.indexOf('platforms') + 1;
    const platformId = pathParts[platformIdIndex];

    if (!platformId || platformId === 'disconnect') {
      return NextResponse.json({
        success: false,
        message: 'Platform ID is required',
        errors: ['Platform identifier must be provided']
      }, { status: 400 });
    }

    // Connect to database
    const db = await connectToDatabase();
    const integrationsCollection = db.collection('platform_integrations');

    // Find existing integration
    const existingIntegration = await integrationsCollection.findOne({
      organizationId: new ObjectId(organizationId),
      platform: platformId
    });

    if (!existingIntegration) {
      return NextResponse.json({
        success: false,
        message: 'Platform integration not found',
        errors: ['No active connection found for this platform']
      }, { status: 404 });
    }

    // Disconnect platform and create audit log
    const client = await connectToClient();
    const session = client.startSession();
    const disconnectedAt = new Date();

    try {
      await session.withTransaction(async () => {
        // Update integration status to disconnected
        await integrationsCollection.updateOne(
          { _id: existingIntegration._id },
          {
            $set: {
              status: 'disconnected',
              disconnectedAt,
              disconnectedBy: new ObjectId(userId),
              updatedAt: new Date()
            }
          },
          { session }
        );

        // Create audit log entry
        const auditLogsCollection = db.collection('audit_logs');
        await auditLogsCollection.insertOne({
          userId: userId,
          organizationId: organizationId,
          action: 'platform.disconnected',
          resourceType: 'platform_integration',
          resourceId: existingIntegration.connectionId,
          details: {
            platform: existingIntegration.platform,
            connectionId: existingIntegration.connectionId,
            connectedDuration: disconnectedAt.getTime() - existingIntegration.connectedAt.getTime()
          },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
          timestamp: new Date(),
          createdAt: new Date()
        }, { session });

        // TODO: Clean up platform-specific resources
        // This might include:
        // 1. Removing webhook subscriptions
        // 2. Canceling scheduled sync jobs
        // 3. Clearing cached credentials
        // 4. Optionally removing synced documents (with user confirmation)
      });
    } finally {
      await session.endSession();
    }

    return NextResponse.json({
      success: true,
      message: `Successfully disconnected from ${existingIntegration.platform}`,
      data: {
        platform: existingIntegration.platform,
        disconnectedAt: disconnectedAt.toISOString()
      }
    }, { status: 200 });

  } catch (error) {
    console.error('Disconnect platform API error:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Internal server error',
      errors: ['An unexpected error occurred while disconnecting platform']
    }, { status: 500 });
  }
}
