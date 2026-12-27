import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { Conversation } from '../models/Conversation.js';
import { runGenieAgentTurn } from '../agent/genieAgent.js';
import { AppError } from '../utils/errors.js';

const router = Router();
router.use(requireAuth);

const ChatRequestSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().min(1).max(2000),
});

router.get('/conversations', async (req, res, next) => {
  try {
    const convs = await Conversation.find({ userId: req.user!._id })
      .sort({ updatedAt: -1 })
      .limit(30)
      .select('title updatedAt createdAt');
    res.json({
      conversations: convs.map((c) => ({
        id: String(c._id),
        title: c.title,
        updatedAt: c.updatedAt,
        createdAt: c.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/conversations/:id', async (req, res, next) => {
  try {
    const conv = await Conversation.findOne({
      _id: req.params.id,
      userId: req.user!._id,
    });
    if (!conv) {
      throw new AppError(404, 'NOT_FOUND', 'Conversation not found.');
    }
    res.json({
      conversation: {
        id: String(conv._id),
        title: conv.title,
        messages: conv.messages,
        updatedAt: conv.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/conversations/:id', async (req, res, next) => {
  try {
    const deleted = await Conversation.findOneAndDelete({
      _id: req.params.id,
      userId: req.user!._id,
    });
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Conversation not found.');
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/**
 * SSE Streaming endpoint for the Twiggy Genie conversational workspace.
 * Streams: conversation, tool_start, tool_end, tool_error, recommendations, cart_update, preview_ready, token, done.
 */
router.post('/chat', async (req, res, next) => {
  try {
    const body = ChatRequestSchema.parse(req.body);

    let conv = body.conversationId
      ? await Conversation.findOne({ _id: body.conversationId, userId: req.user!._id })
      : null;

    if (!conv) {
      conv = await Conversation.create({
        userId: req.user!._id,
        title: body.message.slice(0, 64),
        messages: [],
      });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const emit = (event: string, data: unknown) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      }
    };

    const heartbeat = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 12000);

    try {
      emit('conversation', { conversationId: String(conv._id) });

      const historySnapshot = [...conv.messages];
      const result = await runGenieAgentTurn({
        user: req.user!,
        history: historySnapshot,
        userMessage: body.message,
        emit,
      });

      conv.messages.push(
        {
          role: 'user',
          content: body.message,
          toolTraces: [],
          recommendedItems: [],
          createdAt: new Date(),
        },
        {
          role: 'assistant',
          content: result.content,
          toolTraces: result.toolTraces,
          recommendedItems: result.recommendedItems,
          previewSnapshot: result.previewSnapshot,
          createdAt: new Date(),
        }
      );
      await conv.save();

      emit('done', {
        conversationId: String(conv._id),
        content: result.content,
        toolTraces: result.toolTraces,
        recommendedItems: result.recommendedItems,
        previewSnapshot: result.previewSnapshot,
        latencyMs: result.latencyMs,
        toolCallsCount: result.toolCallsCount,
      });
      res.end();
    } finally {
      clearInterval(heartbeat);
    }
  } catch (err) {
    if (res.headersSent) {
      const msg = err instanceof Error ? err.message : 'Streaming error';
      res.write(`event: error\ndata: ${JSON.stringify({ message: msg })}\n\n`);
      res.end();
      return;
    }
    next(err);
  }
});

export default router;
