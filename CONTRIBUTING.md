# Contributing to Tamzin's Notion Bridge Plugin

Thank you for your interest in contributing to the Notion Bridge plugin! This document provides guidelines for contributing to the project.

## Getting Started

### Prerequisites
- Node.js 16+ 
- npm or yarn
- TypeScript knowledge
- Obsidian plugin development experience

### Installation
1. Fork the repository
2. Clone your fork: `git clone https://github.com/yourusername/tamzin-obsidian-notion-bridge.git`
3. Install dependencies: `npm install`
4. Build the plugin: `npm run build`

### Development Setup
1. Open the plugin in your code editor
2. Install the plugin in Obsidian (developer mode)
3. Enable the plugin in Obsidian settings
4. Start development: `npm run dev` (for watch mode)

## Code Style

### TypeScript Guidelines
- Use strict TypeScript settings
- Follow the existing code style
- Add type annotations for all function parameters and return values
- Use interfaces for complex data structures

### File Structure
- Keep the modular structure intact
- Add new features to appropriate directories
- Follow the existing naming conventions

### Commit Messages
Use conventional commit format:
```
feat: add new feature
fix: resolve bug
docs: update documentation
style: fix formatting
refactor: improve code structure
test: add tests
chore: maintenance tasks
```

## Development Workflow

1. **Fork and Clone**: Create your fork and clone locally
2. **Create Branch**: `git checkout -b feature/amazing-feature`
3. **Make Changes**: Implement your changes
4. **Test Changes**: 
   - Build the plugin: `npm run build`
   - Test in Obsidian
   - Run tests: `npm test`
5. **Commit Changes**: Follow commit message guidelines
6. **Push Branch**: `git push origin feature/amazing-feature`
7. **Create Pull Request**: Submit PR with clear description

## Testing

### Manual Testing
- Install plugin in Obsidian development mode
- Test all features thoroughly
- Test with different Notion databases
- Test with different local LLM providers

### Automated Testing
- Add unit tests for new features
- Run tests before submitting PR: `npm test`
- Ensure all tests pass

## Bug Reports

When reporting bugs, please use the Bug Report template and include:
- Steps to reproduce
- Expected vs actual behavior
- Environment details (OS, Obsidian version, plugin version)
- Screenshots if applicable

## Feature Requests

For feature requests, use the Feature Request template and include:
- Problem description
- Proposed solution
- Alternative solutions considered
- Use cases and examples

## Documentation

Keep documentation up to date:
- Update README.md for new features
- Add JSDoc comments for new functions
- Update inline comments where necessary
- Add examples for complex features

## Local LLM Integration

When adding support for new local LLM providers:
- Extend the LocalLLMIntegration class
- Add provider-specific implementation
- Test with different models
- Update documentation with setup instructions

## Security Considerations

- Do not expose sensitive information in logs
- Handle user data securely
- Respect user privacy settings
- Validate all external inputs
- Follow Obsidian security guidelines

## Support

- Check existing issues before creating new ones
- Be responsive to questions on your PR
- Help users in discussions
- Keep documentation current

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

## Recognition

Contributors will be recognized in:
- README.md contributors section
- Release notes for significant contributions
- GitHub repository README

Thank you for contributing to make the Notion Bridge plugin better! 🎉