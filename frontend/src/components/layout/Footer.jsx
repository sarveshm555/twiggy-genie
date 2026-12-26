import { Link } from 'react-router-dom';
import { Sparkles, ShieldCheck, Cpu } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-parchment bg-cream/60">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-spice-600 text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="font-display text-lg font-bold text-espresso">
                Twiggy Genie
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
              AI-powered food commerce built for India AI Open 2026 Round 2. Every dietary rule,
              allergen check, price calculation, and order confirmation is enforced deterministically
              on the backend and exposed over Streamable HTTP MCP.
            </p>
            <div className="mt-4 flex flex-wrap gap-3 text-xs text-walnut">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-parchment bg-card px-3 py-1">
                <ShieldCheck className="h-3.5 w-3.5 text-leaf-600" />
                Fail-closed allergen engine
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-parchment bg-card px-3 py-1">
                <Cpu className="h-3.5 w-3.5 text-spice-600" />
                Remote MCP (/mcp)
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Explore
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-walnut">
              <li><Link to="/genie" className="hover:text-spice-700">Genie Workspace</Link></li>
              <li><Link to="/restaurants" className="hover:text-spice-700">Restaurants</Link></li>
              <li><Link to="/cart" className="hover:text-spice-700">Cart & Checkout</Link></li>
              <li><Link to="/orders" className="hover:text-spice-700">Order Tracking</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Developer
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-walnut">
              <li><Link to="/profile" className="hover:text-spice-700">MCP Connect Snippet</Link></li>
              <li><span className="font-mono text-xs text-muted">POST /api/eval/token</span></li>
              <li><span className="font-mono text-xs text-muted">POST /mcp</span></li>
              <li><span className="font-mono text-xs text-muted">GET /api/health</span></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-parchment pt-6 text-xs text-muted sm:flex-row sm:items-center">
          <span>Twiggy Genie · India AI Open 2026 Round 2 Submission</span>
          <span>Powered by Express, MongoDB Atlas, Gemini Tool Calling & Official MCP SDK</span>
        </div>
      </div>
    </footer>
  );
}
