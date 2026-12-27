import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Send,
  Sparkles,
  Plus,
  ShoppingBag,
  Trash2,
  MessageSquare,
  Activity,
  ShieldCheck,
  AlertCircle,
  History,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { API_BASE_URL, api, getStoredToken } from '../lib/api';
import { AppShell } from '../components/layout/AppShell';
import { CartPanel } from '../components/layout/CartPanel';
import { ExecutionTimeline } from '../components/genie/ExecutionTimeline';
import { DishCard } from '../components/genie/DishCard';
import { GenieOrb } from '../components/genie/GenieOrb';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { formatDietLabel, formatINR, formatRelativeTime } from '../lib/format';

const DEMO_SUGGESTED_PROMPTS = [
  'Find me spicy vegetarian food under ₹300 in Bengaluru.',
  'Show me Jain-friendly restaurants.',
  'Find peanut-free vegetarian dishes.',
  'Recommend dinner for two under ₹500.',
  'Show me highly rated restaurants near Bengaluru.',
];

function formatGenieError(rawMessage) {
  const raw = String(rawMessage || 'Genie encountered an error.');
  if (/429|RESOURCE_EXHAUSTED|rate[- ]limit|quota/i.test(raw)) {
    const retryMatch = raw.match(/retry in\s+(\d+)/i);
    const waitText = retryMatch ? `~${retryMatch[1]}s` : 'a minute';
    return `Gemini Free Tier rate limit reached (15 requests/min). Please wait ${waitText} and try again, or browse restaurants directly.`;
  }
  if (/503|UNAVAILABLE|high demand/i.test(raw)) {
    return 'Gemini is temporarily experiencing high demand. Please retry in a few seconds.';
  }
  if (/404|NOT_FOUND/i.test(raw)) {
    return 'The configured Gemini model is unavailable. Check GEMINI_MODEL on the backend.';
  }
  return raw.length > 220 ? `${raw.slice(0, 220)}…` : raw;
}

/**
 * Cleanly renders inline bold (**text**) and italic (*text*) without raw Markdown noise.
 */
function RichMessageText({ text }) {
  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-white/95">
      {lines.map((line, li) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={li} className="h-1" />;
        const segments = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
        return (
          <p key={li} className={trimmed.startsWith('* ') || trimmed.startsWith('- ') ? 'pl-2' : ''}>
            {segments.map((seg, si) => {
              if (seg.startsWith('**') && seg.endsWith('**')) {
                return (
                  <strong key={si} className="font-semibold text-amber-400">
                    {seg.slice(2, -2)}
                  </strong>
                );
              }
              if (seg.startsWith('*') && seg.endsWith('*') && seg.length > 2) {
                return (
                  <em key={si} className="italic text-white/85">
                    {seg.slice(1, -1)}
                  </em>
                );
              }
              return <span key={si}>{seg}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export function GeniePage() {
  const { user, isAuthenticated, isDemoMode, startDemo } = useAuth();
  const { cart, setCart, addItem, fetchCart } = useCart();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const composerRef = useRef(null);
  const [startingDemo, setStartingDemo] = useState(false);

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [liveTraces, setLiveTraces] = useState([]);
  const [rightTab, setRightTab] = useState('trace');
  const [showHistory, setShowHistory] = useState(false);
  const [input, setInput] = useState(() => searchParams.get('prompt') || '');
  const [sending, setSending] = useState(false);
  const [addingDishId, setAddingDishId] = useState(null);
  const [error, setError] = useState('');

  const bottomRef = useRef(null);

  useEffect(() => {
    if (searchParams.get('prompt')) {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const loadConversations = async () => {
    if (!isAuthenticated) return;
    try {
      const { data } = await api.get('/genie/conversations');
      setConversations(data.conversations || []);
    } catch {
      // ignore initial failure
    }
  };

  useEffect(() => {
    loadConversations();
  }, [isAuthenticated]);

  const openConversation = async (id) => {
    try {
      setError('');
      const { data } = await api.get(`/genie/conversations/${id}`);
      setActiveConvId(id);
      setMessages(data.conversation.messages || []);
      const lastAssistantWithTraces = [...(data.conversation.messages || [])]
        .reverse()
        .find((m) => m.role === 'assistant' && m.toolTraces?.length > 0);
      setLiveTraces(lastAssistantWithTraces?.toolTraces || []);
      setShowHistory(false);
    } catch (err) {
      setError(err.message);
    }
  };

  const startNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setLiveTraces([]);
    setError('');
    setShowHistory(false);
  };

  const deleteConversation = async (id, e) => {
    e.stopPropagation();
    try {
      await api.delete(`/genie/conversations/${id}`);
      if (activeConvId === id) startNewChat();
      loadConversations();
    } catch (err) {
      setError(err.message);
    }
  };

  const sendMessage = async (textOverride) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;
    if (!isAuthenticated) {
      navigate('/auth');
      return;
    }

    setError('');
    setInput('');
    setSending(true);
    setRightTab('trace');

    const userMsg = {
      role: 'user',
      content,
      toolTraces: [],
      recommendedItems: [],
      createdAt: new Date().toISOString(),
    };
    const tempAssistantIdx = messages.length + 1;
    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        role: 'assistant',
        content: '',
        toolTraces: [],
        recommendedItems: [],
        streaming: true,
        createdAt: new Date().toISOString(),
      },
    ]);
    setLiveTraces([]);

    try {
      const token = getStoredToken();
      const response = await fetch(`${API_BASE_URL}/genie/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          conversationId: activeConvId || undefined,
          message: content,
        }),
      });

      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload?.error?.message || `Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';

        for (const frame of frames) {
          const eventLine = frame.split('\n').find((l) => l.startsWith('event:'));
          const dataLine = frame.split('\n').find((l) => l.startsWith('data:'));
          if (!dataLine) continue;

          const eventName = eventLine ? eventLine.slice(6).trim() : 'message';
          const payload = JSON.parse(dataLine.slice(5).trim());

          if (eventName === 'conversation') {
            setActiveConvId(payload.conversationId);
          } else if (eventName === 'tool_start') {
            setLiveTraces((prev) => [...prev, payload]);
          } else if (eventName === 'tool_end' || eventName === 'tool_error') {
            setLiveTraces((prev) =>
              prev.map((t) => (t.id === payload.id ? { ...t, ...payload } : t))
            );
          } else if (eventName === 'token') {
            setMessages((prev) =>
              prev.map((m, idx) =>
                idx === tempAssistantIdx
                  ? { ...m, content: (m.content || '') + payload.text }
                  : m
              )
            );
          } else if (eventName === 'recommendations') {
            setMessages((prev) =>
              prev.map((m, idx) =>
                idx === tempAssistantIdx
                  ? { ...m, recommendedItems: payload.items || [] }
                  : m
              )
            );
          } else if (eventName === 'cart_update' && payload.cart) {
            setCart(payload.cart);
          } else if (eventName === 'preview_ready' && payload.preview) {
            setRightTab('cart');
            pushToast({
              title: 'Order preview ready',
              description: `Confirmation ID: ${payload.preview.confirmationId.slice(0, 12)}…`,
              tone: 'info',
            });
          } else if (eventName === 'error') {
            const friendly = formatGenieError(payload.message);
            setError(friendly);
            setMessages((prev) =>
              prev.map((m, idx) =>
                idx === tempAssistantIdx
                  ? { ...m, content: m.content || friendly, streaming: false }
                  : m
              )
            );
          } else if (eventName === 'done') {
            setMessages((prev) =>
              prev.map((m, idx) =>
                idx === tempAssistantIdx
                  ? {
                      ...m,
                      content: payload.content || m.content,
                      toolTraces: payload.toolTraces || [],
                      recommendedItems: payload.recommendedItems || m.recommendedItems,
                      previewSnapshot: payload.previewSnapshot || null,
                      streaming: false,
                    }
                  : m
              )
            );
            if (payload.toolTraces?.length) setLiveTraces(payload.toolTraces);
            loadConversations();
            fetchCart();
          }
        }
      }
    } catch (err) {
      const friendly = formatGenieError(err.message);
      setError(friendly);
      setMessages((prev) =>
        prev.map((m, idx) =>
          idx === tempAssistantIdx
            ? {
                ...m,
                content: m.content || friendly,
                streaming: false,
              }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  };

  const handleQuickAdd = async (dish) => {
    setAddingDishId(dish.externalId || dish.id);
    setError('');
    try {
      await addItem({ dishId: dish.externalId || dish.id, quantity: 1 });
      setRightTab('cart');
      pushToast({
        title: `Added ${dish.name}`,
        description: `${formatINR(dish.price)} · Cart updated`,
        tone: 'success',
      });
    } catch (err) {
      setError(err.message);
      pushToast({ title: 'Safety block', description: err.message, tone: 'error' });
    } finally {
      setAddingDishId(null);
    }
  };

  const rightPanelContent = (
    <div className="space-y-3.5">
      <div className="flex rounded-xl border border-white/10 bg-canvas p-1">
        <button
          type="button"
          onClick={() => setRightTab('trace')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            rightTab === 'trace'
              ? 'bg-gradient-to-r from-flame-500 to-amber-500 text-white shadow-glow'
              : 'text-muted hover:text-white'
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          Trace ({liveTraces.length})
        </button>
        <button
          type="button"
          onClick={() => setRightTab('cart')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            rightTab === 'cart'
              ? 'bg-gradient-to-r from-flame-500 to-amber-500 text-white shadow-glow'
              : 'text-muted hover:text-white'
          }`}
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          Cart ({cart.itemCount})
        </button>
      </div>

      {rightTab === 'trace' ? (
        <ExecutionTimeline traces={liveTraces} />
      ) : (
        <CartPanel compact />
      )}
    </div>
  );

  const populatePrompt = (prompt) => {
    setInput(prompt);
    requestAnimationFrame(() => composerRef.current?.focus());
  };

  const handleTryDemoFromGenie = async () => {
    setStartingDemo(true);
    try {
      await startDemo();
      pushToast({
        title: 'DEMO MODE active',
        description:
          'Welcome to Twiggy Genie Demo! Explore AI-powered food ordering without creating an account.',
        tone: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Could not launch demo', description: err.message, tone: 'error' });
    } finally {
      setStartingDemo(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <AppShell>
        <div className="mx-auto max-w-2xl py-16 text-center">
          <div className="glass-elevated p-10">
            <div className="mx-auto flex justify-center">
              <GenieOrb size="lg" active />
            </div>
            <h1 className="mt-5 font-display text-3xl font-bold text-white">
              Try Twiggy Genie or sign in to order
            </h1>
            <p className="mt-2.5 text-sm text-muted">
              Launch an isolated Live Demo immediately with no registration required, or sign in to
              save your personal dietary profile.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button
                type="button"
                onClick={handleTryDemoFromGenie}
                loading={startingDemo}
                className="px-6 py-3"
              >
                <Sparkles className="h-4 w-4" />
                Try Live Demo
              </Button>
              <Link to="/auth" className="btn-secondary px-5 py-3">
                Sign in / Create profile
              </Link>
              <Link to="/restaurants" className="btn-secondary px-5 py-3">
                Browse restaurants
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell rightOverride={rightPanelContent}>
      <div className="flex h-[calc(100vh-88px)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-surface/85 shadow-elevated backdrop-blur-xl">
        {/* Genie Chat Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-canvas/50 px-4 py-3">
          <div className="flex items-center gap-3">
            <GenieOrb size="sm" active={sending} />
            <div>
              <h1 className="font-display text-base font-bold text-white">
                Twiggy Genie AI
              </h1>
              <p className="text-[11px] text-muted">
                {sending ? 'Calling MCP tools & checking safety…' : 'Multi-turn ordering agent · Exact 8 MCP tools'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isDemoMode && <Badge tone="flame">DEMO MODE</Badge>}
            <Badge tone="safe">
              <ShieldCheck className="h-3 w-3" />
              {formatDietLabel(user?.profile?.diet)} · {formatINR(user?.profile?.defaultBudget || 500)}
            </Badge>
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-elevated px-2.5 py-1.5 text-xs font-medium text-white transition hover:border-white/25"
            >
              <History className="h-3.5 w-3.5 text-amber-400" />
              History ({conversations.length})
            </button>
            <Button size="sm" variant="secondary" onClick={startNewChat}>
              <Plus className="h-3.5 w-3.5" />
              New
            </Button>
          </div>
        </div>

        {/* Collapsible Chat History Drawer */}
        {showHistory && (
          <div className="max-h-52 overflow-y-auto border-b border-white/10 bg-canvas/85 p-3">
            <div className="grid gap-1.5 sm:grid-cols-2">
              {conversations.length === 0 ? (
                <p className="text-xs text-muted">No prior conversations.</p>
              ) : (
                conversations.map((conv) => (
                  <div
                    key={conv.id}
                    onClick={() => openConversation(conv.id)}
                    className={`group flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                      activeConvId === conv.id
                        ? 'border-flame-500/40 bg-flame-500/15 text-white'
                        : 'border-white/[0.06] bg-surface text-muted hover:text-white'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <MessageSquare className="h-3 w-3 shrink-0 text-flame-400" />
                        <span className="truncate font-medium">{conv.title}</span>
                      </div>
                      <span className="text-[10px] text-subtle">
                        {formatRelativeTime(conv.updatedAt)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => deleteConversation(conv.id, e)}
                      className="rounded p-1 text-subtle hover:text-danger-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {error && (
          <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl border border-danger-500/35 bg-danger-500/15 px-3 py-2 text-xs text-danger-400">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{error}</span>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <GenieOrb size="lg" />
              <h2 className="mt-5 font-display text-2xl font-bold text-white">
                What are you craving today?
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-muted">
                Speak naturally. Click any example prompt below to populate the composer, then
                press Send to run live MCP tools &amp; safety checks.
              </p>
              <div className="mt-6 grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
                {DEMO_SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => populatePrompt(prompt)}
                    className="rounded-xl border border-white/10 bg-elevated/70 px-3.5 py-2.5 text-left text-xs font-medium text-white/90 transition hover:border-flame-500/45 hover:bg-flame-500/10"
                  >
                    “{prompt}”
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[92%] space-y-3 ${
                    msg.role === 'user'
                      ? 'rounded-2xl rounded-tr-sm bg-gradient-to-r from-flame-500 to-amber-500 px-4 py-2.5 text-sm font-medium text-white shadow-glow'
                      : 'w-full'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  ) : (
                    <>
                      <div className="rounded-2xl rounded-tl-sm border border-white/10 bg-elevated/75 px-4 py-3">
                        {msg.content ? (
                          <RichMessageText text={msg.content} />
                        ) : (
                          <span className="inline-flex items-center gap-2 text-xs text-muted">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-flame-500" />
                            Running safety checks and MCP tools…
                          </span>
                        )}
                      </div>

                      {msg.recommendedItems?.length > 0 && (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {msg.recommendedItems.slice(0, 4).map((dish) => (
                            <DishCard
                              key={dish.externalId || dish.id}
                              dish={dish}
                              compact
                              onAdd={handleQuickAdd}
                              adding={addingDishId === (dish.externalId || dish.id)}
                            />
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Inline Mobile Trace Banner when liveTraces exist */}
        {liveTraces.length > 0 && (
          <div className="border-t border-white/10 bg-canvas/60 px-4 py-2 xl:hidden">
            <ExecutionTimeline traces={liveTraces} compact />
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="border-t border-white/10 bg-canvas/60 p-3"
        >
          <div className="flex items-end gap-2">
            <textarea
              ref={composerRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Ask Genie anything…"
              className="input-dark min-h-[44px] max-h-28 resize-none py-2.5 leading-snug placeholder:truncate"
            />
            <Button type="submit" disabled={!input.trim()} loading={sending} className="shrink-0">
              <Send className="h-4 w-4" />
              Send
            </Button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
