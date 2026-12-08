import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { clearToast } from '../../features/ui/uiSlice.js';

export default function ToastRegion() {
  const dispatch = useDispatch();
  const { toast } = useSelector((state) => state.ui);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => dispatch(clearToast()), 4500);
    return () => clearTimeout(timer);
  }, [toast, dispatch]);

  if (!toast) return null;
  const isError = toast.type === 'error';

  return (
    <div
      className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border px-5 py-3.5 text-sm shadow-xl ${isError ? 'border-red-300 bg-red-900 text-white' : 'border-gold-500/50 bg-maroon-900 text-ivory-50'}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      data-testid="global-toast"
    >
      {toast.message}
    </div>
  );
}
