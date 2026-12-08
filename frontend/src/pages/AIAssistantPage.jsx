import React, { useState } from 'react';
import { Sparkles, Send, BookOpen } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { aiService } from '../services/aiService.js';
import { useTranslation } from '../i18n/index.js';

const SUGGESTED_QUESTIONS = [
  'How do I practice Nishkama Karma Yoga in daily modern work without stress?',
  'What is the proper Vidhi and meaning of chanting the Savitri Gayatri Mantra?',
  'Why is Ekadashi observed twice a month according to Vedic Panchanga?',
  'What is the true relationship between Shiva and Shakti in Agama Shastra?',
];

export default function AIAssistantPage() {
  const { language } = useTranslation();
  const [question, setQuestion] = useState('');
  const [sessionId, setSessionId] = useState(undefined);
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'ॐ नमो नारायणाय । Namaste! I am Veda Mitra, your spiritual study companion grounded in Shruti, Upanishads, Srimad Bhagavad Gita, Puja Paddhati, and Jyotisha. Ask your spiritual inquiry in English, नेपाली, हिन्दी, or संस्कृतम्.',
      citations: [
        {
          source: 'Rigveda 1.89.1',
          reference: 'Shanti Sukta',
          sanskritSnippet: 'आ नो भद्राः क्रतवो यन्तु विश्वतः ॥',
        },
      ],
    },
  ]);

  const askQuestion = async (textToAsk) => {
    const clean = textToAsk.trim();
    if (!clean || loading) return;

    setMessages((prev) => [...prev, { role: 'user', content: clean }]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await aiService.ask({
        question: clean,
        language,
        sessionId,
      });
      setSessionId(res.data.sessionId);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data.answer,
          citations: res.data.citations,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err.message || 'Unable to process spiritual inquiry right now.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Shastric Knowledge Synthesis"
        title="Veda Mitra — AI Spiritual Assistant"
        subtitle="Ask questions about Vedic philosophy, Sanskrit mantras, Ekadashi tithis, Yoga, or Puja vidhi with canonical citations."
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => askQuestion(q)}
            className="rounded-full border border-gold-500/40 bg-ivory-100 px-3.5 py-1.5 text-left text-xs text-maroon-900 hover:bg-gold-200/50 cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="sacred-manuscript-card sacred-double-border flex flex-col rounded-3xl p-6 sm:p-8">
        <div className="max-h-[480px] space-y-5 overflow-y-auto pr-2">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-3xl rounded-2xl p-5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-maroon-800 text-ivory-50'
                    : 'border border-gold-500/35 bg-ivory-50 text-earth-900'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-saffron-600">
                    <Sparkles className="h-3.5 w-3.5" /> Veda Mitra
                  </div>
                )}
                <p className="whitespace-pre-line">{msg.content}</p>

                {msg.citations?.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-gold-500/25 pt-3">
                    {msg.citations.map((cit, cIdx) => (
                      <div key={cIdx} className="rounded-xl bg-ivory-200/60 p-3 text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-maroon-900">
                          <BookOpen className="h-3.5 w-3.5 text-saffron-600" />
                          {cit.source} — {cit.reference}
                        </div>
                        {cit.sanskritSnippet && (
                          <p lang="sa" className="mt-1 font-devanagari text-sm text-maroon-800">
                            {cit.sanskritSnippet}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <p className="text-xs italic text-earth-600">
              Contemplating scriptural references...
            </p>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(question);
          }}
          className="mt-6 flex gap-3 border-t border-gold-500/30 pt-4"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask Veda Mitra about Gita, Upanishads, Mantras, Puja Vidhi, or Panchanga..."
            className="flex-1 rounded-xl border border-gold-500/40 bg-ivory-50 px-4 py-3 text-sm text-earth-900 focus:border-maroon-800 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-maroon-800 px-5 py-3 text-sm font-semibold text-ivory-50 hover:bg-saffron-600 cursor-pointer"
          >
            <Send className="h-4 w-4" /> Ask
          </button>
        </form>
      </div>
    </div>
  );
}
