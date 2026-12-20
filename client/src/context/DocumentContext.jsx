import React, { createContext, useCallback, useContext, useState } from 'react';
import { api } from '../api';

const DocumentContext = createContext(null);

export function DocumentProvider({ children }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const fetchDocuments = useCallback(async (overrideFilter, overrideSearch) => {
    const activeFilter = overrideFilter ?? filter;
    const activeSearch = overrideSearch ?? search;
    setLoading(true);
    setError('');
    try {
      const res = await api.listDocuments(activeFilter, activeSearch.trim());
      setDocuments(res.documents || []);
      return res.documents || [];
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  const upsertDocument = useCallback((updatedDoc) => {
    if (!updatedDoc?.id) return;
    setDocuments((prev) => {
      const exists = prev.some((d) => d.id === updatedDoc.id);
      if (exists) {
        return prev
          .map((d) => (d.id === updatedDoc.id ? updatedDoc : d))
          .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      }
      return [updatedDoc, ...prev];
    });
  }, []);

  const removeDocument = useCallback((docId) => {
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
  }, []);

  const resetDocuments = useCallback(() => {
    setDocuments([]);
    setFilter('all');
    setSearch('');
    setError('');
  }, []);

  return (
    <DocumentContext.Provider
      value={{
        documents,
        loading,
        error,
        filter,
        setFilter,
        search,
        setSearch,
        fetchDocuments,
        upsertDocument,
        removeDocument,
        resetDocuments,
      }}
    >
      {children}
    </DocumentContext.Provider>
  );
}

export function useDocuments() {
  const ctx = useContext(DocumentContext);
  if (!ctx) throw new Error('useDocuments must be used within DocumentProvider');
  return ctx;
}
