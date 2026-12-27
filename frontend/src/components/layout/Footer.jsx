import { Link } from 'react-router-dom';
import { ShieldCheck, Cpu } from 'lucide-react';
import { GenieOrb } from '../genie/GenieOrb';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-white/[0.08] bg-surface/60">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              <GenieOrb size="sm" />
              <span className="font-display text-lg font-bold text-white">
                Twiggy Genie
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
              AI-powered food commerce engineered for India AI Open 2026. Every dietary rule,
              allergen verification, price calculation, and order confirmation runs deterministically
              on the backend and over Streamable HTTP MCP.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5 text-xs text-ink/80">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-500/25 bg-mint-500/10 px-3 py-1 text-mint-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                Fail-closed safety engine
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-flame-500/25 bg-flame-500/10 px-3 py-1 text-flame-400">
                <Cpu className="h-3.5 w-3.5" />
                Remote MCP (/mcp)
              </span>
            </div>
          </div>

          <div>
            <h4 className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Experience
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li><Link to="/dashboard" className="hover:text-flame-400">Commerce Dashboard</Link></li>
              <li><Link to="/genie" className="hover:text-flame-400">Genie AI Workspace</Link></li>
              <li><Link to="/restaurants" className="hover:text-flame-400">Restaurants</Link></li>
              <li><Link to="/orders" className="hover:text-flame-400">Order Tracking</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Protocol
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li><Link to="/profile" className="hover:text-flame-400">MCP Connect Snippet</Link></li>
              <li><span className="font-mono text-xs">POST /api/eval/token</span></li>
              <li><span className="font-mono text-xs">POST /mcp</span></li>
              <li><span className="font-mono text-xs">GET /api/health</span></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-white/[0.08] pt-6 text-xs text-subtle sm:flex-row sm:items-center">
          <span>Twiggy Genie · India AI Open 2026 Round 2</span>
          <span>Express · MongoDB Atlas · Gemini Tool Calling · Official MCP SDK</span>
        </div>
      </div>
    </footer>
  );
}
