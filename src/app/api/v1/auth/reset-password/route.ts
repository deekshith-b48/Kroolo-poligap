import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, connectToClient } from '@/lib/mongodb';
import { validatePassword, hashPassword } from '@/lib/auth';
import { ObjectId } from 'mongodb';

/**
 * Auth Password Reset API - Reset password using reset token
 * POST /api/v1/auth/reset-password
 */

interface ResetPasswordRequest {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

interface ResetPasswordResponse {
  success: boolean;
  message: string;
  data?: {
    user: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
    };
  };
  errors?: string[];
}

export async function POST(request: NextRequest): Promise<NextResponse<ResetPasswordResponse>> {
  try {
    const resetData: ResetPasswordRequest = await request.json();

    // Validate required fields
    const requiredFields: (keyof ResetPasswordRequest)[] = ['token', 'newPassword', 'confirmPassword'];
    const missingFields = requiredFields.filter(field => !resetData[field]);
    
    if (missingFields.length > 0) {
      return NextResponse.json({
        success: false,
        message: 'Missing required fields',
        errors: missingFields.map(field => `${field} is required`)
      }, { status: 400 });
    }

    // Validate password confirmation
    if (resetData.newPassword !== resetData.confirmPassword) {
      return NextResponse.json({
        success: false,
        message: 'Password confirmation does not match',
        errors: ['New password and confirmation password must match']
      }, { status: 400 });
    }

    // Validate password strength
    const passwordValidation = validatePassword(resetData.newPassword);
    if (!passwordValidation.valid) {
      return NextResponse.json({
        success: false,
        message: 'Password does not meet requirements',
        errors: passwordValidation.errors
      }, { status: 400 });
    }

    // Connect to database
    const db = await connectToDatabase();
    const usersCollection = db.collection('users');

    // Find user by reset token
    const user = await usersCollection.findOne({
      'passwordReset.token': resetData.token,
      'passwordReset.expires': { $gt: new Date() } // Token not expired
    });

    if (!user) {
      return NextResponse.json({
        success: false,
        message: 'Invalid or expired reset token',
        errors: ['Password reset token is invalid or has expired']
      }, { status: 400 });
    }

    // Check if user account is active (not suspended)
    if (user.status === 'suspended') {
      return NextResponse.json({
        success: false,
        message: 'Account is suspended',
        errors: ['Cannot reset password for suspended account']
      }, { status: 403 });
    }

    // Hash the new password
    const hashedPassword = await hashPassword(resetData.newPassword);

    // Update user password and clear reset token
    const client = await connectToClient();
    const session = client.startSession();

    try {
      await session.withTransaction(async () => {
        // Update user password and clear reset data
        await usersCollection.updateOne(
          { _id: user._id },
          {
            $set: {
              password: hashedPassword,
              'security.passwordChangedAt': new Date(),
              'security.failedLoginAttempts': 0, // Reset failed login attempts
              updatedAt: new Date()
            },
            $unset: {
              'passwordReset.token': '',
              'passwordReset.expires': '',
              'passwordReset.requestedAt': ''
            }
          },
          { session }
        );

        // Create audit log entry
        const auditLogsCollection = db.collection('audit_logs');
        await auditLogsCollection.insertOne({
          userId: user._id.toString(),
          organizationId: user.organizationId.toString(),
          action: 'user.password_reset_completed',
          resourceType: 'user',
          resourceId: user._id.toString(),
          details: {
            email: user.email,
            resetToken: resetData.token,
            completedFromIp: request.headers.get('x-forwarded-for') || 'unknown'
          },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
          timestamp: new Date(),
          createdAt: new Date()
        }, { session });

        // TODO: Send password change confirmation email
        // This should include:
        // 1. Confirmation that password was successfully changed
        // 2. Security information (IP address, time, etc.)
        // 3. Instructions on what to do if user didn't make this change
        // 4. Recommendation to review account security
        
        console.log(`Password reset completed for user ${user.email}`);
        // In production, replace console.log with actual email sending
      });
    } finally {
      await session.endSession();
    }

    return NextResponse.json({
      success: true,
      message: 'Password reset successfully',
      data: {
        user: {
          id: user._id.toString(),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName
        }
      }
    }, { status: 200 });

  } catch (error) {
    console.error('Reset password API error:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Internal server error',
      errors: ['An unexpected error occurred during password reset']
    }, { status: 500 });
  }
}
