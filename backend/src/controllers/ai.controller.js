import { isMongoConnected } from '../config/db.js';
import { AIInteraction } from '../models/index.js';
import { generateSpiritualResponse } from '../services/ai.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

export const askSpiritualAssistant = asyncHandler(async (req, res) => {
  const { question, language, sessionId, topicCategory } = req.body;
  const activeSessionId = sessionId || `vd_ai_${Date.now()}`;

  const aiResult = await generateSpiritualResponse({ question, language });

  const userMsg = { role: 'user', content: question, createdAt: new Date().toISOString() };
  const assistantMsg = {
    role: 'assistant',
    content: aiResult.answer,
    citations: aiResult.citations,
    createdAt: new Date().toISOString(),
  };

  if (isMongoConnected() && req.user?.id?.match?.(/^[0-9a-fA-F]{24}$/)) {
    await AIInteraction.findOneAndUpdate(
      { sessionId: activeSessionId },
      {
        $setOnInsert: {
          user: req.user.id,
          language,
          topicCategory,
          modelUsed: aiResult.modelUsed,
        },
        $push: { messages: { $each: [userMsg, assistantMsg] } },
      },
      { upsert: true, new: true }
    );
  } else {
    let existing = memoryStore.aiInteractions.find((s) => s.sessionId === activeSessionId);
    if (!existing) {
      existing = {
        _id: `ai_${Date.now()}`,
        user: req.user?.id || null,
        sessionId: activeSessionId,
        language,
        topicCategory,
        modelUsed: aiResult.modelUsed,
        messages: [],
        createdAt: new Date().toISOString(),
      };
      memoryStore.aiInteractions.unshift(existing);
    }
    existing.messages.push(userMsg, assistantMsg);
  }

  return res.json(
    new ApiResponse(200, {
      sessionId: activeSessionId,
      answer: aiResult.answer,
      citations: aiResult.citations,
      modelUsed: aiResult.modelUsed,
    })
  );
});

export const getAIHistory = asyncHandler(async (req, res) => {
  if (isMongoConnected() && req.user.id.match(/^[0-9a-fA-F]{24}$/)) {
    const sessions = await AIInteraction.find({ user: req.user.id })
      .sort({ updatedAt: -1 })
      .limit(20);
    return res.json(new ApiResponse(200, sessions));
  }
  const sessions = memoryStore.aiInteractions.filter(
    (s) => String(s.user) === String(req.user.id)
  );
  return res.json(new ApiResponse(200, sessions));
});
