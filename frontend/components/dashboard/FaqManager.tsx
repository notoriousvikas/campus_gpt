'use client';

import React, { useState } from 'react';
import { Plus, Trash2, Edit2, RefreshCw, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { CATEGORY_MAP } from '@/lib/categories';
import { adminApi } from '@/services/api';
import type { CategoryId, FaqItem } from '@/types';

interface FaqManagerProps {
  faqs: FaqItem[];
  onRefresh: () => Promise<void>;
}

export function FaqManager({ faqs, onRefresh }: FaqManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [category, setCategory] = useState<CategoryId>('admission');
  const [indexNow, setIndexNow] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleFaqs = faqs.filter((f) => f.category === 'admission');

  const resetForm = () => {
    setEditingId(null);
    setQuestion('');
    setAnswer('');
    setCategory('admission');
    setIndexNow(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        await adminApi.updateFaq(editingId, { question, answer, category, indexNow });
      } else {
        await adminApi.createFaq({ question, answer, category, indexNow });
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save FAQ.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (faq: FaqItem) => {
    setEditingId(faq.id);
    setQuestion(faq.question);
    setAnswer(faq.answer);
    setCategory(faq.category);
    setIndexNow(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this FAQ from the assistant?')) return;
    await adminApi.deleteFaq(id);
    await onRefresh();
  };

  const handleReindex = async (id: string) => {
    await adminApi.indexFaq(id);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{editingId ? 'Edit FAQ' : 'Add New FAQ'}</CardTitle>
          <CardDescription>
            FAQs are automatically added to the department knowledge base so CampusGPT can answer
            matching student questions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input
              placeholder="Admission question (e.g., What is the late application fee?)"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              required
            />
            <Textarea
              placeholder="Official college answer..."
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              required
              rows={3}
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={indexNow}
                  onChange={(e) => setIndexNow(e.target.checked)}
                  className="rounded border-border"
                />
                Automatically make available in assistant answers
              </label>
              <div className="flex items-center gap-2">
                {editingId && (
                  <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                    Cancel
                  </Button>
                )}
                <Button type="submit" size="sm" disabled={saving}>
                  <Plus className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : editingId ? 'Update FAQ' : 'Add FAQ'}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-3">
        {visibleFaqs.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No admission FAQs added yet.
            </CardContent>
          </Card>
        ) : (
          visibleFaqs.map((faq) => (
            <Card key={faq.id}>
              <CardContent className="flex items-start justify-between gap-4 p-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      {CATEGORY_MAP[faq.category]?.shortName ?? faq.category}
                    </Badge>
                    {faq.isIndexed ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" /> Active
                      </Badge>
                    ) : (
                      <Badge variant="warning">Pending</Badge>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-foreground">{faq.question}</h4>
                  <p className="text-xs leading-relaxed text-muted-foreground">{faq.answer}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleReindex(faq.id)}
                    title="Activate in assistant"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => startEdit(faq)}
                    title="Edit FAQ"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(faq.id)}
                    className="hover:text-destructive"
                    title="Delete FAQ"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
