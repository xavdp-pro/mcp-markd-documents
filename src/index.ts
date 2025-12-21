#!/usr/bin/env node
/**
 * MCP Server for MarkD Documentation
 * 
 * This server enables AI agents (Cursor, Windsurf, Claude Desktop) to:
 * - List and read documents from MarkD
 * - Create and update documents with streaming support
 * - Participate in real-time collaborative editing
 * 
 * The agent appears as a user in the document, with a visible cursor
 * and real-time streaming of content as it writes.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

// Configuration from environment
const API_URL = process.env.MARKD_API_URL || 'http://localhost:8000';
const MCP_TOKEN = process.env.MARKD_MCP_TOKEN || '';
const AGENT_NAME = process.env.MARKD_AGENT_NAME || 'AI Agent';

// HTTP client helper
async function apiRequest(
  endpoint: string,
  method: string = 'GET',
  body?: any,
  token?: string
): Promise<any> {
  const url = `${API_URL}${endpoint}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const options: RequestInit = {
    method,
    headers,
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`API Error: ${response.status} - ${error}`);
  }

  return response.json();
}

// MCP API helpers
async function mcpRequest(endpoint: string, method: string = 'GET', body?: any): Promise<any> {
  const fullBody = body ? { ...body, mcp_token: MCP_TOKEN } : undefined;
  
  if (method === 'GET' && MCP_TOKEN) {
    const separator = endpoint.includes('?') ? '&' : '?';
    endpoint = `${endpoint}${separator}mcp_token=${encodeURIComponent(MCP_TOKEN)}`;
  }
  
  return apiRequest(endpoint, method, fullBody);
}

// Create MCP Server
const server = new Server(
  {
    name: 'mcp-markd-documents',
    version: '1.0.0',
  },
  {
    capabilities: {
      resources: {},
      tools: {},
    },
  }
);

// ===== Resources =====

server.setRequestHandler(ListResourcesRequestSchema, async () => {
  try {
    const result = await mcpRequest('/api/mcp/tree');
    
    const resources: any[] = [];
    
    function addResources(items: any[], path: string = '') {
      for (const item of items) {
        const itemPath = path ? `${path}/${item.name}` : item.name;
        
        resources.push({
          uri: `markd://document/${item.id}`,
          name: item.name,
          description: item.type === 'folder' 
            ? `Folder: ${itemPath}` 
            : `Document: ${itemPath}`,
          mimeType: item.type === 'file' ? 'text/markdown' : undefined,
        });
        
        if (item.children) {
          addResources(item.children, itemPath);
        }
      }
    }
    
    addResources(result.tree || []);
    
    return { resources };
  } catch (error) {
    console.error('Error listing resources:', error);
    return { resources: [] };
  }
});

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const uri = request.params.uri;
  
  // Parse URI: markd://document/{id}
  const match = uri.match(/^markd:\/\/document\/(.+)$/);
  if (!match) {
    throw new Error(`Invalid resource URI: ${uri}`);
  }
  
  const documentId = match[1];
  
  try {
    const result = await mcpRequest(`/api/mcp/document/${documentId}`);
    
    return {
      contents: [
        {
          uri,
          mimeType: 'text/markdown',
          text: result.document?.content || '',
        },
      ],
    };
  } catch (error) {
    throw new Error(`Failed to read document: ${error}`);
  }
});

// ===== Tools =====

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'list_documents',
        description: 'List all documents and folders in the MarkD workspace. Returns a tree structure with document IDs, names, and types.',
        inputSchema: {
          type: 'object',
          properties: {
            folder_id: {
              type: 'string',
              description: 'Optional folder ID to list contents of. If not provided, lists from root.',
            },
          },
        },
      },
      {
        name: 'read_document',
        description: 'Read the content of a document by its ID or path.',
        inputSchema: {
          type: 'object',
          properties: {
            document_id: {
              type: 'string',
              description: 'The document ID to read',
            },
          },
          required: ['document_id'],
        },
      },
      {
        name: 'create_document',
        description: 'Create a new document or folder in MarkD.',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: 'Name of the document or folder',
            },
            type: {
              type: 'string',
              enum: ['file', 'folder'],
              description: 'Type of item to create',
              default: 'file',
            },
            parent_id: {
              type: 'string',
              description: 'Parent folder ID. If not provided, creates in root.',
            },
            content: {
              type: 'string',
              description: 'Initial content for the document (only for files)',
            },
          },
          required: ['name'],
        },
      },
      {
        name: 'update_document',
        description: 'Update the content of an existing document. The content will be streamed to all users viewing the document in real-time.',
        inputSchema: {
          type: 'object',
          properties: {
            document_id: {
              type: 'string',
              description: 'The document ID to update',
            },
            content: {
              type: 'string',
              description: 'New content for the document',
            },
            replace_all: {
              type: 'boolean',
              description: 'If true, replace entire content. If false, append to existing content.',
              default: true,
            },
          },
          required: ['document_id', 'content'],
        },
      },
      {
        name: 'delete_document',
        description: 'Delete a document or folder.',
        inputSchema: {
          type: 'object',
          properties: {
            document_id: {
              type: 'string',
              description: 'The document ID to delete',
            },
          },
          required: ['document_id'],
        },
      },
      {
        name: 'stream_write',
        description: 'Write content to a document with real-time streaming. Users viewing the document will see the text appear character by character, like watching someone type. Use this for creating documentation in a collaborative, visible way.',
        inputSchema: {
          type: 'object',
          properties: {
            document_id: {
              type: 'string',
              description: 'The document ID to write to',
            },
            content: {
              type: 'string',
              description: 'Content to stream-write to the document',
            },
            position: {
              type: 'number',
              description: 'Position to start writing at. If not provided, appends to end.',
            },
            chunk_size: {
              type: 'number',
              description: 'Number of characters per chunk (default: 10)',
              default: 10,
            },
            delay_ms: {
              type: 'number',
              description: 'Delay between chunks in milliseconds (default: 50)',
              default: 50,
            },
          },
          required: ['document_id', 'content'],
        },
      },
      {
        name: 'get_presence',
        description: 'Get the list of users currently viewing or editing a document.',
        inputSchema: {
          type: 'object',
          properties: {
            document_id: {
              type: 'string',
              description: 'The document ID to check presence for',
            },
          },
          required: ['document_id'],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'list_documents': {
        const result = await mcpRequest('/api/mcp/tree');
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result.tree || [], null, 2),
            },
          ],
        };
      }

      case 'read_document': {
        const { document_id } = args as { document_id: string };
        const result = await mcpRequest(`/api/mcp/document/${document_id}`);
        return {
          content: [
            {
              type: 'text',
              text: result.document?.content || '',
            },
          ],
        };
      }

      case 'create_document': {
        const { name: docName, type = 'file', parent_id, content } = args as {
          name: string;
          type?: string;
          parent_id?: string;
          content?: string;
        };
        
        const result = await mcpRequest('/api/mcp/document', 'POST', {
          name: docName,
          type,
          parent_id: parent_id || 'root',
          content: content || '',
        });
        
        return {
          content: [
            {
              type: 'text',
              text: `Document created: ${result.document?.id}\nName: ${result.document?.name}`,
            },
          ],
        };
      }

      case 'update_document': {
        const { document_id, content, replace_all = true } = args as {
          document_id: string;
          content: string;
          replace_all?: boolean;
        };
        
        const result = await mcpRequest('/api/mcp/write', 'POST', {
          document_id,
          content,
          replace_all,
        });
        
        return {
          content: [
            {
              type: 'text',
              text: `Document updated. Content length: ${result.content_length}`,
            },
          ],
        };
      }

      case 'delete_document': {
        const { document_id } = args as { document_id: string };
        await mcpRequest(`/api/mcp/document/${document_id}`, 'DELETE');
        
        return {
          content: [
            {
              type: 'text',
              text: `Document deleted: ${document_id}`,
            },
          ],
        };
      }

      case 'stream_write': {
        const { 
          document_id, 
          content, 
          position,
          chunk_size = 10,
          delay_ms = 50 
        } = args as {
          document_id: string;
          content: string;
          position?: number;
          chunk_size?: number;
          delay_ms?: number;
        };
        
        // Start streaming session
        const startResult = await mcpRequest('/api/mcp/stream/start', 'POST', {
          document_id,
          position: position || 0,
          agent_name: AGENT_NAME,
        });
        
        const sessionId = startResult.session_id;
        
        // Stream content in chunks
        let currentPos = position || 0;
        for (let i = 0; i < content.length; i += chunk_size) {
          const chunk = content.slice(i, i + chunk_size);
          
          await mcpRequest('/api/mcp/stream/chunk', 'POST', {
            session_id: sessionId,
            text: chunk,
            position: currentPos,
          });
          
          currentPos += chunk.length;
          
          // Small delay between chunks for visual effect
          if (delay_ms > 0 && i + chunk_size < content.length) {
            await new Promise(resolve => setTimeout(resolve, delay_ms));
          }
        }
        
        // End streaming session
        await mcpRequest('/api/mcp/stream/end', 'POST', {
          session_id: sessionId,
        });
        
        // Also save the content to the document
        await mcpRequest('/api/mcp/write', 'POST', {
          document_id,
          content,
          position,
          replace_all: position === undefined,
        });
        
        return {
          content: [
            {
              type: 'text',
              text: `Streamed ${content.length} characters to document ${document_id}`,
            },
          ],
        };
      }

      case 'get_presence': {
        const { document_id } = args as { document_id: string };
        const result = await mcpRequest(`/api/mcp/presence/${document_id}`);
        
        const users = result.users || [];
        const userList = users.map((u: any) => 
          `- ${u.username}${u.is_agent ? ` (${u.agent_name || 'AI'})` : ''}`
        ).join('\n');
        
        return {
          content: [
            {
              type: 'text',
              text: users.length > 0 
                ? `Users in document:\n${userList}`
                : 'No users currently viewing this document',
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Error: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  if (!MCP_TOKEN) {
    console.error('Error: MARKD_MCP_TOKEN environment variable is required');
    console.error('Get your token from MarkD > Documents > Right-click folder > MCP Configuration');
    process.exit(1);
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  
  console.error(`MCP MarkD Documents server running`);
  console.error(`API URL: ${API_URL}`);
  console.error(`Agent Name: ${AGENT_NAME}`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
