import React, { useEffect, useState } from 'react';
import { X, UserPlus, Trash2, Shield, Pencil, Eye } from 'lucide-react';
import { api } from '../api';
import { Avatar } from './Avatar';
import { RoleBadge } from './RoleBadge';
import { Dropdown } from './Dropdown';

const ROLE_OPTIONS = [
  {
    value: 'editor',
    label: 'Editor',
    description: 'Can edit & attach files',
    icon: Pencil,
  },
  {
    value: 'viewer',
    label: 'Viewer',
    description: 'Read-only access',
    icon: Eye,
  },
];

export function ShareModal({ isOpen, onClose, document: doc, onDocumentUpdated, onNotify }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('editor');
  const [teammates, setTeammates] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setEmail('');
    api
      .listUsers()
      .then((res) => setTeammates(res.users || []))
      .catch(() => setTeammates([]));
  }, [isOpen]);

  if (!isOpen || !doc) return null;

  const isOwner = doc.isOwner;
  const collaboratorIds = new Set(doc.collaborators.map((c) => c.user.id));
  const suggestions = teammates.filter((u) => !collaboratorIds.has(u.id));

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setError('');
    setSubmitting(true);
    try {
      const { document: updated } = await api.shareDocument(doc.id, email.trim(), role);
      onDocumentUpdated(updated);
      setEmail('');
      onNotify?.({ type: 'success', message: `Shared document with ${email.trim()}.` });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    setError('');
    try {
      const { document: updated } = await api.updateCollaboratorRole(doc.id, userId, nextRole);
      onDocumentUpdated(updated);
      onNotify?.({ type: 'success', message: 'Collaborator permission updated.' });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRevoke = async (userId, name) => {
    setError('');
    try {
      const { document: updated } = await api.revokeCollaborator(doc.id, userId);
      onDocumentUpdated(updated);
      onNotify?.({ type: 'success', message: `Removed ${name}'s access.` });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Share document</h2>
            <p className="mt-0.5 truncate text-xs text-slate-500">{doc.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close share dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {isOwner ? (
            <form onSubmit={handleInvite} className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter teammate email (e.g. rohan@syncdraft.dev)"
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                />
                <Dropdown
                  value={role}
                  options={ROLE_OPTIONS}
                  onChange={setRole}
                  size="lg"
                  align="right"
                  menuWidth="w-48"
                  ariaLabel="Collaborator role"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100 disabled:opacity-60"
                >
                  <UserPlus className="h-4 w-4" />
                  Share
                </button>
              </div>

              {suggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-400">Quick select:</span>
                  {suggestions.slice(0, 4).map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => setEmail(person.email)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      {person.name} ({person.email})
                    </button>
                  ))}
                </div>
              )}

              {error && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </p>
              )}
            </form>
          ) : (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              <Shield className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Only the document owner (<strong>{doc.owner.name}</strong>) can invite new
                collaborators or change permissions.
              </p>
            </div>
          )}

          <div>
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
              People with access
            </h3>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
              <li className="flex items-center justify-between px-3.5 py-2.5">
                <div className="flex items-center gap-3">
                  <Avatar name={doc.owner.name} color={doc.owner.avatarColor} size="sm" />
                  <div>
                    <p className="text-sm font-medium text-slate-900">{doc.owner.name}</p>
                    <p className="text-xs text-slate-500">{doc.owner.email}</p>
                  </div>
                </div>
                <RoleBadge role="owner" />
              </li>

              {doc.collaborators.map(({ user: collab, role: collabRole }) => (
                <li
                  key={collab.id}
                  className="flex items-center justify-between px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={collab.name} color={collab.avatarColor} size="sm" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">{collab.name}</p>
                      <p className="text-xs text-slate-500">{collab.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isOwner ? (
                      <>
                        <Dropdown
                          value={collabRole}
                          options={ROLE_OPTIONS}
                          onChange={(nextRole) => handleRoleChange(collab.id, nextRole)}
                          size="sm"
                          align="right"
                          menuWidth="w-48"
                          ariaLabel={`Change role for ${collab.name}`}
                        />
                        <button
                          type="button"
                          onClick={() => handleRevoke(collab.id, collab.name)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title={`Revoke ${collab.name}'s access`}
                          aria-label={`Revoke ${collab.name}'s access`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <RoleBadge role={collabRole} />
                    )}
                  </div>
                </li>
              ))}

              {doc.collaborators.length === 0 && (
                <li className="px-3.5 py-4 text-center text-xs text-slate-400">
                  Not shared with anyone yet.
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
