(function () {
  'use strict';

  // Stato minimo: lista note, nota attiva, salvataggio in localStorage.
  var STORAGE_KEY = 'sevennotes_web_notes';
  var currentNoteId = null;
  var notes = loadNotes();
  var noteListEl = document.getElementById('noteList');
  var editorContent = document.getElementById('editorContent');
  var bgRoot = document.getElementById('bgRoot');
  var newNoteBtn = document.getElementById('newNoteBtn');
  var toastEl = document.getElementById('toast');

  function loadNotes() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return [];
  }

  function saveNotes() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {}
  }

  function createNote() {
    var id = 'n_' + Math.random().toString(36).slice(2, 10);
    var note = {
      id: id,
      title: '',
      body: '',
      components: [],
      effect: null // spec effect
    };
    notes.push(note);
    saveNotes();
    currentNoteId = id;
    renderNoteList();
    renderNote(note);
    return note;
  }

  function getNote(id) {
    for (var i = 0; i < notes.length; i++) {
      if (notes[i].id === id) return notes[i];
    }
    return null;
  }

  function deleteNote(id) {
    notes = notes.filter(function (n) { return n.id !== id; });
    saveNotes();
    if (currentNoteId === id) {
      currentNoteId = notes.length ? notes[0].id : null;
      if (currentNoteId) renderNote(getNote(currentNoteId));
      else editorContent.innerHTML = '<div class="empty-note">Nessuna nota.</div>';
    }
    renderNoteList();
  }

  function saveNote() {
    var n = getNote(currentNoteId);
    if (!n) return;
    saveNotes();
  }

  function renderNoteList() {
    if (!noteListEl) return;
    noteListEl.innerHTML = '';
    if (notes.length === 0) {
      noteListEl.innerHTML = '<div class="empty">Nessuna nota.</div>';
      return;
    }
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      var el = document.createElement('div');
      el.className = 'note' + (n.id === currentNoteId ? ' active' : '');
      el.textContent = n.title || 'Nota senza titolo';
      el.dataset.id = n.id;
      el.addEventListener('click', function () {
        currentNoteId = n.id;
        renderNoteList();
        renderNote(n);
      });
      noteListEl.appendChild(el);
    }
  }

  // Rendering della nota: titolo, corpo, effetto (background animato), componenti trascinabili.
  function renderNote(note) {
    if (!editorContent) return;
    if (!note) {
      editorContent.innerHTML = '<div class="empty-note">Nessuna nota selezionata.</div>';
      if (bgRoot) bgRoot.innerHTML = '';
      return;
    }
    var effect = note.effect || null;
    if (effect) {
      if (window.__effectRenderer) window.__effectRenderer.setSpec(effect);
    } else {
      if (window.__effectRenderer) window.__effectRenderer.setSpec({ background: 'void', accent: '#9B6BFF', secondary: '#4DE1FF', density: 0.5, glow: 0.5, motion: 'none' });
    }

    var componentsHtml = '<div class="components" id="components">';
    for (var i = 0; i < note.components.length; i++) {
      var comp = note.components[i];
      var k = { checklist: '☑️', callout: '💬', quote: '💭', table: '📊', progress: '📈', kv: '🔗' }[comp.kind] || '🧩';
      componentsHtml += '<div class="comp" draggable="true" data-id="' + comp.id + '">' +
        '<span class="ico">' + k + '</span> ' + escapeHtml(comp.title) + '</div>';
    }
    componentsHtml += '</div>';

    var body = escapeHtml(note.body || '');
    var title = escapeHtml(note.title || '');
    editorContent.innerHTML =
      '<input class="title" id="noteTitle" value="' + title + '" placeholder="Titolo della nota">' +
      componentsHtml +
      '<textarea class="body" id="noteBody" placeholder="Inizia a scrivere qui…">' + body + '</textarea>';

    var titleInput = document.getElementById('noteTitle');
    var bodyText = document.getElementById('noteBody');
    if (titleInput) {
      titleInput.addEventListener('input', function () {
        note.title = titleInput.value;
        saveNote();
        renderNoteList();
      });
    }
    if (bodyText) {
      bodyText.addEventListener('input', function () {
        note.body = bodyText.value;
        saveNote();
      });
    }

    // Attach AI toolbar buttons
    attachAIToolbar(note);

    // Component picker button
    var compBtn = document.createElement('button');
    compBtn.className = 'chip';
    compBtn.innerHTML = '<span class="ico">🧩</span> Componenti';
    compBtn.addEventListener('click', function () {
      openComponentPicker(note);
    });
    var effectBtn = document.createElement('button');
    effectBtn.className = 'chip effect';
    effectBtn.innerHTML = '<span class="ico">🌊</span> Effetti';
    effectBtn.addEventListener('click', function () {
      openEffectPicker(note);
    });
    var toolbar = document.getElementById('toolbar') || (function () {
      var tb = document.createElement('div');
      tb.className = 'toolbar';
      tb.id = 'toolbar';
      tb.innerHTML = '';
      editorContent.parentNode.insertBefore(tb, editorContent);
      return tb;
    })();
    toolbar.innerHTML = '';
    toolbar.appendChild(compBtn);
    toolbar.appendChild(effectBtn);
    if (window.__enableDrag) window.__enableDrag();

    // Dopo un secondo, abilita il drag
    setTimeout(function () {
      if (window.__enableDrag) window.__enableDrag();
    }, 100);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Toolbar AI
  function attachAIToolbar(note) {
    var existing = document.getElementById('aiToolbar');
    if (existing) existing.remove();
    var bar = document.createElement('div');
    bar.id = 'aiToolbar';
    bar.innerHTML = '';
    var actions = [
      { action: 'summary', label: 'Riassumi' },
      { action: 'improve', label: 'Migliora' },
      { action: 'fix', label: 'Correggi' },
      { action: 'continueIdea', label: 'Continua' }
    ];
    for (var i = 0; i < actions.length; i++) {
      var btn = document.createElement('button');
      btn.className = 'chip';
      btn.textContent = actions[i].label;
      btn.addEventListener('click', function () {
        runAI(note, actions[i].action);
      });
      bar.appendChild(btn);
    }
    var customBtn = document.createElement('button');
    customBtn.className = 'chip';
    customBtn.textContent = '✍️ Richiesta tua';
    customBtn.addEventListener('click', function () {
      var p = prompt('Cosa vuoi chiedere all\'AI?');
      if (p && p.trim()) {
        runAICustom(note, p.trim());
      }
    });
    bar.appendChild(customBtn);
    editorContent.insertBefore(bar, editorContent.firstChild);
  }

  var aiRunning = false;
  function runAI(note, action) {
    if (aiRunning) {
      toast('Attendere…');
      return;
    }
    aiRunning = true;
    var label = action;
    toast('L\'AI ' + label + '…');
    var actionObj = window.__aiClient.action[action];
    if (!actionObj) { aiRunning = false; return; }
    window.__aiClient.ask(note, actionObj).then(function (result) {
      note.body = (note.body || '') + '\n\n' + result;
      saveNote();
      renderNote(note);
      toast('Fatto: ' + action);
      aiRunning = false;
    }).catch(function (err) {
      toast('AI non disponibile: ' + (err && err.message || 'errore'));
      aiRunning = false;
    });
  }

  function runAICustom(note, prompt) {
    if (aiRunning) { toast('Attendere…'); return; }
    aiRunning = true;
    toast('Tua richiesta…');
    var custom = window.__aiClient.action.custom;
    custom.instruction = prompt;
    window.__aiClient.ask(note, custom).then(function (result) {
      note.body = (note.body || '') + '\n\n' + result;
      saveNote();
      renderNote(note);
      toast('Risposta ricevuta');
      aiRunning = false;
    }).catch(function (err) {
      toast('AI non disponibile: ' + (err && err.message || 'errore'));
      aiRunning = false;
    });
  }

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () {
      toastEl.style.display = 'none';
    }, 3000);
  }

  // Effetti picker
  function openEffectPicker(note) {
    var existing = document.getElementById('effectPicker');
    if (existing) existing.remove();
    var kinds = ['void', 'aurora', 'stars', 'grid', 'sunset', 'ocean'];
    var motions = ['none', 'slow', 'normal'];
    var spec = note.effect || { background: 'void', accent: '#9B6BFF', secondary: '#4DE1FF', density: 0.5, glow: 0.5, motion: 'slow' };
    var picker = document.createElement('div');
    picker.className = 'effect-picker';
    picker.id = 'effectPicker';
    picker.innerHTML =
      '<button class="close-x" id="effectClose">×</button>' +
      '<h3>Scegli l\'effetto</h3>' +
      '<div style="font-size:13px;color:var(--dim);margin-bottom:12px">Il codice dell\'effetto lo genera l\'AI o puoi scriverlo tu.</div>' +
      '<div class="grid" id="effectGrid"></div>';
    document.body.appendChild(picker);
    var grid = picker.querySelector('#effectGrid');
    for (var i = 0; i < kinds.length; i++) {
      var opt = document.createElement('div');
      opt.className = 'opt' + (spec.background === kinds[i] ? ' active' : '');
      opt.textContent = kinds[i];
      opt.dataset.bg = kinds[i];
      opt.addEventListener('click', function () {
        spec.background = this.dataset.bg;
        updateEffectGrid();
      });
      grid.appendChild(opt);
    }
    // accent/secondary
    var accentInput = document.createElement('input');
    accentInput.type = 'color';
    accentInput.value = spec.accent || '#9B6BFF';
    accentInput.addEventListener('input', function () { spec.accent = this.value; });
    var secondaryInput = document.createElement('input');
    secondaryInput.type = 'color';
    secondaryInput.value = spec.secondary || '#4DE1FF';
    secondaryInput.addEventListener('input', function () { spec.secondary = this.value; });
    // apply
    var applyBtn = document.createElement('button');
    applyBtn.className = 'btn';
    applyBtn.textContent = 'Applica';
    applyBtn.addEventListener('click', function () {
      note.effect = {
        background: spec.background,
        accent: spec.accent,
        secondary: spec.secondary,
        density: spec.density,
        glow: spec.glow,
        motion: spec.motion
      };
      saveNote();
      renderNote(note);
      picker.remove();
    });
    var cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn ghost';
    cancelBtn.textContent = 'Annulla';
    cancelBtn.addEventListener('click', function () { picker.remove(); });
    var footer = document.createElement('div');
    footer.style.marginTop = '12px';
    footer.style.display = 'flex';
    footer.style.gap = '8px';
    footer.appendChild(applyBtn);
    footer.appendChild(cancelBtn);
    picker.appendChild(footer);
    picker.querySelector('#effectClose').addEventListener('click', function () { picker.remove(); });
    // preview canvas
    var previewWrap = document.createElement('div');
    previewWrap.style.cssText = 'height:80px;border-radius:10px;background:#0d0b16;border:1px solid var(--stroke);margin:10px 0;overflow:hidden;position:relative';
    previewWrap.id = 'effectPreview';
    picker.insertBefore(previewWrap, grid);
  }

  function updateEffectGrid() {
    var grid = document.getElementById('effectGrid');
    if (!grid) return;
    var opts = grid.querySelectorAll('.opt');
    for (var i = 0; i < opts.length; i++) {
      opts[i].classList.toggle('active', opts[i].dataset.bg === document.querySelector('#effectPicker').querySelector('input[type=color]').value);
    }
  }

  // Component picker
  function openComponentPicker(note) {
    var existing = document.getElementById('componentPicker');
    if (existing) existing.remove();
    var picker = document.createElement('div');
    picker.className = 'component-picker';
    picker.id = 'componentPicker';
    picker.innerHTML =
      '<button class="close-x" id="compClose">×</button>' +
      '<h3>Crea un componente</h3>' +
      '<p style="font-size:13px;color:var(--dim);margin:0 0 12px">Scrivi un oggetto JavaScript come: { type: "checklist", title: "...", items: ["...", "..."] }</p>' +
      '<textarea id="compCode" placeholder="{ type: \"checklist\", title: \"Da fare\", items: [\"Compito 1\", \"Compito 2\"] }"></textarea>' +
      '<div class="actions">' +
      '<button class="btn" id="compApply" type="button">Crea componente</button>' +
      '<button class="btn ghost" id="compCancel" type="button">Annulla</button>' +
      '</div>';
    document.body.appendChild(picker);
    picker.querySelector('#compApply').addEventListener('click', function () {
      var code = picker.querySelector('#compCode').value;
      var compiled = window.__compileComponentSource(code);
      if (compiled.error) {
        toast('Componente non valido: ' + compiled.error);
        return;
      }
      window.__addComponent(compiled);
      note.components.push(compiled);
      saveNote();
      renderNote(note);
      picker.remove();
      toast('Componente aggiunto');
    });
    picker.querySelector('#compCancel').addEventListener('click', function () { picker.remove(); });
    picker.querySelector('#compClose').addEventListener('click', function () { picker.remove(); });
    // prefill sample
    if (!picker.querySelector('#compCode').value) {
      picker.querySelector('#compCode').value = '{\n  type: "checklist",\n  title: "Compiti di oggi",\n  items: ["Matematica", "Italiano", "Scienze"]\n}';
    }
  }

  newNoteBtn.addEventListener('click', function () {
    createNote();
  });

  // Avvio: mostra la prima nota se esiste
  if (notes.length === 0) {
    createNote();
  } else {
    currentNoteId = notes[0].id;
    renderNoteList();
    renderNote(getNote(currentNoteId));
  }

  // Esposizione per debug
  window.__notes = notes;
  window.__currentNote = getNote(currentNoteId);
  window.__saveNote = saveNote;
  window.__createNote = createNote;

  // Pulsante "Apri SevenNotes" nella home: reindirizza a app.html
  var openBtn = document.getElementById('openBtn');
  if (openBtn) {
    openBtn.addEventListener('click', function () {
      window.location.href = '/app.html';
    });
  }
  var openBtn2 = document.getElementById('openBtn2');
  if (openBtn2) {
    openBtn2.addEventListener('click', function () {
      window.location.href = '/app.html';
    });
  }
})();
