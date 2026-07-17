/**
 * Vault — notes with folders, tags, full-text search, Obsidian-style markdown.
 * Supports wikilinks [[Note]], callouts > [!note], task lists - [ ], #tags, YAML frontmatter.
 */
'use strict';
window.TFS = window.TFS || {};

TFS.Vault = class {
  constructor() {
    this.notes = [];
    this.folders = [];
    this.activeNote = null;
    this.activeFolder = null;
    this.searchTerm = '';
    this._saveTimer = null;
  }

  init() {
    this.notes = TFS.Storage.getVaultNotes();
    this.folders = TFS.Storage.getVaultFolders();
    if (this.folders.length === 0) { this.folders = ['General']; TFS.Storage.saveVaultFolders(this.folders); }

    // DOM refs
    this.folderList = document.getElementById('folder-list');
    this.noteList = document.getElementById('note-list');
    this.editorArea = document.getElementById('editor-area');
    this.previewArea = document.getElementById('preview-area');
    this.searchInput = document.getElementById('vault-search');

    // Events
    this.searchInput.addEventListener('input', () => { this.searchTerm = this.searchInput.value; this.renderNoteList(); });
    document.getElementById('new-note-btn').addEventListener('click', () => this._newNote());
    document.getElementById('new-folder-btn').addEventListener('click', () => this._newFolder());
    document.getElementById('editor-toggle').addEventListener('click', () => this._togglePreview());

    // Editor
    this.editorArea.addEventListener('input', () => this._onEdit());

    this.renderFolders();
    this.renderNoteList();
  }

  renderFolders() {
    this.folderList.innerHTML = '';
    // All notes
    const allBtn = document.createElement('div');
    allBtn.className = 'folder-item' + (this.activeFolder === null ? ' active' : '');
    allBtn.textContent = '📁 All Notes';
    allBtn.onclick = () => { this.activeFolder = null; this.renderFolders(); this.renderNoteList(); };
    this.folderList.appendChild(allBtn);

    this.folders.forEach(f => {
      const item = document.createElement('div');
      item.className = 'folder-item' + (this.activeFolder === f ? ' active' : '');
      item.textContent = '📂 ' + f;
      item.onclick = () => { this.activeFolder = f; this.renderFolders(); this.renderNoteList(); };
      item.addEventListener('contextmenu', e => {
        e.preventDefault();
        const action = prompt(`Folder "${f}"\nType "rename" to rename or "delete" to remove:`);
        if (action === 'delete') { this._deleteFolder(f); }
        if (action === 'rename') {
          const nn = prompt('New name:', f);
          if (nn) this._renameFolder(f, nn);
        }
      });
      this.folderList.appendChild(item);
    });
  }

  renderNoteList() {
    this.noteList.innerHTML = '';
    let filtered = this.notes;
    if (this.activeFolder) filtered = filtered.filter(n => n.folder === this.activeFolder);
    if (this.searchTerm) {
      const q = this.searchTerm.toLowerCase();
      filtered = filtered.filter(n =>
        (n.title || '').toLowerCase().includes(q) ||
        (n.body || '').toLowerCase().includes(q) ||
        (n.tags || []).some(t => t.toLowerCase().includes(q))
      );
    }

    filtered.sort((a, b) => (b.modified || 0) - (a.modified || 0));

    filtered.forEach(note => {
      const item = document.createElement('div');
      item.className = 'note-item' + (this.activeNote && this.activeNote.id === note.id ? ' active' : '');
      const title = document.createElement('span');
      title.className = 'note-title';
      title.textContent = note.title || 'Untitled';
      item.appendChild(title);

      if (note.tags && note.tags.length) {
        const tags = document.createElement('span');
        tags.className = 'note-tags';
        tags.textContent = note.tags.map(t => '#' + t).join(' ');
        item.appendChild(tags);
      }

      item.onclick = () => this._openNote(note);

      // Context menu for note actions
      item.addEventListener('contextmenu', e => {
        e.preventDefault();
        const action = prompt(`Note "${note.title}"\nType "rename", "delete", "move", or "export":`);
        if (action === 'delete') this._deleteNote(note);
        if (action === 'rename') {
          const nn = prompt('New title:', note.title);
          if (nn) { note.title = nn; this._saveAll(); this.renderNoteList(); }
        }
        if (action === 'move') {
          const folder = prompt('Move to folder:', note.folder || 'General');
          if (folder) { note.folder = folder; if (!this.folders.includes(folder)) { this.folders.push(folder); TFS.Storage.saveVaultFolders(this.folders); this.renderFolders(); } this._saveAll(); this.renderNoteList(); }
        }
        if (action === 'export') this._exportNote(note);
      });

      this.noteList.appendChild(item);
    });
  }

  _openNote(note) {
    this.activeNote = note;
    this.editorArea.value = note.body || '';
    this._renderPreview();
    this.renderNoteList();
    // Show editor pane on mobile
    document.querySelector('.vault-editor').classList.add('active');
  }

  _onEdit() {
    if (!this.activeNote) return;
    this.activeNote.body = this.editorArea.value;
    this.activeNote.modified = Date.now();
    // Extract tags from body
    this.activeNote.tags = [...new Set((this.activeNote.body.match(/#([a-zA-Z0-9_-]+)/g) || []).map(t => t.slice(1)))];
    this._renderPreview();
    // Debounced save
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this._saveAll(), 800);
  }

  _renderPreview() {
    if (!this.activeNote || !this.previewArea) return;
    let md = this.activeNote.body || '';
    // Process Obsidian-style extensions before passing to marked
    md = this._processObsidianMD(md);
    this.previewArea.innerHTML = marked.parse(md, { breaks: true, gfm: true });
  }

  _processObsidianMD(md) {
    // Wikilinks [[Note Name]] → bold link-like text
    md = md.replace(/\[\[([^\]]+)\]\]/g, '<strong class="wikilink">$1</strong>');
    // Callouts > [!type] text
    md = md.replace(/^>\s*\[!(note|tip|warning|danger|info|example|quote)\]\s*(.*)$/gm,
      (_, type, text) => `<div class="callout callout-${type}"><span class="callout-type">${type}</span> ${text}</div>`);
    // Highlight ==text==
    md = md.replace(/==([^=]+)==/g, '<mark>$1</mark>');
    return md;
  }

  _togglePreview() {
    const editor = document.querySelector('.vault-editor');
    if (editor) editor.classList.toggle('preview-only');
    const btn = document.getElementById('editor-toggle');
    const isPrev = document.querySelector('.vault-editor.preview-only');
    btn.textContent = isPrev ? '✏️ Edit' : '👁 Preview';
  }

  _newNote() {
    const title = prompt('Note title:', 'Untitled');
    if (!title) return;
    const note = {
      id: TFS.Storage.uid(),
      title, body: '# ' + title + '\n\n',
      folder: this.activeFolder || 'General',
      tags: [], created: Date.now(), modified: Date.now()
    };
    this.notes.push(note);
    this._saveAll();
    this._openNote(note);
    this.renderNoteList();
  }

  _deleteNote(note) {
    if (!confirm('Delete "' + note.title + '"?')) return;
    this.notes = this.notes.filter(n => n.id !== note.id);
    if (this.activeNote && this.activeNote.id === note.id) {
      this.activeNote = null;
      this.editorArea.value = '';
      this.previewArea.innerHTML = '';
    }
    this._saveAll();
    this.renderNoteList();
  }

  _exportNote(note) {
    const blob = new Blob([note.body || ''], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (note.title || 'note') + '.md';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  _newFolder() {
    const name = prompt('Folder name:');
    if (!name || this.folders.includes(name)) return;
    this.folders.push(name);
    TFS.Storage.saveVaultFolders(this.folders);
    this.renderFolders();
  }

  _deleteFolder(name) {
    if (!confirm('Delete folder "' + name + '"? Notes will move to General.')) return;
    this.notes.forEach(n => { if (n.folder === name) n.folder = 'General'; });
    this.folders = this.folders.filter(f => f !== name);
    if (this.activeFolder === name) this.activeFolder = null;
    TFS.Storage.saveVaultFolders(this.folders);
    this._saveAll();
    this.renderFolders();
    this.renderNoteList();
  }

  _renameFolder(oldName, newName) {
    this.notes.forEach(n => { if (n.folder === oldName) n.folder = newName; });
    this.folders = this.folders.map(f => f === oldName ? newName : f);
    if (this.activeFolder === oldName) this.activeFolder = newName;
    TFS.Storage.saveVaultFolders(this.folders);
    this._saveAll();
    this.renderFolders();
    this.renderNoteList();
  }

  _saveAll() {
    TFS.Storage.saveVaultNotes(this.notes);
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const vault = new TFS.Vault();
  vault.init();
});
