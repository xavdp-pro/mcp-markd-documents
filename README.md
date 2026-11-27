# MCP MarkD Documents

🚀 **MCP Server for MarkD Documentation** - Enables AI agents (Cursor, Windsurf, Claude Desktop) to read and write documentation in real-time with collaborative editing support.

## Features

- 📝 **Read & Write Documents** - Full CRUD operations on MarkD documents
- ⚡ **Real-time Streaming** - Content appears character by character as the AI writes
- 👥 **Collaborative Presence** - See who's editing alongside you (humans and AI)
- 🎯 **Cursor Tracking** - Visual cursors show where each user/agent is editing
- 🔐 **Secure Access** - Token-based authentication with workspace permissions

## Installation

### For Cursor

1. Open Cursor Settings (⌘+,)
2. Go to "MCP Servers"
3. Add a new server:

```json
{
  "mcpServers": {
    "markd-documents": {
      "command": "npx",
      "args": ["-y", "@markd/mcp-documents"],
      "env": {
        "MARKD_API_URL": "https://your-markd-instance.com",
        "MARKD_MCP_TOKEN": "your-mcp-token-here",
        "MARKD_AGENT_NAME": "Cursor"
      }
    }
  }
}
```

### For Windsurf

Add to your Windsurf MCP configuration:

```json
{
  "mcpServers": {
    "markd-documents": {
      "command": "npx",
      "args": ["-y", "@markd/mcp-documents"],
      "env": {
        "MARKD_API_URL": "https://your-markd-instance.com",
        "MARKD_MCP_TOKEN": "your-mcp-token-here",
        "MARKD_AGENT_NAME": "Windsurf"
      }
    }
  }
}
```

### For Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "markd-documents": {
      "command": "npx",
      "args": ["-y", "@markd/mcp-documents"],
      "env": {
        "MARKD_API_URL": "https://your-markd-instance.com",
        "MARKD_MCP_TOKEN": "your-mcp-token-here",
        "MARKD_AGENT_NAME": "Claude"
      }
    }
  }
}
```

## Getting Your MCP Token

1. Open MarkD in your browser
2. Go to the Documents section
3. Right-click on a folder you want the AI to access
4. Select "MCP Configuration" (or "Créer un MCP")
5. Copy the generated token

The token grants access to:
- The specific folder and all its subfolders
- Read and write permissions
- Real-time collaboration features

## Available Tools

### `list_documents`
List all documents and folders in the workspace.

### `read_document`
Read the content of a document.

### `create_document`
Create a new document or folder.

### `update_document`
Update document content.

### `delete_document`
Delete a document or folder.

### `stream_write`
Write content with real-time streaming (users see text appear live).

### `get_presence`
See who's currently viewing/editing a document.

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `MARKD_API_URL` | Yes | `http://localhost:8000` | MarkD API URL |
| `MARKD_MCP_TOKEN` | Yes | - | Your MCP authentication token |
| `MARKD_AGENT_NAME` | No | `AI Agent` | Name shown in presence bar |

## Real-time Collaboration

When you use `stream_write`, users viewing the document in MarkD will see:

1. **Your cursor** - A colored cursor with your agent name
2. **Live typing** - Text appearing character by character
3. **Presence indicator** - Your name in the presence bar

This creates a collaborative experience where humans can watch the AI write documentation in real-time, just like pair programming.

## License

MIT

---

## Support

If you find this project useful and would like to support its development, you can buy me a coffee:

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-support-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/xavdp)
