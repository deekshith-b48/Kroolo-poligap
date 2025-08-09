import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, connectToClient } from '@/lib/mongodb';
import { generateSecureString } from '@/lib/auth';

/**
 * Auth Password Reset Request API - Request password reset token
 * POST /api/v1/auth/forgot-password
 */

interface ForgotPasswordRequest {
  email: string;
}

interface ForgotPasswordResponse {
  success: boolean;
  message: string;
  data?: {
    email: string;
    tokenSent: boolean;
  };
  errors?: string[];
}

export async function POST(request: NextRequest): Promise<NextResponse<ForgotPasswordResponse>> {
  try {
    const requestData: ForgotPasswordRequest = await request.json();

    // Validate required fields
    if (!requestData.email) {
      return NextResponse.json({
        success: false,
        message: 'Email is required',
        errors: ['Email field is required']
      }, { status: 400 });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(requestData.email)) {
      return NextResponse.json({
        success: false,
        message: 'Invalid email format',
        errors: ['Please provide a valid email address']
      }, { status: 400 });
    }

    // Connect to database
    const db = await connectToDatabase();
    const usersCollection = db.collection('users');

    // Find user by email
    const user = await usersCollection.findOne({ 
      email: requestData.email.toLowerCase() 
    });

    // Always return success for security reasons (don't reveal if email exists)
    // But only send reset email if user actually exists
    if (user && user.status !== 'suspended') {
      // Generate password reset token
      const resetToken = generateSecureString(32);
      const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

      const client = await connectToClient();
      const session = client.startSession();

      try {
        await session.withTransaction(async () => {
          // Update user with password reset token
          await usersCollection.updateOne(
            { _id: user._id },
            {
              $set: {
                'passwordReset.token': resetToken,
                'passwordReset.expires': resetExpires,
                'passwordReset.requestedAt': new Date(),
                updatedAt: new Date()
              }
            },
            { session }
          );

          // Create audit log entry
          const auditLogsCollection = db.collection('audit_logs');
          await auditLogsCollection.insertOne({
            userId: user._id.toString(),
            organizationId: user.organizationId.toString(),
            action: 'user.password_reset_requested',
            resourceType: 'user',
            resourceId: user._id.toString(),
            details: {
              email: user.email,
              requestedFromIp: request.headers.get('x-forwarded-for') || 'unknown'
            },
            ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
            userAgent: request.headers.get('user-agent') || 'unknown',
            timestamp: new Date(),
            createdAt: new Date()
          }, { session });

          // TODO: Send password reset email
          // This should include:
          // 1. Send email with reset link containing the token
          // 2. Email should be formatted professionally
          // 3. Include security information (IP address, time, etc.)
          // 4. Provide instructions on what to do if user didn't request reset
          // 
          // Example email content:
          // - Subject: "Password Reset Request for Your Poligap Account"
          // - Link: https://app.poligap.com/auth/reset-password?token={resetToken}
          // - Security info: "This request was made from IP: {ip} at {time}"
          // - Instructions: "If you didn't request this, please ignore this email"
          
          console.log(`Password reset requested for ${user.email}. Token: ${resetToken}`);
          // In production, replace console.log with actual email sending
        });
      } finally {
        await session.endSession();
      }
    }

    // Always return success response for security
    return NextResponse.json({
      success: true,
      message: 'If an account with that email exists, a password reset link has been sent',
      data: {
        email: requestData.email.toLowerCase(),
        tokenSent: true
      }
    }, { status: 200 });

  } catch (error) {
    console.error('Forgot password API error:', error);
    
    return NextResponse.json({
      success: false,
      message: 'Internal server error',
      errors: ['An unexpected error occurred while processing password reset request']
    }, { status: 500 });
  }
}
