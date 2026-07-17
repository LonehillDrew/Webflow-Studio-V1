/**
 * Storage — data model, localStorage persistence, JSON import/export.
 * Keys: tfs-projects, tfs-project-<id>, tfs-vault-notes, tfs-vault-folders, tfs-prefs
 */
'use strict';

window.TFS = window.TFS || {};

TFS.Storage = (() => {
  const PFX = 'tfs-';

  /* ---------- helpers ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const now = () => Date.now();

  const _get = k => { try { return JSON.parse(localStorage.getItem(PFX + k)); } catch { return null; } };
  const _set = (k, v) => { localStorage.setItem(PFX + k, JSON.stringify(v)); };
  const _del = k => { localStorage.removeItem(PFX + k); };

  /* ---------- project registry ---------- */
  function listProjects() {
    return _get('projects') || [];
  }

  function saveRegistry(reg) { _set('projects', reg); }

  /* ---------- new blank project ---------- */
  function createProject(name) {
    const id = uid();
    const proj = {
      id, name: name || 'Untitled',
      created: now(), modified: now(),
      readonly: false,
      viewport: { x: 0, y: 0, zoom: 1 },
      layers: [{ id: 'layer-1', name: 'Default', visible: true, locked: false, colour: null, order: 0 }],
      objects: [],
      edges: []
    };
    _set('project-' + id, proj);
    const reg = listProjects();
    reg.push({ id, name: proj.name, created: proj.created, modified: proj.modified, readonly: false, order: reg.length });
    saveRegistry(reg);
    return proj;
  }

  /* ---------- load / save ---------- */
  function loadProject(id) {
    // Built-in read-only charts
    if (id === 'old' || id === 'new') return _builtIn(id);
    return _get('project-' + id);
  }

  function saveProject(proj) {
    if (proj.readonly) return;
    proj.modified = now();
    _set('project-' + proj.id, proj);
    // Update registry entry
    const reg = listProjects();
    const idx = reg.findIndex(r => r.id === proj.id);
    if (idx >= 0) { reg[idx].name = proj.name; reg[idx].modified = proj.modified; }
    saveRegistry(reg);
  }

  function deleteProject(id) {
    _del('project-' + id);
    const reg = listProjects().filter(r => r.id !== id);
    saveRegistry(reg);
  }

  function renameProject(id, name) {
    const proj = loadProject(id);
    if (!proj || proj.readonly) return;
    proj.name = name;
    saveProject(proj);
  }

  function duplicateProject(srcId, newName) {
    const src = loadProject(srcId);
    if (!src) return null;
    const dup = JSON.parse(JSON.stringify(src));
    dup.id = uid();
    dup.name = newName || src.name + ' (copy)';
    dup.created = now();
    dup.modified = now();
    dup.readonly = false;
    _set('project-' + dup.id, dup);
    const reg = listProjects();
    reg.push({ id: dup.id, name: dup.name, created: dup.created, modified: dup.modified, readonly: false, order: reg.length });
    saveRegistry(reg);
    return dup;
  }

  /* ---------- built-in read-only charts ---------- */
  function _builtIn(id) {
    const src = id === 'old' ? window.TANDEM_OLD_FLOW : window.TANDEM_NEW_FLOW;
    if (!src) return null;
    const proj = {
      id, name: id === 'old' ? 'Old Flow (read-only)' : 'New Flow (read-only)',
      created: 0, modified: 0, readonly: true,
      viewport: { x: 0, y: 0, zoom: 1 },
      layers: [{ id: 'layer-1', name: 'Default', visible: true, locked: false, colour: null, order: 0 }],
      objects: [], edges: []
    };
    // Convert v4 data format to v5
    const spacing = 180;
    let row = 0;
    (src.sections || []).forEach((sec, si) => {
      const secColour = _sectionColour(si);
      (sec.nodes || []).forEach((n, ni) => {
        proj.objects.push({
          id: n.id, type: 'rect',
          x: 120 + (ni % 4) * spacing, y: 80 + row * 100,
          w: 160, h: 52,
          label: n.label,
          section: sec.label,
          style: { fill: secColour, stroke: '#555', strokeWidth: 1.5, fontSize: 12, fontColour: '#e0e0e0' },
          layerId: 'layer-1', note: ''
        });
        if (ni % 4 === 3) row++;
      });
      row++;
    });
    (src.edges || []).forEach(e => {
      proj.edges.push({
        id: uid(), source: e.from, target: e.to,
        label: e.label || '',
        style: { stroke: '#888', strokeWidth: 1.5, dashed: !!e.dashed, arrowHead: 'triangle' },
        layerId: 'layer-1'
      });
    });
    return proj;
  }

  function _sectionColour(i) {
    const pal = ['#2d4a3e','#3a3a5c','#4a3a2d','#2d3a4a','#4a2d3a','#3a4a2d','#4a4a2d','#2d4a4a'];
    return pal[i % pal.length];
  }

  /* ---------- JSON import / export ---------- */
  function exportJSON(proj) {
    const blob = new Blob([JSON.stringify(proj, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (proj.name || 'chart').replace(/[^a-z0-9_-]/gi, '_') + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importJSON(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          if (!data.objects && !data.nodes) { reject('Invalid project file'); return; }
          // Normalise
          data.id = uid();
          data.created = now();
          data.modified = now();
          data.readonly = false;
          if (!data.layers) data.layers = [{ id: 'layer-1', name: 'Default', visible: true, locked: false, colour: null, order: 0 }];
          if (!data.objects) data.objects = [];
          if (!data.edges) data.edges = [];
          _set('project-' + data.id, data);
          const reg = listProjects();
          reg.push({ id: data.id, name: data.name, created: data.created, modified: data.modified, readonly: false, order: reg.length });
          saveRegistry(reg);
          resolve(data);
        } catch (e) { reject(e.message); }
      };
      reader.readAsText(file);
    });
  }

  /* ---------- preferences ---------- */
  function getPrefs() { return _get('prefs') || { editMode: true, grid: true, snap: false, minimap: true }; }
  function setPrefs(p) { _set('prefs', p); }

  /* ---------- vault ---------- */
  function getVaultNotes() { return _get('vault-notes') || []; }
  function saveVaultNotes(n) { _set('vault-notes', n); }
  function getVaultFolders() { return _get('vault-folders') || ['General']; }
  function saveVaultFolders(f) { _set('vault-folders', f); }

  /* ---------- reorder registry ---------- */
  function reorderProjects(orderedIds) {
    const reg = listProjects();
    const map = {};
    reg.forEach(r => { map[r.id] = r; });
    const reordered = orderedIds.map((id, i) => { const r = map[id]; if (r) r.order = i; return r; }).filter(Boolean);
    // Add any not in orderedIds at end
    reg.forEach(r => { if (!orderedIds.includes(r.id)) { r.order = reordered.length; reordered.push(r); } });
    saveRegistry(reordered);
  }

  return {
    uid, listProjects, createProject, loadProject, saveProject,
    deleteProject, renameProject, duplicateProject,
    exportJSON, importJSON,
    getPrefs, setPrefs,
    getVaultNotes, saveVaultNotes, getVaultFolders, saveVaultFolders,
    reorderProjects
  };
})();
