import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, connectToClient } from '@/lib/mongodb';
import { verifyJWT } from '@/lib/auth';
import { ObjectId } from 'mongodb';

/**
 * Auth Logout API - User logout and token invalidation
 * POST /api/v1/auth/logout
 */

interface LogoutResponse {
  success: boolean;
  message: string;
  errors?: string[];
}

export async function POST(request: NextRequest): Promise<NextResponse<LogoutResponse>> {
  try {
    // Verify the JWT token from request headers
    const verificationResult = await verifyJWT(request);
    if (!verificationResult.success || !verificationResult.user) {
      return NextResponse.json({
        success: false,
        message: 'Invalid or expired token',
        errors: ['Token verification failed']
      }, { status: 401 });
    }

    const userId = verificationResult.user.id;
    // Get organizationId from the user data (it's included in the verification result)
    const organizationId = (verificationResult.user as any).organizationId || '';
    
    // Connect to database
    const db = await connectToDatabase();
    const client = await connectToClient();
    const session = client.startSession();

    try {
      await session.withTransaction(async () => {
        // Update user last logout time
        const usersCollection = db.collection('users');
        await usersCollection.updateOne(
          { _id: new ObjectId(userId) },
          {
            $set: {
              lastLogout: new Date()
            }
          },
          { session }
        );

        // Create audit log entry
        const auditLogsCollection = db.collection('audit_logs');
        await auditLogsCollection.insertOne({
          userId: userId,
          organizationId: organizationId,
          action: 'user.logout',
          resourceType: 'user',
          resourceId: userId,
          details: {
            userAgent: request.headers.get('user-agent') || 'unknown'
          },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
          timestamp: new Date(),
          createdAt: new Date()
        }, { session });

        // TODO: Add token to blacklist/invalidation list
        // In a production system, you would typically:
        // 1. Add the token JTI to a blacklist/revocation list
        // 2. Store it in Redis with expiration time
        // 3. Check this blacklist during token verification
        // For now, we'll just log the logout
      });
    } finally {
      await session.endSession();
    }

    return NextResponse.json({
      success: true,
      message: 'Logout successful'
    }, { status: 200 });

  } catch (error) {
    console.error('Logout API error:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Internal server error',
      errors: ['An unexpected error occurred during logout']
    }, { status: 500 });
  }
}
