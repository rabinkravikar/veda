import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/api.js';

export default function AdminAIInterpretationPanel() {
  const [status, setStatus] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    apiClient.get('/admin/ai-interpretation/status')
      .then((response) => { if (active) setStatus(response.data || null); })
      .catch(() => { if (active) setLoadError('Configuration status could not be checked. Generation remains disabled.'); });
    return () => { active = false; };
  }, []);

  const configured = status?.providerConfigured === true && status?.providerAuthorized === true;
  const generationEnabled = configured && status?.generationEnabled === true;

  return (
    <section className="sacred-manuscript-card space-y-3 rounded-2xl border border-amber-400/60 p-6" aria-labelledby="admin-ai-interpretation-title">
      <div>
        <h2 id="admin-ai-interpretation-title" className="font-sacred text-2xl font-bold text-maroon-900">Master Admin · Internal Jyotisha Interpretation</h2>
        <p className="mt-1 text-sm text-earth-700">This boundary is restricted to Master Admin internal drafts. It is not available to ordinary users or practitioners and cannot write to reports, public APIs, or published content.</p>
      </div>
      {loadError ? (
        <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{loadError}</p>
      ) : !status ? (
        <p role="status" className="rounded-xl border border-gold-500/30 bg-ivory-50 p-3 text-sm text-earth-700">Checking provider configuration…</p>
      ) : (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm leading-relaxed text-amber-950">
          <p><strong>Provider status:</strong> {configured ? 'configured and authorized' : 'not configured or authorized'}</p>
          <p><strong>Generation:</strong> {generationEnabled ? 'enabled for internal drafts only' : 'disabled'}</p>
          <p className="mt-1">No external AI request is made. Future activation requires an explicitly authorized provider and verified calculation data; AI-generated text must remain inside Master Admin internal drafts.</p>
        </div>
      )}
    </section>
  );
}
