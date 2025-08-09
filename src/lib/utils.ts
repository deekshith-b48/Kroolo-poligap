import { ComplianceFramework, GapSeverity, ComplianceStatus } from '@/types';

// Tailwind CSS class name utility
export function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}

// Format file size
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Format date
export function formatDate(date: Date | string): string {
  const d = new Date(date);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(date: Date | string): string {
  const d = new Date(date);
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(date: Date | string): string {
  const d = new Date(date);
  const now = new Date();
  const diffInHours = (now.getTime() - d.getTime()) / (1000 * 60 * 60);
  
  if (diffInHours < 1) {
    const diffInMinutes = Math.floor(diffInHours * 60);
    return `${diffInMinutes} minute${diffInMinutes !== 1 ? 's' : ''} ago`;
  } else if (diffInHours < 24) {
    const hours = Math.floor(diffInHours);
    return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  } else if (diffInHours < 24 * 7) {
    const days = Math.floor(diffInHours / 24);
    return `${days} day${days !== 1 ? 's' : ''} ago`;
  } else {
    return formatDate(d);
  }
}

// Compliance utilities
export function getComplianceFrameworkLabel(framework: ComplianceFramework): string {
  const labels: Record<ComplianceFramework, string> = {
    GDPR: 'General Data Protection Regulation',
    HIPAA: 'Health Insurance Portability and Accountability Act',
    ISO27001: 'ISO/IEC 27001 Information Security',
    SOC2: 'SOC 2 Type II',
    'PCI-DSS': 'Payment Card Industry Data Security Standard',
    CCPA: 'California Consumer Privacy Act',
    NIST: 'NIST Cybersecurity Framework',
    Custom: 'Custom Framework',
  };
  return labels[framework] || framework;
}

export function getComplianceFrameworkColor(framework: ComplianceFramework): string {
  const colors: Record<ComplianceFramework, string> = {
    GDPR: 'bg-blue-100 text-blue-800 border-blue-200',
    HIPAA: 'bg-green-100 text-green-800 border-green-200',
    ISO27001: 'bg-purple-100 text-purple-800 border-purple-200',
    SOC2: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    'PCI-DSS': 'bg-red-100 text-red-800 border-red-200',
    CCPA: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    NIST: 'bg-gray-100 text-gray-800 border-gray-200',
    Custom: 'bg-pink-100 text-pink-800 border-pink-200',
  };
  return colors[framework] || 'bg-gray-100 text-gray-800 border-gray-200';
}

export function getSeverityColor(severity: GapSeverity): string {
  const colors: Record<GapSeverity, string> = {
    low: 'bg-green-100 text-green-800 border-green-200',
    medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    high: 'bg-orange-100 text-orange-800 border-orange-200',
    critical: 'bg-red-100 text-red-800 border-red-200',
  };
  return colors[severity];
}

export function getComplianceStatusColor(status: ComplianceStatus): string {
  const colors: Record<ComplianceStatus, string> = {
    compliant: 'bg-green-100 text-green-800 border-green-200',
    partial: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    missing: 'bg-red-100 text-red-800 border-red-200',
  };
  return colors[status];
}

export function getComplianceStatusIcon(status: ComplianceStatus): string {
  const icons: Record<ComplianceStatus, string> = {
    compliant: '✅',
    partial: '⚠️',
    missing: '❌',
  };
  return icons[status];
}

// File type utilities
export function getFileTypeIcon(fileType: string): string {
  const icons: Record<string, string> = {
    pdf: '/assets/file-types/pdf.svg',
    docx: '/assets/file-types/docx.svg',
    doc: '/assets/file-types/docx.svg',
    txt: '/assets/file-types/txt.svg',
    xlsx: '/assets/file-types/excel.svg',
    xls: '/assets/file-types/excel.svg',
    pptx: '/assets/file-types/ppt.svg',
    ppt: '/assets/file-types/ppt.svg',
    jpg: '/assets/file-types/image.svg',
    jpeg: '/assets/file-types/image.svg',
    png: '/assets/file-types/image.svg',
    gif: '/assets/file-types/image.svg',
    mp4: '/assets/file-types/video.svg',
    avi: '/assets/file-types/video.svg',
    mov: '/assets/file-types/video.svg',
    mp3: '/assets/file-types/audio.svg',
    wav: '/assets/file-types/audio.svg',
  };
  return icons[fileType.toLowerCase()] || '/assets/file-types/unknown-format.svg';
}

export function isValidFileType(fileType: string): boolean {
  const allowedTypes = ['pdf', 'docx', 'doc'];
  return allowedTypes.includes(fileType.toLowerCase());
}

export function getFileExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() || '';
}

// Validation utilities
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function validatePassword(password: string): {
  isValid: boolean;
  errors: string[];
} {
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
    isValid: errors.length === 0,
    errors,
  };
}

// URL utilities
export function createQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const searchParams = new URLSearchParams();
  
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value));
    }
  });
  
  return searchParams.toString();
}

export function parseQueryString(queryString: string): Record<string, string> {
  const params = new URLSearchParams(queryString);
  const result: Record<string, string> = {};
  
  params.forEach((value, key) => {
    result[key] = value;
  });
  
  return result;
}

// Array utilities
export function groupBy<T>(array: T[], keyFn: (item: T) => string): Record<string, T[]> {
  return array.reduce((groups, item) => {
    const key = keyFn(item);
    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(item);
    return groups;
  }, {} as Record<string, T[]>);
}

export function sortBy<T>(array: T[], keyFn: (item: T) => any, direction: 'asc' | 'desc' = 'asc'): T[] {
  return [...array].sort((a, b) => {
    const aVal = keyFn(a);
    const bVal = keyFn(b);
    
    if (aVal < bVal) return direction === 'asc' ? -1 : 1;
    if (aVal > bVal) return direction === 'asc' ? 1 : -1;
    return 0;
  });
}

// Number utilities
export function formatNumber(num: number): string {
  return new Intl.NumberFormat().format(num);
}

export function formatPercentage(num: number, decimals: number = 1): string {
  return `${(num * 100).toFixed(decimals)}%`;
}

export function clamp(num: number, min: number, max: number): number {
  return Math.min(Math.max(num, min), max);
}

// Text utilities
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

export function capitalizeFirstLetter(string: string): string {
  return string.charAt(0).toUpperCase() + string.slice(1);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Local storage utilities
export function setLocalStorage(key: string, value: any): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch (error) {
    console.error('Failed to set localStorage:', error);
  }
}

export function getLocalStorage<T>(key: string, defaultValue: T): T {
  try {
    if (typeof window !== 'undefined') {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : defaultValue;
    }
    return defaultValue;
  } catch (error) {
    console.error('Failed to get localStorage:', error);
    return defaultValue;
  }
}

export function removeLocalStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.error('Failed to remove localStorage:', error);
  }
}

// Debounce utility
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

// Generate random ID
export function generateId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

// Color utilities for charts
export const chartColors = {
  primary: '#2563eb',
  secondary: '#10b981',
  warning: '#f59e0b',
  danger: '#ef4444',
  info: '#06b6d4',
  purple: '#8b5cf6',
  pink: '#ec4899',
  gray: '#6b7280',
};

export function getChartColor(index: number): string {
  const colors = Object.values(chartColors);
  return colors[index % colors.length];
}

// Export all utilities
// Additional utilities can be imported here when created
