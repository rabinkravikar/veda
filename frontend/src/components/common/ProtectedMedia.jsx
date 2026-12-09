import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/api.js';
import { isLocalProtectedMediaPath, protectedMediaApiPath } from '../../utils/protectedMedia.js';

export default function ProtectedMedia({ src, as = 'img', children, loadingLabel = 'Loading protected media…', unavailableLabel = 'Protected media unavailable.', ...props }) {
  const local = isLocalProtectedMediaPath(src);
  const [blobUrl, setBlobUrl] = useState('');
  const [loadStatus, setLoadStatus] = useState('idle');

  useEffect(() => {
    if (!local) {
      setBlobUrl('');
      setLoadStatus('idle');
      return undefined;
    }
    const controller = new AbortController();
    let active = true;
    let objectUrl = '';
    setBlobUrl('');
    setLoadStatus('loading');
    const apiPath = protectedMediaApiPath(src);
    apiClient.get(apiPath, { responseType: 'blob', timeout: 30000, signal: controller.signal })
      .then((blob) => {
        if (!active || !(blob instanceof Blob)) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
        setLoadStatus('ready');
      })
      .catch(() => { if (active) { setBlobUrl(''); setLoadStatus('error'); } });
    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [local, src]);

  if (!src) return null;
  const resolved = local ? blobUrl : src;
  if (local && !resolved) {
    if (as === 'a') return <span role="status" className={props.className}>{loadStatus === 'error' ? unavailableLabel : loadingLabel}</span>;
    return null;
  }
  const sourceProp = as === 'a' ? 'href' : 'src';
  return React.createElement(as, { ...props, [sourceProp]: resolved }, children);
}
