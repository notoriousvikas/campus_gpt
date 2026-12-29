'use client';

import React, { useState } from 'react';
import {
  Upload,
  Trash2,
  RefreshCw,
  Eye,
  FileText,
  Loader2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/dialog';
import { CATEGORY_MAP } from '@/lib/categories';
import { formatBytes } from '@/lib/utils';
import { adminApi } from '@/services/api';
import type { CategoryId, DocumentItem } from '@/types';

interface DocumentManagerProps {
  documents: DocumentItem[];
  onRefresh: () => Promise<void>;
}

export function DocumentManager({ documents, onRefresh }: DocumentManagerProps) {
  const [file, setFile] = useState<File | null>(null);
  const [docName, setDocName] = useState('');
  const [category] = useState<CategoryId>('admission');
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    document: DocumentItem & { extractedText: string };
    chunks: Array<{ chunkIndex: number; pageNumber: number | null; text: string }>;
  } | null>(null);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setMessage({ type: 'err', text: 'Please select a PDF, DOCX, TXT, or MD file.' });
      return;
    }

    setUploading(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', category);
      if (docName.trim()) formData.append('name', docName.trim());

      await adminApi.uploadDocument(formData);
      setMessage({
        type: 'ok',
        text: `"${file.name}" has been added and made searchable for students.`,
      });
      setFile(null);
      setDocName('');
      await onRefresh();
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Upload failed.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handlePreview = async (id: string) => {
    setBusyId(id);
    try {
      const details = await adminApi.getDocumentDetails(id);
      setPreviewDoc(details);
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to load document preview.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleReindex = async (id: string) => {
    setBusyId(id);
    setMessage(null);
    try {
      await adminApi.reindexDocument(id);
      setMessage({ type: 'ok', text: 'Document refreshed successfully.' });
      await onRefresh();
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Refresh failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (doc: DocumentItem) => {
    if (!window.confirm(`Delete "${doc.name}" and all ${doc.chunkCount} indexed sections?`)) return;
    setBusyId(doc.id);
    setMessage(null);
    try {
      await adminApi.deleteDocument(doc.id);
      setMessage({ type: 'ok', text: `Deleted "${doc.name}" from the knowledge base.` });
      await onRefresh();
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Delete failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const visibleDocs = documents.filter((d) => d.category === 'admission');

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-primary" />
            Upload &amp; Index College Document
          </CardTitle>
          <CardDescription>
            Upload PDF, Word (.docx), or text files. Uploaded documents are automatically processed
            so CampusGPT can answer student questions using them.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Input
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="md:col-span-2 cursor-pointer"
            />
            <Input
              placeholder="Document title (optional)"
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
            />

            <div className="flex items-center justify-between gap-3 md:col-span-3">
              {message ? (
                <div
                  className={`flex items-center gap-2 text-xs ${
                    message.type === 'ok'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-destructive'
                  }`}
                >
                  {message.type === 'ok' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{message.text}</span>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Max file size: 15 MB • Organized strictly by department.
                </span>
              )}
              <Button type="submit" disabled={uploading || !file}>
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Upload Document
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Documents Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Admission Documents ({visibleDocs.length})</CardTitle>
            <CardDescription>
              Deleting a document removes all of its searchable sections.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {visibleDocs.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No documents found yet. Upload a document above to add information to CampusGPT.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs text-muted-foreground">
                  <tr>
                    <th className="py-2.5 pr-3 font-medium">Document</th>
                    <th className="py-2.5 pr-3 font-medium">Category</th>
                    <th className="py-2.5 pr-3 font-medium">Status</th>
                    <th className="py-2.5 pr-3 font-medium">Sections</th>
                    <th className="py-2.5 pr-3 font-medium">Size</th>
                    <th className="py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleDocs.map((doc) => {
                    const isBusy = busyId === doc.id;
                    return (
                      <tr key={doc.id} className="hover:bg-muted/40">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-primary" />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">{doc.name}</p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {doc.originalFilename}
                                {doc.pageCount ? ` • ${doc.pageCount}p` : ''}
                                {doc.isDemoData ? ' • Demo' : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <Badge variant="outline">
                            {CATEGORY_MAP[doc.category]?.shortName ?? doc.category}
                          </Badge>
                        </td>
                        <td className="py-3 pr-3">
                          <Badge
                            variant={
                              doc.status === 'indexed'
                                ? 'success'
                                : doc.status === 'failed'
                                ? 'destructive'
                                : 'warning'
                            }
                          >
                            {doc.status}
                          </Badge>
                        </td>
                        <td className="py-3 pr-3 text-xs font-medium">{doc.chunkCount}</td>
                        <td className="py-3 pr-3 text-xs text-muted-foreground">
                          {formatBytes(doc.sizeBytes)}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handlePreview(doc.id)}
                              disabled={isBusy}
                              title="Preview document content"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleReindex(doc.id)}
                              disabled={isBusy}
                              title="Refresh document"
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`}
                              />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(doc)}
                              disabled={isBusy}
                              className="hover:text-destructive"
                              title="Delete document"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.document.name ?? 'Document Preview'}
        description={`${previewDoc?.document.chunkCount ?? 0} searchable sections`}
        className="max-w-2xl"
      >
        {previewDoc && (
          <div className="space-y-4">
            <div>
              <h4 className="mb-1.5 text-xs font-semibold uppercase text-muted-foreground">
                Document Text Preview
              </h4>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed">
                {previewDoc.document.extractedText}
              </pre>
            </div>
            <div>
              <h4 className="mb-1.5 text-xs font-semibold uppercase text-muted-foreground">
                Searchable Sections ({previewDoc.chunks.length})
              </h4>
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {previewDoc.chunks.map((chunk) => (
                  <div
                    key={chunk.chunkIndex}
                    className="rounded-lg border border-border bg-card p-2.5 text-xs"
                  >
                    <div className="mb-1 flex items-center gap-2 text-[10px] font-medium text-muted-foreground">
                      <span>Section #{chunk.chunkIndex + 1}</span>
                      {chunk.pageNumber && <span>• Page {chunk.pageNumber}</span>}
                    </div>
                    <p className="line-clamp-4 leading-relaxed text-foreground/90">{chunk.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
