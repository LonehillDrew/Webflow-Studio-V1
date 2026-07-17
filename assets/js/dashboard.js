/**
 * Dashboard — project listing, create, duplicate, rename, delete, import, drag-and-drop reorder.
 */
'use strict';
window.TFS = window.TFS || {};

TFS.Dashboard = class {
  constructor() {
    this._dragItem = null;
    this._dragOverItem = null;
  }

  init() {
    this.grid = document.getElementById('project-grid');
    this.render();

    // New project button
    document.getElementById('new-project-btn').addEventListener('click', () => this._createNew());

    // Import JSON
    document.getElementById('import-btn').addEventListener('click', () => {
      document.getElementById('import-input').click();
    });
    document.getElementById('import-input').addEventListener('change', e => this._importFile(e));

    // Drop zone for file import
    this.grid.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      this.grid.classList.add('drag-over');
    });
    this.grid.addEventListener('dragleave', () => this.grid.classList.remove('drag-over'));
    this.grid.addEventListener('drop', e => {
      e.preventDefault();
      this.grid.classList.remove('drag-over');
      const files = e.dataTransfer.files;
      if (files.length > 0 && files[0].name.endsWith('.json')) {
        TFS.Storage.importJSON(files[0]).then(() => this.render()).catch(err => alert('Import failed: ' + err));
      }
    });
  }

  render() {
    this.grid.innerHTML = '';

    // Built-in cards
    const builtIns = [
      { id: 'old', name: 'Old Flow', readonly: true, desc: 'Original Tandem site map — read-only canonical' },
      { id: 'new', name: 'New Flow', readonly: true, desc: 'New mega-menu flow — read-only canonical' }
    ];
    builtIns.forEach(b => this._addCard(b, true));

    // User projects
    const projects = TFS.Storage.listProjects();
    projects.sort((a, b) => (a.order || 0) - (b.order || 0));
    projects.forEach(p => this._addCard(p, false));

    // Add "+" card
    const addCard = document.createElement('div');
    addCard.className = 'project-card add-card';
    addCard.innerHTML = '<span class="add-icon">+</span><span>New Project</span>';
    addCard.addEventListener('click', () => this._createNew());
    this.grid.appendChild(addCard);
  }

  _addCard(proj, builtIn) {
    const card = document.createElement('div');
    card.className = 'project-card' + (builtIn ? ' built-in' : '');
    card.dataset.id = proj.id;

    // Draggable for user projects
    if (!builtIn) {
      card.draggable = true;
      card.addEventListener('dragstart', e => {
        this._dragItem = proj.id;
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        this._dragItem = null;
        this._saveOrder();
      });
      card.addEventListener('dragover', e => {
        e.preventDefault();
        if (this._dragItem && this._dragItem !== proj.id) {
          card.classList.add('drag-target');
          this._dragOverItem = proj.id;
        }
      });
      card.addEventListener('dragleave', () => card.classList.remove('drag-target'));
      card.addEventListener('drop', e => {
        e.preventDefault();
        card.classList.remove('drag-target');
        if (this._dragItem && this._dragItem !== proj.id) {
          this._reorderCards(this._dragItem, proj.id);
        }
      });
    }

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = proj.name;
    card.appendChild(title);

    if (proj.desc) {
      const desc = document.createElement('p');
      desc.className = 'card-desc';
      desc.textContent = proj.desc;
      card.appendChild(desc);
    }

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    if (proj.readonly) meta.innerHTML = '<span class="badge">Read-only</span>';
    else if (proj.modified) {
      meta.textContent = 'Edited ' + new Date(proj.modified).toLocaleDateString('en-GB');
    }
    card.appendChild(meta);

    // Actions
    const actions = document.createElement('div');
    actions.className = 'card-actions';

    // Open
    const openBtn = document.createElement('a');
    openBtn.href = 'studio.html?chart=' + proj.id;
    openBtn.className = 'btn btn-sm';
    openBtn.textContent = 'Open';
    actions.appendChild(openBtn);

    // Duplicate
    const dupBtn = document.createElement('button');
    dupBtn.className = 'btn btn-sm btn-secondary';
    dupBtn.textContent = 'Duplicate';
    dupBtn.onclick = e => {
      e.stopPropagation();
      const name = prompt('Name for duplicate:', proj.name + ' (copy)');
      if (name) { TFS.Storage.duplicateProject(proj.id, name); this.render(); }
    };
    actions.appendChild(dupBtn);

    if (!builtIn) {
      // Rename
      const renBtn = document.createElement('button');
      renBtn.className = 'btn btn-sm btn-secondary';
      renBtn.textContent = 'Rename';
      renBtn.onclick = e => {
        e.stopPropagation();
        const n = prompt('New name:', proj.name);
        if (n) { TFS.Storage.renameProject(proj.id, n); this.render(); }
      };
      actions.appendChild(renBtn);

      // Delete
      const delBtn = document.createElement('button');
      delBtn.className = 'btn btn-sm btn-danger';
      delBtn.textContent = 'Delete';
      delBtn.onclick = e => {
        e.stopPropagation();
        if (confirm('Delete "' + proj.name + '"? This cannot be undone.')) {
          TFS.Storage.deleteProject(proj.id);
          this.render();
        }
      };
      actions.appendChild(delBtn);

      // Export JSON
      const expBtn = document.createElement('button');
      expBtn.className = 'btn btn-sm btn-secondary';
      expBtn.textContent = 'Export';
      expBtn.onclick = e => {
        e.stopPropagation();
        const full = TFS.Storage.loadProject(proj.id);
        if (full) TFS.Storage.exportJSON(full);
      };
      actions.appendChild(expBtn);
    }

    card.appendChild(actions);

    // Click to open
    card.addEventListener('click', e => {
      if (e.target.tagName === 'A' || e.target.tagName === 'BUTTON') return;
      location.href = 'studio.html?chart=' + proj.id;
    });

    this.grid.appendChild(card);
  }

  _createNew() {
    const name = prompt('Project name:', 'Untitled');
    if (!name) return;
    const proj = TFS.Storage.createProject(name);
    location.href = 'studio.html?chart=' + proj.id;
  }

  _importFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    TFS.Storage.importJSON(file).then(() => this.render()).catch(err => alert('Import failed: ' + err));
    e.target.value = '';
  }

  _reorderCards(dragId, targetId) {
    const projects = TFS.Storage.listProjects();
    const ids = projects.sort((a, b) => (a.order || 0) - (b.order || 0)).map(p => p.id);
    const dragIdx = ids.indexOf(dragId);
    const targetIdx = ids.indexOf(targetId);
    if (dragIdx < 0 || targetIdx < 0) return;
    ids.splice(dragIdx, 1);
    ids.splice(targetIdx, 0, dragId);
    TFS.Storage.reorderProjects(ids);
    this.render();
  }

  _saveOrder() {
    const cards = this.grid.querySelectorAll('.project-card[data-id]');
    const ids = [...cards].map(c => c.dataset.id).filter(id => id !== 'old' && id !== 'new');
    TFS.Storage.reorderProjects(ids);
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const dash = new TFS.Dashboard();
  dash.init();
});
