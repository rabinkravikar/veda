import React, { useState } from 'react';
import { apiClient } from '../../services/api.js';

const MAX_FILE_BYTES = 25 * 1024 * 1024;

export default function LocalMediaUpload({ recordType, recordId, field, label, accept, onUploaded, disabled = false }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setError('');
    setNotice('');
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError('Choose a file no larger than 25 MB.');
      return;
    }
    if (!recordId) {
      setError('Save the record as a draft first, then upload its media.');
      return;
    }
    const body = new FormData();
    body.append('file', file, file.name);
    body.append('field', field);
    setUploading(true);
    try {
      const response = await apiClient.post(
        `/admin/assets/${encodeURIComponent(recordType)}/${encodeURIComponent(recordId)}`,
        body,
        { timeout: 120000 }
      );
      const url = response?.data?.url;
      if (!url) throw new Error('The server did not return a local media reference.');
      onUploaded(url);
      setNotice('Upload complete. Save the draft to attach the reference; it stays unreadable until attached.');
    } catch (requestError) {
      setError(requestError.message || 'The media upload failed. Check its file type and try again.');
    } finally {
      setUploading(false);
    }
  };

  return <div className="rounded-lg border border-gold-500/30 bg-ivory-50 p-3">
    <label className="block text-xs font-semibold text-earth-800">{label}
      <input type="file" accept={accept} disabled={disabled || uploading || !recordId} onChange={upload} className="mt-2 block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-maroon-800 file:px-3 file:py-2 file:font-semibold file:text-white disabled:opacity-50" />
    </label>
    <p className="mt-1 text-[11px] leading-relaxed text-earth-600">Private local storage · one file up to 25 MB. {recordId ? 'Only this record’s saved reference can be served.' : 'Save a draft before uploading.'}</p>
    {uploading && <p role="status" className="mt-2 text-xs text-earth-700">Uploading locally…</p>}
    {notice && <p role="status" className="mt-2 text-xs text-emerald-800">{notice}</p>}
    {error && <p role="alert" className="mt-2 text-xs text-red-800">{error}</p>}
  </div>;
}
