import { NextRequest, NextResponse } from 'next/server';

/**
 * Authentication API
 * POST /api/auth/login
 * POST /api/auth/logout
 * GET /api/auth/user
 * POST /api/auth/refresh
 * 
 * Handles user authentication with OAuth and JWT tokens
 */

interface LoginRequest {
  provider: 'google' | 'github' | 'microsoft' | 'email';
  code?: string; // OAuth authorization code
  email?: string; // For email login
  password?: string; // For email login
  redirectUri?: string;
}

interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  provider: string;
  organizationId?: string;
  role: 'admin' | 'user' | 'viewer';
  permissions: string[];
  lastLogin: string;
  createdAt: string;
}

interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

// Mock user database
const mockUsers: Map<string, User> = new Map([
  ['user1@example.com', {
    id: 'user_1',
    email: 'user1@example.com',
    name: 'John Doe',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=john',
    provider: 'google',
    organizationId: 'org_1',
    role: 'admin',
    permissions: ['read', 'write', 'admin', 'analyze', 'manage_platforms'],
    lastLogin: new Date().toISOString(),
    createdAt: '2024-01-15T08:00:00Z'
  }],
  ['user2@example.com', {
    id: 'user_2',
    email: 'user2@example.com',
    name: 'Jane Smith',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=jane',
    provider: 'github',
    organizationId: 'org_1',
    role: 'user',
    permissions: ['read', 'write', 'analyze'],
    lastLogin: new Date(Date.now() - 3600000).toISOString(),
    createdAt: '2024-01-20T10:30:00Z'
  }]
]);

// Mock active sessions
const activeSessions: Map<string, {
  userId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  createdAt: string;
}> = new Map();

export async function POST(request: NextRequest) {
  try {
    const { pathname } = new URL(request.url);
    const action = pathname.split('/').pop();

    switch (action) {
      case 'login':
        return handleLogin(request);
      case 'logout':
        return handleLogout(request);
      case 'refresh':
        return handleRefresh(request);
      default:
        return NextResponse.json(
          { success: false, error: 'Invalid auth action' },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Auth error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Authentication failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    // Get current user info
    const authHeader = request.headers.get('authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { success: false, error: 'No authorization token provided' },
        { status: 401 }
      );
    }

    const token = authHeader.split(' ')[1];
    const session = Array.from(activeSessions.values()).find(s => s.accessToken === token);

    if (!session || session.expiresAt < Date.now()) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired token' },
        { status: 401 }
      );
    }

    const user = Array.from(mockUsers.values()).find(u => u.id === session.userId);
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        user,
        session: {
          expiresAt: new Date(session.expiresAt).toISOString(),
          createdAt: session.createdAt
        }
      }
    });

  } catch (error) {
    console.error('Get user error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to get user info',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

async function handleLogin(request: NextRequest): Promise<NextResponse> {
  const body: LoginRequest = await request.json();
  
  // Validate request
  if (!body.provider) {
    return NextResponse.json(
      { success: false, error: 'Provider is required' },
      { status: 400 }
    );
  }

  // In production, you would:
  // 1. Validate OAuth code with provider API
  // 2. Exchange code for access token
  // 3. Fetch user info from provider
  // 4. Create or update user in database
  // 5. Generate JWT tokens
  // 6. Set secure HTTP-only cookies

  // Mock OAuth validation and user lookup
  let user: User;
  
  if (body.provider === 'email' && body.email && body.password) {
    // Email/password login
    user = mockUsers.get(body.email) || createMockUser(body.email, 'email');
  } else {
    // OAuth login - simulate successful OAuth flow
    const mockEmail = `user${Math.random().toString(36).substr(2, 5)}@example.com`;
    user = createMockUser(mockEmail, body.provider);
  }

  // Generate tokens
  const accessToken = generateToken('access');
  const refreshToken = generateToken('refresh');
  const expiresIn = 3600; // 1 hour

  // Store session
  const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  activeSessions.set(sessionId, {
    userId: user.id,
    accessToken,
    refreshToken,
    expiresAt: Date.now() + (expiresIn * 1000),
    createdAt: new Date().toISOString()
  });

  // Update last login
  user.lastLogin = new Date().toISOString();
  mockUsers.set(user.email, user);

  const authResponse: AuthResponse = {
    user,
    accessToken,
    refreshToken,
    expiresIn
  };

  return NextResponse.json({
    success: true,
    data: authResponse,
    message: 'Login successful'
  });
}

async function handleLogout(request: NextRequest): Promise<NextResponse> {
  const authHeader = request.headers.get('authorization');
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    
    // Find and remove session
    activeSessions.forEach((session, sessionId) => {
      if (session.accessToken === token) {
        activeSessions.delete(sessionId);
      }
    });
  }

  return NextResponse.json({
    success: true,
    message: 'Logout successful'
  });
}

async function handleRefresh(request: NextRequest): Promise<NextResponse> {
  const body = await request.json();
  
  if (!body.refreshToken) {
    return NextResponse.json(
      { success: false, error: 'Refresh token is required' },
      { status: 400 }
    );
  }

  // Find session by refresh token
  const session = Array.from(activeSessions.values()).find(s => s.refreshToken === body.refreshToken);
  
  if (!session) {
    return NextResponse.json(
      { success: false, error: 'Invalid refresh token' },
      { status: 401 }
    );
  }

  const user = Array.from(mockUsers.values()).find(u => u.id === session.userId);
  
  if (!user) {
    return NextResponse.json(
      { success: false, error: 'User not found' },
      { status: 404 }
    );
  }

  // Generate new tokens
  const accessToken = generateToken('access');
  const newRefreshToken = generateToken('refresh');
  const expiresIn = 3600;

  // Update session
  session.accessToken = accessToken;
  session.refreshToken = newRefreshToken;
  session.expiresAt = Date.now() + (expiresIn * 1000);

  return NextResponse.json({
    success: true,
    data: {
      accessToken,
      refreshToken: newRefreshToken,
      expiresIn
    },
    message: 'Token refreshed successfully'
  });
}

function createMockUser(email: string, provider: string): User {
  const user: User = {
    id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    email,
    name: email.split('@')[0].replace(/[^a-zA-Z]/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email)}`,
    provider,
    organizationId: 'org_1',
    role: 'user',
    permissions: ['read', 'write', 'analyze'],
    lastLogin: new Date().toISOString(),
    createdAt: new Date().toISOString()
  };

  mockUsers.set(email, user);
  return user;
}

function generateToken(type: 'access' | 'refresh'): string {
  // In production, use proper JWT generation with signing
  const payload = {
    type,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + (type === 'access' ? 3600 : 604800), // 1 hour or 1 week
    jti: Math.random().toString(36).substr(2, 9)
  };

  // Mock JWT token structure
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const encodedPayload = btoa(JSON.stringify(payload));
  const signature = btoa(`mock_signature_${type}_${payload.jti}`);

  return `${header}.${encodedPayload}.${signature}`;
}
