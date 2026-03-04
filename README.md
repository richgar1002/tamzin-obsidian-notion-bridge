# Notion Bridge Plugin for Obsidian

A powerful plugin that bridges Notion and Obsidian with advanced memory management, AI integration, and local LLM support.

## Features

### 🔁 **Bi-directional Sync**
- Sync between Notion databases and Obsidian vaults
- Choose sync direction: both ways, Notion → Obsidian, or Obsidian → Notion
- Automatic scheduling with customizable intervals
- Conflict resolution and merge capabilities

### 🧠 **AI Memory Management**
- Vector-based memory system using ChromaDB
- Semantic search with similarity scoring
- Automatic interaction capture
- Context generation for AI conversations
- Optimized for local LLM processing

### 🤖 **Local LLM Integration**
- Support for Ollama, LM Studio, KoboldCpp, and LocalAI
- Offline processing with privacy-first approach
- Context optimization for limited token windows
- Automatic prompt compression and optimization

### 🔍 **Cross-Tool Search**
- Search across Notion, Obsidian, and memories simultaneously
- Advanced filtering by subject, time range, and tags
- Smart ranking by relevance and recency
- Preview and quick actions

### 🛡️ **Privacy & Security**
- Optional privacy mode (data stays local)
- Configurable data retention policies
- Anonymous usage analytics
- Export/import capabilities

## Installation

### From Obsidian Community Plugin
1. Open Obsidian Settings
2. Go to Community Plugins
3. Browse and search for "Notion Bridge"
4. Install and enable the plugin

### Manual Installation
1. Download the plugin files
2. Place them in your Obsidian vault's `.obsidian/plugins/` folder
3. Rename the folder to `obsidian-notion-bridge`
4. Enable the plugin in Obsidian Settings

## Setup

### Notion Integration
1. Create a Notion integration at [notion.so/integrations](https://notion.so/integrations)
2. Copy the integration token
3. Create a Notion database for syncing
4. Note the database ID (found in the URL)
5. Configure the plugin with your token and database ID

### Local LLM Setup
Choose your preferred local LLM provider:

#### Ollama
```bash
# Install Ollama
curl -fsSL https://ollama.com/install.sh | sh

# Start Ollama service
ollama serve

# Download a model (e.g., Llama 2)
ollama pull llama2
```

#### LM Studio
1. Download and install LM Studio
2. Download a model (e.g., Mistral 7B)
3. Start the local server on port 1234

#### KoboldCpp
1. Download KoboldCpp
2. Load a model
3. Start the server

#### LocalAI
1. Install LocalAI
2. Configure models
3. Start the service

## Usage

### Quick Actions
- **Search Modal**: Click the ribbon icon or use `Ctrl+Shift+S`
- **Sync**: Use the sync command or enable auto-sync
- **Capture**: Capture interactions for memory management
- **Generate Context**: Generate context for AI conversations

### Search Modal
- Search across all sources (Notion, Obsidian, memories)
- Filter by subject, time range, and tags
- Preview results and take quick actions
- Copy content or add to context

### Memory Management
- Automatic capture of interactions
- Manual capture of specific content
- Semantic search with similarity scoring
- Context generation for AI conversations

### Local LLM Integration
- Generate responses with memory context
- Optimize prompts for local LLM constraints
- Offline processing with privacy
- Multiple provider support

## Configuration

### Settings Overview
- **Notion Integration**: Token and database configuration
- **Sync Settings**: Interval and direction preferences
- **Memory Settings**: Limits and thresholds
- **Local LLM Settings**: Provider and model configuration
- **Privacy Settings**: Data retention and analytics
- **Advanced Settings**: Debug logging and export/import

### Memory Management
- `maxMemories`: Maximum number of memories to store
- `similarityThreshold`: Minimum similarity for search results
- `defaultContextLimit`: Default context size for AI

### Local LLM Configuration
- `enabled`: Toggle local LLM integration
- `provider`: Choose your LLM provider
- `host`: Host address for LLM server
- `port`: Port for LLM server
- `model`: Model name
- `contextWindow`: Maximum context window size
- `offlineMode`: Enable offline processing

## Advanced Features

### Context Optimization
The plugin automatically optimizes context for local LLMs:
- Token counting and compression
- Smart truncation at sentence boundaries
- Priority-based content selection
- Memory relevance scoring

### Privacy Mode
When enabled, all data stays local:
- No cloud dependencies
- No external API calls
- Complete user control over data
- Optional local-only processing

### Data Export/Import
- Export all data for backup
- Import from previous backups
- Migrate between devices
- Restore from disaster scenarios

## Troubleshooting

### Common Issues

#### Sync Not Working
1. Check Notion token and database ID
2. Verify internet connection
3. Ensure Notion database has proper permissions
4. Check plugin debug logs

#### Local LLM Not Connecting
1. Verify LLM service is running
2. Check host and port settings
3. Confirm model is loaded
4. Test connection with LLM provider's tools

#### Memory Issues
1. Check ChromaDB service is running
2. Verify disk space availability
3. Clear memory cache if needed
4. Check memory limits in settings

### Debug Mode
Enable debug logging in settings for troubleshooting:
1. Go to plugin settings
2. Enable debug mode
3. Check console for detailed logs
4. Share logs when reporting issues

## Contributing

We welcome contributions! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support:
- Check the [documentation](https://github.com/yourusername/obsidian-notion-bridge/wiki)
- Open an issue on [GitHub](https://github.com/yourusername/obsidian-notion-bridge/issues)
- Join our [Discord community](https://discord.gg/notion-bridge)

## Roadmap

### Version 1.1
- [ ] Advanced conflict resolution
- [ ] Real-time sync capabilities
- [ ] Memory summarization
- [ ] Integration with more LLM providers

### Version 1.2
- [ ] Multi-sync support
- [ ] Web interface for management
- [ ] Advanced analytics
- [ ] Team collaboration features

### Version 2.0
- [ ] Cloud sync options
- [ ] Mobile app integration
- [ ] AI-powered content generation
- [ ] Enterprise features

---

Built with ❤️ for the Obsidian and Notion communities.