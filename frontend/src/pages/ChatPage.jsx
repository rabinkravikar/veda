import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { MessageCircle, Send, ShieldCheck } from 'lucide-react';
import { chatService } from '../services/chatService.js';
import { connectSacredSocket, disconnectSacredSocket } from '../services/socket.js';

export default function ChatPage() {
  const { id } = useParams();
  const { user } = useSelector((state) => state.auth);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notificationWarning, setNotificationWarning] = useState('');
  const endRef = useRef(null);
  const currentUserId = useMemo(() => String(user?._id || user?.id || ''), [user]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    chatService.getMessages(id)
      .then((res) => {
        if (!active) return;
        setConversation(res.data?.conversation || null);
        setMessages(res.data?.messages || []);
      })
      .catch((err) => active && setError(err.message || 'Unable to load this conversation.'))
      .finally(() => active && setLoading(false));

    const token = localStorage.getItem('vd_access_token');
    const socket = connectSacredSocket(token);
    const onMessage = (message) => {
      if (!active || !message?.id) return;
      setMessages((existing) => existing.some((item) => item.id === message.id) ? existing : [...existing, message]);
    };
    const onConnect = () => {
      socket.emit('conversation:join', id, (result) => {
        if (active && result && !result.ok) setError(result.error || 'Conversation access denied.');
      });
    };
    socket.on('conversation:message', onMessage);
    socket.on('connect', onConnect);
    if (socket.connected) onConnect();

    return () => {
      active = false;
      socket.off('conversation:message', onMessage);
      socket.off('connect', onConnect);
      disconnectSacredSocket();
    };
  }, [id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const submit = async (event) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    setError('');
    setNotificationWarning('');
    try {
      const res = await chatService.sendMessage(id, content);
      const message = res.data;
      setMessages((existing) => existing.some((item) => item.id === message.id) ? existing : [...existing, message]);
      setDraft('');
      if (['failed', 'partial'].includes(res.meta?.recipientNotificationStatus)) {
        setNotificationWarning(res.message || 'Message sent, but the recipient notification could not be saved.');
      }
    } catch (err) {
      setError(err.message || 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="sacred-manuscript-card mx-auto flex min-h-[70vh] max-w-4xl flex-col rounded-2xl p-5 sm:p-7">
      <header className="flex items-start gap-3 border-b border-gold-500/30 pb-4">
        <span className="rounded-xl bg-maroon-800 p-2 text-gold-300"><MessageCircle className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <h1 className="font-sacred text-2xl font-bold text-maroon-900">Service conversation</h1>
          <p className="mt-1 truncate text-xs text-earth-600">
            {conversation?.kind === 'booking' ? 'Verified booking' : conversation?.kind === 'consultation' ? 'Consultation' : 'Authorized conversation'}
            {conversation?.relatedBooking ? ` · ${conversation.relatedBooking}` : ''}
            {conversation?.relatedConsultation ? ` · ${conversation.relatedConsultation}` : ''}
          </p>
        </div>
        <span className="hidden items-center gap-1 rounded-full bg-emerald-800/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 sm:inline-flex"><ShieldCheck className="h-3.5 w-3.5" /> Private</span>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto py-5" aria-live="polite">
        {loading && <p className="py-8 text-center text-sm text-earth-600">Loading messages…</p>}
        {!loading && !error && messages.length === 0 && <p className="py-10 text-center text-sm text-earth-600">No messages yet. Start with a respectful greeting.</p>}
        {messages.map((message) => {
          const mine = String(message.senderId) === currentUserId;
          return (
            <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <article className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm shadow-sm ${mine ? 'bg-maroon-800 text-ivory-50' : 'border border-gold-500/30 bg-ivory-50 text-earth-900'}`}>
                <p className={`mb-1 text-[11px] font-semibold ${mine ? 'text-gold-300' : 'text-maroon-800'}`}>{mine ? 'You' : (message.senderName || 'Participant')}</p>
                <p className="whitespace-pre-wrap break-words">{message.content}</p>
                <time className={`mt-2 block text-right text-[10px] ${mine ? 'text-ivory-200/80' : 'text-earth-500'}`}>
                  {message.sentAt ? new Date(message.sentAt).toLocaleString() : ''}
                </time>
              </article>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {error && <p role="alert" className="mb-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notificationWarning && <p role="status" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{notificationWarning}</p>}
      <form onSubmit={submit} className="border-t border-gold-500/30 pt-4">
        <label htmlFor="chat-message" className="mb-1 block text-xs font-semibold text-earth-700">Text message</label>
        <div className="flex items-end gap-2">
          <textarea
            id="chat-message"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={5000}
            rows={2}
            placeholder="Write a message…"
            className="min-h-12 flex-1 resize-y rounded-xl border border-gold-500/40 bg-white px-3 py-2 text-sm text-earth-900 outline-none focus:border-maroon-700 focus:ring-2 focus:ring-maroon-700/15"
            disabled={loading || sending || Boolean(error && !conversation)}
          />
          <button type="submit" disabled={!draft.trim() || sending || loading} className="inline-flex h-11 items-center gap-2 rounded-xl bg-maroon-800 px-4 text-sm font-semibold text-ivory-50 hover:bg-maroon-900 disabled:cursor-not-allowed disabled:opacity-50">
            <Send className="h-4 w-4" /> <span className="hidden sm:inline">{sending ? 'Sending…' : 'Send'}</span>
          </button>
        </div>
        <p className="mt-2 text-[11px] text-earth-500">Text only. File sharing is disabled until private encrypted document handling, case-level access, payment verification, and retention/backup controls are ready. Voice/video calls are not configured.</p>
      </form>
    </section>
  );
}
