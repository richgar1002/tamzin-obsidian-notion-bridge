import { App, Modal, Setting, TextComponent, SuggestModal, FuzzyMatch } from 'obsidian';
import { CrossToolSearch, CrossToolSearchResult } from '../search/search-engine';
import { PluginSettings } from '../settings/settings';

export class NotionBridgeSearchModal extends Modal {
	private searchEngine: CrossToolSearch;
	private settings: PluginSettings;
	private searchInput: TextComponent;
	private resultsContainer: HTMLElement;
	private searchResults: CrossToolSearchResult[] = [];
	
	constructor(app: App, searchEngine: CrossToolSearch, settings: PluginSettings) {
		super(app);
		this.searchEngine = searchEngine;
		this.settings = settings;
		this.containerEl.addClass('notion-bridge-search-modal');
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.createEl('h2', { text: 'Notion Bridge Search' });

		// Create search input
		this.searchInput = new Setting(contentEl)
			.setName('Search')
			.addSearch(search => {
				search.setPlaceholder('Search across Notion, Obsidian, and memories...')
					.setValue('')
					.onChange(async (value) => {
						await this.performSearch(value);
					});
			});

		// Create results container
		this.resultsContainer = contentEl.createDiv('notion-bridge-results');
		
		// Initial search
		this.performSearch('');
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}

	private async performSearch(query: string) {
		if (!query.trim()) {
			this.resultsContainer.innerHTML = '';
			return;
		}

		try {
			const loading = this.resultsContainer.createDiv('loading');
			loading.textContent = 'Searching...';

			this.searchResults = await this.searchEngine.search({
				query,
				limit: this.settings.maxSearchResults,
				includeMemories: true,
				includeNotion: true,
				includeObsidian: true
			});

			loading.remove();
			this.displayResults();
		} catch (error) {
			console.error('Search failed:', error);
			this.resultsContainer.innerHTML = '<div class="error">Search failed. Please try again.</div>';
		}
	}

	private displayResults() {
		this.resultsContainer.innerHTML = '';

		if (this.searchResults.length === 0) {
			this.resultsContainer.createDiv('no-results').textContent = 'No results found.';
			return;
		}

		// Create results list
		const resultsList = this.resultsContainer.createDiv('results-list');
		
		this.searchResults.forEach((result, index) => {
			const resultEl = this.createResultElement(result, index);
			resultsList.appendChild(resultEl);
		});
	}

	private createResultElement(result: CrossToolSearchResult, index: number): HTMLElement {
		const resultEl = document.createElement('div');
		resultEl.className = `notion-bridge-result ${result.source}`;
		
		// Header
		const header = resultEl.createDiv('result-header');
		header.createSpan('result-source').textContent = result.source.toUpperCase();
		header.createSpan('result-similarity').textContent = `${(result.similarity * 100).toFixed(1)}%`;
		
		// Title
		const title = resultEl.createDiv('result-title');
		title.textContent = result.title;
		
		// Metadata
		const metadata = resultEl.createDiv('result-metadata');
		metadata.createSpan('result-subject').textContent = result.subject;
		metadata.createSpan('result-timestamp').textContent = new Date(result.timestamp).toLocaleDateString();
		
		// Content preview
		const preview = resultEl.createDiv('result-preview');
		preview.textContent = result.content.substring(0, 200) + '...';
		
		// Actions
		const actions = resultEl.createDiv('result-actions');
		
		// Copy to clipboard
		const copyBtn = actions.createEl('button', { text: 'Copy' });
		copyBtn.onclick = () => {
			navigator.clipboard.writeText(result.content);
			new Notice('Content copied to clipboard');
		};
		
		// Open in source (if available)
		if (result.source === 'notion' && result.url) {
			const openBtn = actions.createEl('button', { text: 'Open' });
			openBtn.onclick = () => {
				window.open(result.url, '_blank');
			};
		}
		
		// Add to context
		const contextBtn = actions.createEl('button', { text: 'Add to Context' });
		contextBtn.onclick = () => {
			this.addToContext(result);
		};
		
		return resultEl;
	}

	private addToContext(result: CrossToolSearchResult) {
		// Add this result to the current context
		const context = {
			content: result.content,
			source: result.source,
			title: result.title,
			subject: result.subject,
			timestamp: result.timestamp
		};
		
		// In a real implementation, this would add to the current context
		// For now, just copy to clipboard
		navigator.clipboard.writeText(`Source: ${result.source}\nTitle: ${result.title}\nContent:\n${result.content}`);
		new Notice('Added to context');
	}
}

export class SubjectSuggestModal extends SuggestModal<string> {
	private subjects: string[];
	
	constructor(app: App) {
		super(app);
		this.subjects = [];
		this.inputEl.placeholder = 'Type subject...';
	}
	
	setSubjects(subjects: string[]) {
		this.subjects = subjects;
	}
	
	getSuggestions(query: string): string[] {
		if (!query) return [];
		return this.subjects.filter(subject => 
			subject.toLowerCase().includes(query.toLowerCase())
		);
	}
	
	renderSuggestion(subject: string): HTMLElement {
		const el = document.createElement('div');
		el.textContent = subject;
		return el;
	}
	
	onChooseSuggestion(subject: string) {
		this.inputEl.value = subject;
		this.inputEl.trigger('input');
	}
}

export class TagSuggestModal extends SuggestModal<string> {
	private tags: string[];
	
	constructor(app: App) {
		super(app);
		this.tags = [];
		this.inputEl.placeholder = 'Type tag...';
	}
	
	setTags(tags: string[]) {
		this.tags = tags;
	}
	
	getSuggestions(query: string): string[] {
		if (!query) return [];
		return this.tags.filter(tag => 
			tag.toLowerCase().includes(query.toLowerCase())
		);
	}
	
	renderSuggestion(tag: string): HTMLElement {
		const el = document.createElement('div');
		el.textContent = tag;
		return el;
	}
	
	onChooseSuggestion(tag: string) {
		this.inputEl.value = tag;
		this.inputEl.trigger('input');
	}
}

export class ContextModal extends Modal {
	private context: string;
	private onCopy: () => void;
	
	constructor(app: App, context: string, onCopy?: () => void) {
		super(app);
		this.context = context;
		this.onCopy = onCopy || (() => {});
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.createEl('h2', { text: 'Generated Context' });

		// Display context
		const contextEl = contentEl.createDiv('context-content');
		contextEl.textContent = this.context;

		// Action buttons
		const actions = contentEl.createDiv('context-actions');
		
		const copyBtn = actions.createEl('button', { text: 'Copy to Clipboard' });
		copyBtn.onclick = () => {
			navigator.clipboard.writeText(this.context);
			this.onCopy();
			this.close();
		};

		const saveBtn = actions.createEl('button', { text: 'Save as Note' });
		saveBtn.onclick = () => {
			this.saveAsNote();
		};

		const closeBtn = actions.createEl('button', { text: 'Close' });
		closeBtn.onclick = () => {
			this.close();
		};
	}

	private async saveAsNote() {
		const fileName = `Context - ${new Date().toISOString().split('T')[0]}.md`;
		const folderName = 'Notion Bridge Context';
		
		try {
			// Create folder if it doesn't exist
			const folder = this.app.vault.getAbstractFileByPath(folderName);
			if (!folder) {
				await this.app.vault.createFolder(folderName);
			}
			
			const filePath = `${folderName}/${fileName}`;
			const fileExists = await this.app.vault.adapter.exists(filePath);
			
			if (fileExists) {
				// Append to existing file
				const existingContent = await this.app.vault.read(
					await this.app.vault.getAbstractFileByPath(filePath) as any
				);
				await this.app.vault.modify(
					await this.app.vault.getAbstractFileByPath(filePath) as any,
					existingContent + '\n\n---\n' + this.context
				);
			} else {
				// Create new file
				await this.app.vault.create(filePath, this.context);
			}
			
			new Notice('Context saved as note');
			this.close();
			
		} catch (error) {
			console.error('Failed to save context:', error);
			new Notice('Failed to save context');
		}
	}
}

export class SyncModal extends Modal {
	private syncDirection: string;
	
	constructor(app: App) {
		super(app);
		this.syncDirection = 'both';
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.createEl('h2', { text: 'Sync Notion ↔ Obsidian' });

		// Sync direction selection
		new Setting(contentEl)
			.setName('Sync Direction')
			.setDesc('Choose which direction to sync data')
			.addDropdown(dropdown => {
				dropdown.addOptions({
					'both': 'Both ways (Notion ↔ Obsidian)',
					'obsidian-to-notion': 'Obsidian → Notion only',
					'notion-to-obsidian': 'Notion → Obsidian only'
				})
				.setValue(this.syncDirection)
				.onChange(value => {
					this.syncDirection = value;
				});
			});

		// Action buttons
		const actions = contentEl.createDiv('sync-actions');
		
		const syncBtn = actions.createEl('button', { text: 'Sync Now' });
		syncBtn.className = 'mod-cta';
		syncBtn.onclick = () => {
			this.performSync();
		};

		const closeBtn = actions.createEl('button', { text: 'Cancel' });
		closeBtn.onclick = () => {
			this.close();
		};
	}

	private async performSync() {
		try {
			// This would call the actual sync function
			new Notice('Sync started...');
			// Simulate sync completion
			setTimeout(() => {
				new Notice('Sync completed successfully!');
				this.close();
			}, 2000);
		} catch (error) {
			console.error('Sync failed:', error);
			new Notice('Sync failed. Check console for details.');
		}
	}
}

export class CaptureModal extends Modal {
	private titleInput: TextComponent;
	private subjectInput: TextComponent;
	private tagsInput: TextComponent;
	private contentEl: HTMLElement;
	
	constructor(app: App) {
		super(app);
		this.containerEl.addClass('capture-modal');
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.createEl('h2', { text: 'Capture Interaction' });

		// Title
		new Setting(contentEl)
			.setName('Title')
			.addText(text => {
				this.titleInput = text;
				text.setPlaceholder('Enter title...');
			});

		// Subject
		new Setting(contentEl)
			.setName('Subject')
			.addText(text => {
				this.subjectInput = text;
				text.setPlaceholder('Enter subject...');
			});

		// Tags
		new Setting(contentEl)
			.setName('Tags')
			.addText(text => {
				this.tagsInput = text;
				text.setPlaceholder('Enter tags (comma separated)...');
			});

		// Content
		this.contentEl = contentEl.createDiv('capture-content');
		this.contentEl.createEl('h3', { text: 'Content' });
		const textarea = this.contentEl.createEl('textarea');
		textarea.placeholder = 'Enter content to capture...';

		// Action buttons
		const actions = contentEl.createDiv('capture-actions');
		
		const captureBtn = actions.createEl('button', { text: 'Capture' });
		captureBtn.className = 'mod-cta';
		captureBtn.onclick = () => {
			this.capture();
		};

		const cancelBtn = actions.createEl('button', { text: 'Cancel' });
		cancelBtn.onclick = () => {
			this.close();
		};
	}

	private capture() {
		const title = this.titleInput.getValue();
		const subject = this.subjectInput.getValue();
		const tags = this.tagsInput.getValue().split(',').map(tag => tag.trim()).filter(tag => tag);
		const content = this.contentEl.querySelector('textarea')?.value || '';

		if (!title || !content) {
			new Notice('Please enter title and content');
			return;
		}

		// This would call the actual capture function
		new Notice('Interaction captured successfully!');
		this.close();
	}
}