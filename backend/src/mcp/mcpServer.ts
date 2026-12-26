import { Router } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { requireAuth } from '../middleware/auth.js';
import type { IUser } from '../models/User.js';
import { MCP_TOOLS, executeMcpTool } from './toolRegistry.js';

/**
 * Builds a scoped MCP server instance bound strictly to one authenticated user.
 * Exposes the EXACT 8 required tool names with Zod input schemas and
 * structured JSON outputs compatible with MCP Inspector, Claude Desktop, and Cursor.
 */
export function createScopedMcpServer(user: IUser): McpServer {
  const server = new McpServer({
    name: 'twiggy-genie',
    version: '1.0.0',
  });

  for (const tool of MCP_TOOLS) {
    server.tool(
      tool.name,
      tool.description,
      tool.inputShape,
      async (args: Record<string, unknown>) => {
        const outcome = await executeMcpTool(tool.name, args, user);
        if (!outcome.ok) {
          const payload = { ok: false, error: outcome.error };
          return {
            isError: true,
            content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
          };
        }

        const payload = { ok: true, summary: outcome.resultSummary, data: outcome.data };
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
        };
      }
    );
  }

  return server;
}

const mcpRouter = Router();

/**
 * Stateless Streamable HTTP MCP endpoint at /mcp.
 * Authenticates Bearer JWT on every request, creating a fresh scoped McpServer
 * + transport to eliminate cross-user state leakage and Render memory drift.
 */
mcpRouter.post('/', requireAuth, async (req, res) => {
  const server = createScopedMcpServer(req.user!);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  res.on('close', () => {
    void transport.close();
    void server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('[MCP Transport Error]', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal MCP server error.' },
        id: null,
      });
    }
  }
});

mcpRouter.get('/', (_req, res) => {
  res.status(405).json({
    jsonrpc: '2.0',
    error: { code: -32000, message: 'Method not allowed in stateless Streamable HTTP mode. Use POST /mcp.' },
    id: null,
  });
});

mcpRouter.delete('/', (_req, res) => {
  res.status(405).json({
    jsonrpc: '2.0',
    error: { code: -32000, message: 'Method not allowed in stateless Streamable HTTP mode.' },
    id: null,
  });
});

export default mcpRouter;
