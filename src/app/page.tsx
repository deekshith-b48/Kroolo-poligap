import { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  FileText, 
  Shield, 
  Brain, 
  Users, 
  CheckCircle, 
  AlertTriangle,
  BarChart3,
  Zap
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'AI-Powered Compliance Platform',
  description: 'Upload policy documents, detect compliance gaps, and generate remediation plans with AI.',
};

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Navigation */}
      <nav className="bg-white/80 backdrop-blur-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <img 
                src="/assets/icons/kroolo-dark-logo.svg" 
                alt="POLIGAP" 
                className="h-8 w-auto"
              />
              <span className="ml-2 text-xl font-bold text-gray-900">POLIGAP</span>
            </div>
            <div className="flex items-center space-x-4">
              <Link 
                href="/auth/signin" 
                className="text-gray-600 hover:text-gray-900 transition-colors"
              >
                Sign In
              </Link>
              <Link href="/auth/signin">
                <Button className="poligap-button-primary">
                  Get Started
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative py-20 lg:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6">
              AI-Powered
              <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent"> Compliance </span>
              Platform
            </h1>
            <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
              Upload policy documents, detect compliance gaps against regulatory frameworks like GDPR and HIPAA, 
              and generate AI-powered remediation plans. Collaborate with your team in real-time.
            </p>
            <div className="flex justify-center space-x-4">
              <Link href="/auth/signin">
                <Button size="lg" className="poligap-button-primary text-lg px-8 py-3">
                  Start Free Trial
                </Button>
              </Link>
              <Button 
                variant="outline" 
                size="lg" 
                className="text-lg px-8 py-3 border-2 border-gray-300"
              >
                Watch Demo
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Complete Compliance Solution
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Everything you need to manage compliance, from document analysis to policy generation
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <Card className="border-2 border-gray-100 hover:border-blue-200 transition-colors">
              <CardHeader>
                <FileText className="h-10 w-10 text-blue-600 mb-2" />
                <CardTitle>Document Upload & Analysis</CardTitle>
                <CardDescription>
                  Upload PDF and DOCX policy documents with AI-powered content extraction and analysis
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-2 border-gray-100 hover:border-blue-200 transition-colors">
              <CardHeader>
                <Shield className="h-10 w-10 text-green-600 mb-2" />
                <CardTitle>Compliance Gap Detection</CardTitle>
                <CardDescription>
                  Automatically detect gaps against GDPR, HIPAA, ISO27001, SOC2, and other frameworks
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-2 border-gray-100 hover:border-blue-200 transition-colors">
              <CardHeader>
                <Brain className="h-10 w-10 text-purple-600 mb-2" />
                <CardTitle>AI Remediation Plans</CardTitle>
                <CardDescription>
                  Generate detailed remediation plans with actionable steps to fix compliance gaps
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-2 border-gray-100 hover:border-blue-200 transition-colors">
              <CardHeader>
                <Zap className="h-10 w-10 text-yellow-600 mb-2" />
                <CardTitle>Policy Generator</CardTitle>
                <CardDescription>
                  Create custom policies with AI assistance based on your industry and requirements
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-2 border-gray-100 hover:border-blue-200 transition-colors">
              <CardHeader>
                <Users className="h-10 w-10 text-indigo-600 mb-2" />
                <CardTitle>Team Collaboration</CardTitle>
                <CardDescription>
                  Assign tasks, track progress, and collaborate with your team in real-time
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-2 border-gray-100 hover:border-blue-200 transition-colors">
              <CardHeader>
                <BarChart3 className="h-10 w-10 text-red-600 mb-2" />
                <CardTitle>Compliance Dashboard</CardTitle>
                <CardDescription>
                  Monitor compliance scores, track gaps, and view analytics with interactive dashboards
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
            <div>
              <div className="text-4xl font-bold text-blue-600 mb-2">99%</div>
              <div className="text-lg font-medium text-gray-900">Accuracy Rate</div>
              <div className="text-gray-600">AI compliance detection</div>
            </div>
            <div>
              <div className="text-4xl font-bold text-green-600 mb-2">50+</div>
              <div className="text-lg font-medium text-gray-900">Frameworks</div>
              <div className="text-gray-600">Supported regulations</div>
            </div>
            <div>
              <div className="text-4xl font-bold text-purple-600 mb-2">10x</div>
              <div className="text-lg font-medium text-gray-900">Faster</div>
              <div className="text-gray-600">Than manual review</div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-blue-600 to-indigo-700">
        <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-white mb-4">
            Ready to Streamline Your Compliance?
          </h2>
          <p className="text-xl text-blue-100 mb-8">
            Join thousands of organizations using POLIGAP to automate their compliance workflows
          </p>
          <Link href="/auth/signin">
            <Button size="lg" className="bg-white text-blue-600 hover:bg-gray-50 text-lg px-8 py-3">
              Start Your Free Trial
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center mb-4">
                <img 
                  src="/assets/icons/kroolo-light-logo.svg" 
                  alt="POLIGAP" 
                  className="h-8 w-auto"
                />
                <span className="ml-2 text-xl font-bold">POLIGAP</span>
              </div>
              <p className="text-gray-400">
                AI-powered compliance platform for modern businesses
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Product</h3>
              <ul className="space-y-2 text-gray-400">
                <li><a href="#" className="hover:text-white">Features</a></li>
                <li><a href="#" className="hover:text-white">Pricing</a></li>
                <li><a href="#" className="hover:text-white">Security</a></li>
                <li><a href="#" className="hover:text-white">API</a></li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Resources</h3>
              <ul className="space-y-2 text-gray-400">
                <li><a href="#" className="hover:text-white">Documentation</a></li>
                <li><a href="#" className="hover:text-white">Blog</a></li>
                <li><a href="#" className="hover:text-white">Support</a></li>
                <li><a href="#" className="hover:text-white">Status</a></li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Company</h3>
              <ul className="space-y-2 text-gray-400">
                <li><a href="#" className="hover:text-white">About</a></li>
                <li><a href="#" className="hover:text-white">Careers</a></li>
                <li><a href="#" className="hover:text-white">Privacy</a></li>
                <li><a href="#" className="hover:text-white">Terms</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
            <p>&copy; 2024 POLIGAP. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
