'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Upload, 
  FileText, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  File,
  Shield
} from 'lucide-react';

interface UploadedFile {
  file: File;
  id: string;
  status: 'uploading' | 'processing' | 'complete' | 'error';
  progress: number;
  error?: string;
}

const SUPPORTED_FORMATS = ['.pdf', '.docx', '.doc'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export default function DocumentUploadPage() {
  const router = useRouter();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFramework, setSelectedFramework] = useState<string>('GDPR');

  const frameworks = [
    { value: 'GDPR', label: 'GDPR - General Data Protection Regulation' },
    { value: 'HIPAA', label: 'HIPAA - Health Insurance Portability Act' },
    { value: 'ISO27001', label: 'ISO27001 - Information Security' },
    { value: 'SOC2', label: 'SOC2 - Service Organization Control 2' },
    { value: 'PCI-DSS', label: 'PCI-DSS - Payment Card Industry' },
    { value: 'CCPA', label: 'CCPA - California Consumer Privacy Act' },
  ];

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFiles(Array.from(e.target.files));
    }
  };

  const handleFiles = (fileList: File[]) => {
    const validFiles = fileList.filter(file => {
      const extension = '.' + file.name.split('.').pop()?.toLowerCase();
      const isValidFormat = SUPPORTED_FORMATS.includes(extension);
      const isValidSize = file.size <= MAX_FILE_SIZE;
      return isValidFormat && isValidSize;
    });

    const newFiles: UploadedFile[] = validFiles.map(file => ({
      file,
      id: Math.random().toString(36).substring(2),
      status: 'uploading',
      progress: 0,
    }));

    setFiles(prev => [...prev, ...newFiles]);

    // Simulate upload process
    newFiles.forEach(uploadFile => {
      simulateUpload(uploadFile.id);
    });
  };

  const simulateUpload = (fileId: string) => {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 30;
      
      setFiles(prev => prev.map(file => 
        file.id === fileId 
          ? { 
              ...file, 
              progress: Math.min(progress, 100),
              status: progress >= 100 ? 'processing' : 'uploading'
            }
          : file
      ));

      if (progress >= 100) {
        clearInterval(interval);
        
        // Simulate processing
        setTimeout(() => {
          setFiles(prev => prev.map(file => 
            file.id === fileId 
              ? { ...file, status: 'complete', progress: 100 }
              : file
          ));
        }, 2000);
      }
    }, 200);
  };

  const removeFile = (fileId: string) => {
    setFiles(prev => prev.filter(file => file.id !== fileId));
  };

  const getFileIcon = (fileName: string) => {
    const extension = fileName.split('.').pop()?.toLowerCase();
    switch (extension) {
      case 'pdf':
        return <File className="h-8 w-8 text-red-500" />;
      case 'docx':
      case 'doc':
        return <FileText className="h-8 w-8 text-blue-500" />;
      default:
        return <FileText className="h-8 w-8 text-gray-500" />;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'uploading':
        return <Loader2 className="h-4 w-4 animate-spin text-blue-500" />;
      case 'processing':
        return <Loader2 className="h-4 w-4 animate-spin text-orange-500" />;
      case 'complete':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'uploading':
        return 'Uploading...';
      case 'processing':
        return 'Processing...';
      case 'complete':
        return 'Complete';
      case 'error':
        return 'Error';
      default:
        return '';
    }
  };

  const allFilesComplete = files.length > 0 && files.every(file => file.status === 'complete');

  const handleAnalyzeDocuments = () => {
    if (allFilesComplete) {
      router.push(`/dashboard/compliance?framework=${selectedFramework}`);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Upload Documents</h1>
          <p className="text-gray-600 mt-1">
            Upload policy documents to analyze for compliance gaps
          </p>
        </div>

        {/* Framework Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-600" />
              Select Compliance Framework
            </CardTitle>
            <CardDescription>
              Choose the regulatory framework to analyze against
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {frameworks.map((framework) => (
                <label
                  key={framework.value}
                  className={`flex items-center p-4 border rounded-lg cursor-pointer transition-colors ${
                    selectedFramework === framework.value
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="framework"
                    value={framework.value}
                    checked={selectedFramework === framework.value}
                    onChange={(e) => setSelectedFramework(e.target.value)}
                    className="sr-only"
                  />
                  <div className="flex-1">
                    <div className="font-medium text-gray-900">{framework.value}</div>
                    <div className="text-sm text-gray-600">{framework.label.split(' - ')[1]}</div>
                  </div>
                  {selectedFramework === framework.value && (
                    <CheckCircle2 className="h-5 w-5 text-blue-500" />
                  )}
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* File Upload */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-green-600" />
              Upload Documents
            </CardTitle>
            <CardDescription>
              Supported formats: PDF, DOCX, DOC (max 10MB each)
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Drop Zone */}
            <div
              className={`relative border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
                dragActive
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-lg font-medium text-gray-900 mb-2">
                Drop files here or click to browse
              </p>
              <p className="text-gray-600 mb-4">
                Upload your policy documents for compliance analysis
              </p>
              <div className="flex flex-wrap justify-center gap-2 mb-4">
                {SUPPORTED_FORMATS.map((format) => (
                  <Badge key={format} variant="outline" className="text-xs">
                    {format.toUpperCase()}
                  </Badge>
                ))}
              </div>
              <input
                type="file"
                multiple
                accept={SUPPORTED_FORMATS.join(',')}
                onChange={handleFileInput}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <Button variant="outline">
                Select Files
              </Button>
            </div>

            {/* File List */}
            {files.length > 0 && (
              <div className="mt-6 space-y-3">
                <h4 className="font-medium text-gray-900">Uploaded Files</h4>
                {files.map((fileItem) => (
                  <div
                    key={fileItem.id}
                    className="flex items-center gap-4 p-4 border border-gray-200 rounded-lg"
                  >
                    {getFileIcon(fileItem.file.name)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {fileItem.file.name}
                        </p>
                        <div className="flex items-center gap-2">
                          {getStatusIcon(fileItem.status)}
                          <span className="text-sm text-gray-600">
                            {getStatusText(fileItem.status)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-gray-500">
                          {(fileItem.file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                        {(fileItem.status === 'uploading' || fileItem.status === 'processing') && (
                          <div className="flex-1 max-w-xs ml-4">
                            <Progress value={fileItem.progress} className="h-1" />
                          </div>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeFile(fileItem.id)}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Analysis Button */}
            {allFilesComplete && (
              <div className="mt-6 pt-6 border-t border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">Ready for Analysis</p>
                    <p className="text-sm text-gray-600">
                      {files.length} document{files.length !== 1 ? 's' : ''} uploaded successfully
                    </p>
                  </div>
                  <Button onClick={handleAnalyzeDocuments} className="poligap-button-primary">
                    <Shield className="h-4 w-4 mr-2" />
                    Analyze for {selectedFramework} Compliance
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
