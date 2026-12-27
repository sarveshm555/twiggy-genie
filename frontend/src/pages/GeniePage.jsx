import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { API_BASE_URL, api, getStoredToken } from '../lib/api';
import { ExecutionTimeline } from '../components/genie/ExecutionTimeline';
import { DishCard } from '../components/genie/DishCard';
import { OrderPreviewCard } from '../components/genie/OrderPreviewCard';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { formatDietLabel, formatINR, formatRelativeTime } from '../lib/format';

const SUGGESTED_PROMPTS = [
  'Find something spicy under ₹300, arriving within 30 minutes.',
  'Show me Jain-friendly dinner options near me.',
  'Make it two and show me the cart total.',
  'Preview my order so I can confirm it.',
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

export function GeniePage() {
  const { user, isAuthenticated } = useAuth();
  const { cart, setCart, addItem, fetchCart } = useCart();
  const navigate = useNavigate();

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [liveTraces, setLiveTraces] = useState([]);
  const [latestPreview, setLatestPreview] = useState(null);
  const [rightTab, setRightTab] = useState('trace');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [addingDishId, setAddingDishId] = useState(null);
  const [error, setError] = useState('');

  const bottomRef = useRef(null);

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
      const lastPreview = [...(data.conversation.messages || [])]
        .reverse()
        .find((m) => m.previewSnapshot)?.previewSnapshot;
      setLatestPreview(lastPreview || null);
    } catch (err) {
      setError(err.message);
    }
  };

  const startNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setLiveTraces([]);
    setLatestPreview(null);
    setError('');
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
            setLatestPreview(payload.preview);
            setRightTab('cart');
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
            if (payload.previewSnapshot) setLatestPreview(payload.previewSnapshot);
            loadConversations();
            fetchCart();
          }
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to reach Genie.');
      setMessages((prev) =>
        prev.map((m, idx) =>
          idx === tempAssistantIdx
            ? {
                ...m,
                content: m.content || `Unable to complete request: ${err.message}`,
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
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingDishId(null);
    }
  };

  const handlePreviewOrder = async () => {
    setError('');
    try {
      const { data } = await api.post('/orders/preview');
      setLatestPreview(data);
      setRightTab('cart');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleConfirmOrder = async (confirmationId, highValueConfirmed) => {
    setConfirming(true);
    setError('');
    try {
      const { data } = await api.post('/orders', {
        confirmationId,
        highValueConfirmed,
      });
      setLatestPreview(null);
      await fetchCart();
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Order ${data.order.orderNumber} has been placed! Total: ${formatINR(
            data.order.pricing.total
          )}. Status: ${data.order.status}.`,
          toolTraces: [],
          recommendedItems: [],
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirming(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="surface-card p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-spice-50 text-spice-600">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold text-espresso">
            Sign in to chat with Twiggy Genie
          </h1>
          <p className="mt-2 text-sm text-muted">
            Your dietary profile, allergen protections, conversation history, and isolated cart
            require an authenticated session.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/auth" className="btn-primary px-6 py-3">
              Sign in / Create profile
            </Link>
            <Link to="/restaurants" className="btn-secondary px-5 py-3">
              Browse restaurants
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Sidebar: Chat History */}
        <aside className="hidden flex-col rounded-2xl border border-parchment bg-card p-3 shadow-soft lg:col-span-2 lg:flex lg:h-[calc(100vh-110px)]">
          <Button onClick={startNewChat} size="sm" className="w-full justify-center">
            <Plus className="h-4 w-4" />
            New Chat
          </Button>

          <div className="mt-4 flex-1 space-y-1 overflow-y-auto pr-1">
            <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              History
            </p>
            {conversations.length === 0 ? (
              <p className="px-2 pt-2 text-xs text-muted">No conversations yet.</p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => openConversation(conv.id)}
                  className={`group flex cursor-pointer items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition ${
                    activeConvId === conv.id
                      ? 'bg-spice-50 font-semibold text-spice-800'
                      : 'text-walnut hover:bg-cream'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-60" />
                      <span className="truncate">{conv.title}</span>
                    </div>
                    <span className="mt-0.5 block text-[10px] text-muted">
                      {formatRelativeTime(conv.updatedAt)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => deleteConversation(conv.id, e)}
                    className="rounded p-1 text-muted opacity-0 transition hover:text-crimson-600 group-hover:opacity-100"
                    title="Delete chat"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="mt-3 rounded-xl border border-parchment bg-cream/60 p-2.5 text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold text-espresso">
              <ShieldCheck className="h-3.5 w-3.5 text-leaf-600" />
              Active Guardrails
            </div>
            <p className="mt-1 text-muted">
              {formatDietLabel(user?.profile?.diet)} · {user?.profile?.city}
            </p>
            {user?.profile?.allergens?.length > 0 && (
              <p className="mt-0.5 text-crimson-700">
                Blocks: {user.profile.allergens.join(', ')}
              </p>
            )}
          </div>
        </aside>

        {/* Center: Conversational Pane */}
        <section className="flex h-[calc(100vh-110px)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-parchment bg-card shadow-soft lg:col-span-6">
          <div className="flex items-center justify-between border-b border-parchment bg-ivory/70 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-spice-600 text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h1 className="font-display text-base font-bold text-espresso">
                  Twiggy Genie
                </h1>
                <p className="text-[11px] text-muted">
                  Multi-turn AI ordering agent · Real MCP tools
                </p>
              </div>
            </div>
            <Badge tone="safe">
              <ShieldCheck className="h-3 w-3" />
              Budget {formatINR(user?.profile?.defaultBudget || 500)}
            </Badge>
          </div>

          {error && (
            <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl border border-crimson-100 bg-crimson-50 px-3 py-2 text-xs text-crimson-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="min-w-0 break-words">{error}</span>
            </div>
          )}

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-spice-50 text-spice-600">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-display text-2xl font-bold text-espresso">
                  What are you craving today?
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-muted">
                  Ask in natural language. Genie checks live menus, validates your dietary and
                  allergen rules on the backend, and always waits for confirmation before ordering.
                </p>
                <div className="mt-6 grid w-full max-w-xl gap-2 sm:grid-cols-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="rounded-xl border border-parchment bg-ivory px-3.5 py-2.5 text-left text-xs font-medium text-espresso transition hover:border-spice-300 hover:bg-spice-50"
                    >
                      “{prompt}”
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[90%] space-y-3 ${
                      msg.role === 'user'
                        ? 'rounded-2xl rounded-tr-sm bg-spice-600 px-4 py-2.5 text-sm text-white shadow-soft'
                        : 'w-full'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    ) : (
                      <>
                        <div className="rounded-2xl rounded-tl-sm border border-parchment bg-ivory px-4 py-3 text-sm leading-relaxed text-espresso">
                          {msg.content || (
                            <span className="inline-flex items-center gap-2 text-xs text-muted">
                              <span className="h-2 w-2 animate-pulse rounded-full bg-spice-500" />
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

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="border-t border-parchment bg-ivory/60 p-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Ask Genie… e.g. 'Find something spicy under ₹300 in 30 mins'"
                className="input-field max-h-28 resize-none py-2.5"
              />
              <Button type="submit" disabled={!input.trim()} loading={sending} className="shrink-0">
                <Send className="h-4 w-4" />
                Send
              </Button>
            </div>
          </form>
        </section>

        {/* Right Panel: Genie Transparency Engine & Live Cart */}
        <aside className="flex h-[calc(100vh-110px)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-parchment bg-cream/40 p-3 lg:col-span-4">
          <div className="mb-3 flex rounded-xl border border-parchment bg-card p-1">
            <button
              type="button"
              onClick={() => setRightTab('trace')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                rightTab === 'trace'
                  ? 'bg-espresso text-ivory shadow-soft'
                  : 'text-muted hover:text-espresso'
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
                  ? 'bg-spice-600 text-white shadow-soft'
                  : 'text-muted hover:text-espresso'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Cart ({cart.itemCount})
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto pr-1">
            {rightTab === 'trace' ? (
              <ExecutionTimeline traces={liveTraces} />
            ) : (
              <>
                {latestPreview && (
                  <OrderPreviewCard
                    preview={latestPreview}
                    onConfirm={handleConfirmOrder}
                    confirming={confirming}
                    onCancel={() => setLatestPreview(null)}
                  />
                )}

                <div className="rounded-2xl border border-parchment bg-card p-4 shadow-soft">
                  <div className="flex items-center justify-between border-b border-parchment pb-2.5">
                    <h3 className="font-display text-base font-semibold text-espresso">
                      Live Cart
                    </h3>
                    <Link to="/cart" className="text-xs font-semibold text-spice-700 hover:underline">
                      Open full cart
                    </Link>
                  </div>

                  {cart.itemCount === 0 ? (
                    <p className="py-6 text-center text-xs text-muted">
                      Your cart is empty. Ask Genie or add items from a restaurant menu.
                    </p>
                  ) : (
                    <>
                      <p className="mt-2.5 text-xs font-medium text-spice-700">
                        {cart.restaurant?.name}
                      </p>
                      <ul className="mt-2 space-y-2">
                        {cart.items.map((item) => (
                          <li
                            key={item.dishId}
                            className="flex items-center justify-between text-xs text-espresso"
                          >
                            <span className="truncate pr-2">
                              <strong>{item.quantity}×</strong> {item.name}
                            </span>
                            <span className="font-mono shrink-0">{formatINR(item.lineTotal)}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 flex justify-between border-t border-parchment pt-2.5 text-sm font-bold text-espresso">
                        <span>Total</span>
                        <span className="font-mono">{formatINR(cart.pricing?.total)}</span>
                      </div>
                      {!latestPreview && (
                        <Button className="mt-3 w-full" size="sm" onClick={handlePreviewOrder}>
                          Preview Order & Get Confirmation ID
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
