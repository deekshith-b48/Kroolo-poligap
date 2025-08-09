import { NextRequest } from 'next/server';
import { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import GitHubProvider from 'next-auth/providers/github';
import CredentialsProvider from 'next-auth/providers/credentials';
import { jwtVerify, SignJWT } from 'jose';
import { ObjectId } from 'mongodb';
import { connectToDatabase } from './mongodb';
import { User, UserRole } from '@/types';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'your-secret-key-change-this-in-production'
);

const JWT_ALGORITHM = 'HS256';

export interface JWTPayload {
  sub: string; // user ID
  email: string;
  name: string;
  org: string; // organization ID
  role: string;
  permissions: string[];
  iat: number;
  exp: number;
  jti: string;
  [key: string]: any; // Index signature for JOSE compatibility
}

export interface AuthResult {
  success: boolean;
  user?: User;
  error?: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

// Generate JWT tokens
export async function generateTokens(user: any, customExpiry?: string): Promise<TokenPair> {
  const now = Math.floor(Date.now() / 1000);
  
  // Parse custom expiry or use defaults
  let accessTokenExpiry: number;
  let refreshTokenExpiry: number;
  
  if (customExpiry) {
    // Parse custom expiry format (e.g., '15m', '24h', '30d')
    const match = customExpiry.match(/^(\d+)([mhd])$/);
    if (match) {
      const value = parseInt(match[1]);
      const unit = match[2];
      
      switch (unit) {
        case 'm':
          accessTokenExpiry = now + (value * 60);
          break;
        case 'h':
          accessTokenExpiry = now + (value * 60 * 60);
          break;
        case 'd':
          accessTokenExpiry = now + (value * 24 * 60 * 60);
          break;
        default:
          accessTokenExpiry = now + (15 * 60); // default 15 minutes
      }
    } else {
      accessTokenExpiry = now + (15 * 60); // default 15 minutes
    }
    
    // Refresh token is always longer than access token
    refreshTokenExpiry = Math.max(accessTokenExpiry + (24 * 60 * 60), now + (7 * 24 * 60 * 60));
  } else {
    accessTokenExpiry = now + (15 * 60); // 15 minutes
    refreshTokenExpiry = now + (7 * 24 * 60 * 60); // 7 days
  }

  // Access token payload
  const accessPayload: JWTPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    org: user.organizationId || 'demo-org-id',
    role: user.role || 'viewer',
    permissions: user.permissions || [],
    iat: now,
    exp: accessTokenExpiry,
    jti: generateJTI()
  };

  // Refresh token payload
  const refreshPayload = {
    sub: user.id,
    type: 'refresh',
    iat: now,
    exp: refreshTokenExpiry,
    jti: generateJTI()
  };

  try {
    const accessToken = await new SignJWT(accessPayload)
      .setProtectedHeader({ alg: JWT_ALGORITHM })
      .sign(JWT_SECRET);

    const refreshToken = await new SignJWT(refreshPayload)
      .setProtectedHeader({ alg: JWT_ALGORITHM })
      .sign(JWT_SECRET);

    return {
      accessToken,
      refreshToken,
      expiresIn: accessTokenExpiry - now // Time until expiry in seconds
    };
  } catch (error) {
    console.error('Token generation error:', error);
    throw new Error('Failed to generate tokens');
  }
}

// Verify JWT token
export async function verifyJWT(request: NextRequest): Promise<AuthResult> {
  try {
    const authHeader = request.headers.get('authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return {
        success: false,
        error: 'No authorization token provided'
      };
    }

    const token = authHeader.split(' ')[1];
    
    // Verify the token
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const jwtPayload = payload as unknown as JWTPayload;

    // Get user details from database
    const db = await connectToDatabase();
    const usersCollection = db.collection('users');
    
    // Try to find user by ObjectId first, then by string ID
    let user = null;
    try {
      if (ObjectId.isValid(jwtPayload.sub)) {
        user = await usersCollection.findOne({
          _id: new ObjectId(jwtPayload.sub),
          isActive: true
        });
      }
      
      // If not found and it's not a valid ObjectId, try string lookup
      if (!user) {
        user = await usersCollection.findOne({
          userId: jwtPayload.sub,
          isActive: true
        });
      }
    } catch (error) {
      console.error('User lookup error:', error);
    }

    if (!user) {
      return {
        success: false,
        error: 'User not found or inactive'
      };
    }

    // Convert MongoDB document to User interface
    const userData: any = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      provider: user.provider,
      organizationId: user.organizationId?.toString() || 'demo-org-id',
      role: user.role || 'viewer',
      permissions: user.permissions || [],
      settings: user.settings || {
        theme: 'light',
        language: 'en',
        notifications: {
          email: true,
          slack: false,
          inApp: true
        }
      },
      lastLogin: user.lastLogin?.toISOString() || new Date().toISOString(),
      createdAt: user.createdAt?.toISOString() || new Date().toISOString()
    };

    return {
      success: true,
      user: userData
    };

  } catch (error) {
    console.error('JWT verification error:', error);
    
    if (error instanceof Error) {
      if (error.message.includes('expired')) {
        return {
          success: false,
          error: 'Token expired'
        };
      }
      if (error.message.includes('invalid')) {
        return {
          success: false,
          error: 'Invalid token'
        };
      }
    }

    return {
      success: false,
      error: 'Token verification failed'
    };
  }
}

// Check if user has required permissions
export function hasPermission(user: any, requiredPermissions: string | string[]): boolean {
  if (user.role === 'super_admin') {
    return true; // Super admin has all permissions
  }

  const permissions = Array.isArray(requiredPermissions) 
    ? requiredPermissions 
    : [requiredPermissions];

  return permissions.every(permission => 
    user.permissions.includes(permission) || 
    user.permissions.includes('*') // Wildcard permission
  );
}

// Role-based permission check
export function hasRole(user: any, requiredRoles: string | string[]): boolean {
  const roles = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
  return roles.includes(user.role);
}

// Generate JWT ID
function generateJTI(): string {
  return Math.random().toString(36).substr(2, 9);
}

// Permission constants
export const PERMISSIONS = {
  // Document permissions
  DOCUMENTS_READ: 'documents:read',
  DOCUMENTS_WRITE: 'documents:write',
  DOCUMENTS_DELETE: 'documents:delete',
  DOCUMENTS_ADMIN: 'documents:admin',

  // Analysis permissions
  ANALYSIS_RUN: 'analysis:run',
  ANALYSIS_VIEW: 'analysis:view',
  ANALYSIS_ADMIN: 'analysis:admin',

  // Integration permissions
  INTEGRATIONS_READ: 'integrations:read',
  INTEGRATIONS_MANAGE: 'integrations:manage',
  INTEGRATIONS_ADMIN: 'integrations:admin',

  // Organization permissions
  ORGANIZATION_READ: 'organization:read',
  ORGANIZATION_WRITE: 'organization:write',
  ORGANIZATION_ADMIN: 'organization:admin',

  // User management permissions
  USERS_READ: 'users:read',
  USERS_WRITE: 'users:write',
  USERS_ADMIN: 'users:admin',

  // Reporting permissions
  REPORTS_READ: 'reports:read',
  REPORTS_GENERATE: 'reports:generate',
  REPORTS_ADMIN: 'reports:admin'
} as const;

// Role definitions
export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  ANALYST: 'analyst',
  VIEWER: 'viewer'
} as const;

// Validate password strength
export function validatePassword(password: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

// Hash password (in production, use bcrypt)
export async function hashPassword(password: string): Promise<string> {
  // This is a simple hash for demo purposes
  // In production, use bcrypt or argon2
  const encoder = new TextEncoder();
  const data = encoder.encode(password + process.env.PASSWORD_SALT);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Verify password
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const passwordHash = await hashPassword(password);
  return passwordHash === hash;
}

// Generate secure random string
export function generateSecureString(length: number = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  const randomArray = new Uint8Array(length);
  crypto.getRandomValues(randomArray);
  
  for (let i = 0; i < length; i++) {
    result += chars.charAt(randomArray[i] % chars.length);
  }
  
  return result;
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  jwt: {
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || 'demo-google-client-id',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'demo-google-secret',
    }),
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID || 'demo-github-client-id',
      clientSecret: process.env.GITHUB_CLIENT_SECRET || 'demo-github-secret',
    }),
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        // For demo purposes, we'll handle this in a real implementation
        if (!credentials?.email || !credentials?.password) {
          return null;
        }
        
        // In a real app, verify against your database
        // This is just for development
        if (credentials.email === 'admin@poligap.com' && credentials.password === 'demo123') {
          return {
            id: 'demo-user-id',
            name: 'Demo Admin',
            email: 'admin@poligap.com',
          };
        }
        
        return null;
      }
    })
  ],
  callbacks: {
    async jwt({ token, user, account }) {
      if (user) {
        // First time login - assign default values for demo
        token.role = 'owner';
        token.orgId = 'demo-org-id';
        token.userId = user.id || 'demo-user-id';
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        // Extend the session user object with our custom properties
        (session.user as any).id = token.userId as string;
        (session.user as any).role = token.role as UserRole;
        (session.user as any).orgId = token.orgId as string;
      }
      return session;
    },
    async signIn({ user, account, profile }) {
      // Allow sign in for demo
      return true;
    },
    async redirect({ url, baseUrl }) {
      // Redirect to dashboard after login
      if (url.startsWith('/')) return `${baseUrl}${url}`;
      else if (new URL(url).origin === baseUrl) return url;
      return `${baseUrl}/dashboard`;
    },
  },
  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },
  debug: process.env.NODE_ENV === 'development',
};
