import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, connectToClient } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

/**
 * Auth Email Verification API - Verify user email with verification token
 * GET /api/v1/auth/verify-email?token=<verification_token>
 */

interface VerifyEmailResponse {
  success: boolean;
  message: string;
  data?: {
    user: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      status: string;
    };
  };
  errors?: string[];
}

export async function GET(request: NextRequest): Promise<NextResponse<VerifyEmailResponse>> {
  try {
    // Get verification token from query parameters
    const searchParams = request.nextUrl.searchParams;
    const verificationToken = searchParams.get('token');

    if (!verificationToken) {
      return NextResponse.json({
        success: false,
        message: 'Verification token is required',
        errors: ['Token parameter is missing']
      }, { status: 400 });
    }

    // Connect to database
    const db = await connectToDatabase();
    const usersCollection = db.collection('users');

    // Find user by verification token
    const user = await usersCollection.findOne({
      'emailVerification.token': verificationToken,
      'emailVerification.expires': { $gt: new Date() } // Token not expired
    });

    if (!user) {
      return NextResponse.json({
        success: false,
        message: 'Invalid or expired verification token',
        errors: ['Verification token is invalid or has expired']
      }, { status: 400 });
    }

    // Check if email is already verified
    if (user.emailVerification?.verified) {
      return NextResponse.json({
        success: true,
        message: 'Email already verified',
        data: {
          user: {
            id: user._id.toString(),
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            status: user.status
          }
        }
      }, { status: 200 });
    }

    // Update user to mark email as verified
    const client = await connectToClient();
    const session = client.startSession();

    try {
      await session.withTransaction(async () => {
        // Update user verification status
        await usersCollection.updateOne(
          { _id: user._id },
          {
            $set: {
              'emailVerification.verified': true,
              'emailVerification.verifiedAt': new Date(),
              status: 'active', // Activate user account
              updatedAt: new Date()
            },
            $unset: {
              'emailVerification.token': '',
              'emailVerification.expires': ''
            }
          },
          { session }
        );

        // Create audit log entry
        const auditLogsCollection = db.collection('audit_logs');
        await auditLogsCollection.insertOne({
          userId: user._id.toString(),
          organizationId: user.organizationId.toString(),
          action: 'user.email_verified',
          resourceType: 'user',
          resourceId: user._id.toString(),
          details: {
            email: user.email,
            verificationToken: verificationToken
          },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
          timestamp: new Date(),
          createdAt: new Date()
        }, { session });

        // TODO: Send welcome email or trigger onboarding sequence
        // This could include:
        // 1. Welcome email with next steps
        // 2. Trigger onboarding flow
        // 3. Create default user settings
        // 4. Send notification to organization admins
      });
    } finally {
      await session.endSession();
    }

    return NextResponse.json({
      success: true,
      message: 'Email verified successfully',
      data: {
        user: {
          id: user._id.toString(),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          status: 'active'
        }
      }
    }, { status: 200 });

  } catch (error) {
    console.error('Email verification API error:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Internal server error',
      errors: ['An unexpected error occurred during email verification']
    }, { status: 500 });
  }
}
