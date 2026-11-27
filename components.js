(function () {
  'use strict';

  // I componenti sono blocchi che si trascinano dentro la nota.
  // Ogni componente ha un tipo (checklist, callout, quote, table, progress, kv) e
  // un set di campi. Il rendering produce HTML.

  var ComponentKinds = {
    checklist: { label: 'Checklist', ico: '☑️', render: renderChecklist },
    callout:   { label: 'Callout',   ico: '💬', render: renderCallout },
    quote:     { label: 'Citazione', ico: '💭', render: renderQuote },
    table:     { label: 'Tabella',   ico: '📊', render: renderTable },
    progress:  { label: 'Progresso', ico: '📈', render: renderProgress },
    kv:        { label: 'Coppie',    ico: '🔗', render: renderKV }
  };

  // Un componente "source" è il codice che l'AI genera (return { ... }).
  // compile(source) -> component (senza runtime EasyLang, ma spec simile).
  function compileComponentSource(source) {
    // In web non abbiamo la VM EasyLang reale per componenti; invece interpretiamo
    // direttamente l'oggetto JSON prodotto da AI (che rispetta lo spec component).
    // Se l'AI restituisce codice JS non parsabile, fallback a parsing JSON.
    var code = source.trim();
    var obj;
    try {
      // supporta `return { ... }` e pure JSON
      var m = code.match(/^\s*return\s*(\{.*\})\s*;?\s*$/s);
      var json = m ? m[1] : code;
      obj = JSON.parse(json);
    } catch (e) {
      return { error: 'Il componente non è un oggetto valido. Controlla parentesi e virgole.' };
    }
    return fromObject(obj);
  }

  function fromObject(obj) {
    var kind = obj.type || 'callout';
    var k = ComponentKinds[kind];
    if (!k) kind = 'callout';
    var title = obj.title || 'Componente';
    if (title.length > 80) title = title.slice(0, 80);
    var items = (obj.items || []).map(function (v) { return (v || '').slice(0, 140); }).slice(0, 30);
    var headers = (obj.headers || []).map(function (v) { return (v || '').slice(0, 40); }).slice(0, 10);
    var rows = (obj.rows || []).map(function (r) {
      if (Array.isArray(r)) return r.map(function (v) { return (v || '').slice(0, 60); }).slice(0, 10);
      return [];
    }).slice(0, 40);
    var value = Math.min(1, Math.max(0, obj.value || 0));
    var label = (obj.label || '').slice(0, 80);
    var text = (obj.text || '').slice(0, 600);
    return {
      id: obj.id || 'c_' + Math.random().toString(36).slice(2, 10),
      kind: kind,
      title: title,
      text: text,
      items: items,
      headers: headers,
      rows: rows,
      value: value,
      label: label,
      checks: items.map(function () { return false; })
    };
  }

  function renderComponent(comp) {
    var k = ComponentKinds[comp.kind];
    if (!k) return '<div class="callout"><b>Componente sconosciuto</b></div>';
    return k.render(comp);
  }

  function renderChecklist(comp) {
    var html = '<div class="components">';
    for (var i = 0; i < comp.items.length; i++) {
      var checked = comp.checks[i] ? 'checked' : '';
      html += '<label class="chip" style="cursor:pointer">' +
        '<input type="checkbox" ' + checked + ' data-index="' + i + '">' +
        '<span>' + escapeHtml(comp.items[i]) + '</span>' +
        '</label>';
    }
    html += '</div>';
    return html;
  }

  function renderCallout(comp) {
    return '<div class="callout"><b>' + escapeHtml(comp.title) + '</b>' +
      (comp.text ? '<br>' + escapeHtml(comp.text) : '') + '</div>';
  }

  function renderQuote(comp) {
    return '<div class="quote"><em>' + escapeHtml(comp.text || '') + '</em></div>';
  }

  function renderTable(comp) {
    var html = '<table style="width:100%;border-collapse:collapse;font-size:14px">';
    if (comp.headers && comp.headers.length) {
      html += '<thead><tr>';
      for (var h = 0; h < comp.headers.length; h++) {
        html += '<th style="text-align:left;padding:6px 10px;border-bottom:1px solid var(--stroke);color:var(--dim)">' + escapeHtml(comp.headers[h]) + '</th>';
      }
      html += '</tr></thead>';
    }
    html += '<tbody>';
    for (var r = 0; r < comp.rows.length; r++) {
      html += '<tr>';
      for (var c = 0; c < comp.rows[r].length; c++) {
        html += '<td style="padding:6px 10px;border-bottom:1px solid rgba(255,255,255,.06);color:var(--text)">' + escapeHtml(comp.rows[r][c] || '') + '</td>';
      }
      html += '</tr>';
    }
    html += '</tbody></table>';
    return html;
  }

  function renderProgress(comp) {
    var pct = Math.round(comp.value * 100);
    return '<div style="display:flex;flex-direction:column;gap:6px">' +
      '<div style="display:flex;justify-content:space-between;font-size:13px;color:var(--dim)">' +
      escapeHtml(comp.title) + ' <span>' + pct + '%</span></div>' +
      '<div class="progress-bar"><div class="fill" style="width:' + pct + '%"></div></div>' +
      '</div>';
  }

  function renderKV(comp) {
    var pairs = [];
    if (comp.label) pairs.push([comp.label, '']);
    for (var k2 in comp) {
      if (typeof comp[k2] === 'string' && k2 !== 'title' && k2 !== 'text' && k2 !== 'label' &&
          k2 !== 'id' && k2 !== 'kind' && k2 !== 'source' && k2 !== 'checks' &&
          k2 !== 'items' && k2 !== 'headers' && k2 !== 'rows' && k2 !== 'value') {
        pairs.push([k2, comp[k2]]);
      }
    }
    var html = '<dl class="kv">';
    for (var i = 0; i < pairs.length; i++) {
      html += '<dt>' + escapeHtml(pairs[i][0]) + '</dt><dd>' + escapeHtml(pairs[i][1]) + '</dd>';
    }
    html += '</dl>';
    return html;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Drag and drop: gli elementi .comp sono trascinabili. In web, il trascinamento
  // serve a mostrare il componente nel contenuto principale (placeholder di trascinamento).
  function enableDrag() {
    var componentsEl = document.getElementById('components');
    if (!componentsEl) return;
    var dragEl = null;
    componentsEl.addEventListener('dragstart', function (e) {
      var comp = e.target.closest('.comp');
      if (!comp) return;
      dragEl = comp;
      comp.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', comp.dataset.id || '');
    });
    componentsEl.addEventListener('dragend', function (e) {
      if (dragEl) dragEl.classList.remove('dragging');
      dragEl = null;
    });
    var content = document.getElementById('editorContent');
    if (content) {
      content.addEventListener('dragover', function (e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        content.style.outline = '2px dashed var(--violet)';
      });
      content.addEventListener('dragleave', function () {
        content.style.outline = 'none';
      });
      content.addEventListener('drop', function (e) {
        e.preventDefault();
        content.style.outline = 'none';
        var id = e.dataTransfer.getData('text/plain');
        if (!id) return;
        var comp = findComponentById(id);
        if (comp) addComponentToNote(comp);
      });
    }
  }

  function findComponentById(id) {
    var arr = window.__components || [];
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].id === id) return arr[i];
    }
    return null;
  }

  function addComponentToNote(comp) {
    var note = window.__currentNote;
    if (!note) return;
    if (!note.components) note.components = [];
    if (!note.components.some(function (c) { return c.id === comp.id; })) {
      note.components.push(comp);
      saveNote();
      renderNote(note);
    }
  }

  // Esposizione
  window.__components = window.__components || [];
  window.__addComponent = function (comp) {
    window.__components.push(comp);
    var el = document.getElementById('components');
    if (el) {
      var opt = document.createElement('div');
      opt.className = 'comp';
      opt.draggable = true;
      opt.dataset.id = comp.id;
      opt.innerHTML = '<span class="ico">' + (ComponentKinds[comp.kind] ? ComponentKinds[comp.kind].ico : '🧩') + '</span> ' + escapeHtml(comp.title);
      el.appendChild(opt);
    }
  };

  window.__renderComponent = renderComponent;
  window.__compileComponentSource = compileComponentSource;
  window.__enableDrag = enableDrag;
})();
