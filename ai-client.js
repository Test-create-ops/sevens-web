(function () {
  'use strict';

  // Il servizio AI è un Worker separato (KeyService). La chiave Groq non passa mai per la pagina.
  // Configurazione copiata da AIConfig.swift — solo endpoint pubblico + token client.
  var ENDPOINT = 'https://easynote7-key-service-zdpxaf-preview.freebuff.site/v1/ai';
  var CLIENT_TOKEN = 'en7_live_5b8d2f7a1c9e4b60a3d8f2c7e1b9a4d6';
  var MODEL = 'openai/gpt-oss-120b';

  // Override per sviluppo locale se c'è un server proxy
  if (window.EASYNOTE_AI_ENDPOINT) ENDPOINT = window.EASYNOTE_AI_ENDPOINT;
  if (window.EASYNOTE_CLIENT_TOKEN) CLIENT_TOKEN = window.EASYNOTE_CLIENT_TOKEN;

  // Promesse-based
  function complete(system, user) {
    return new Promise(function (resolve, reject) {
      if (!CLIENT_TOKEN) {
        reject(new Error('Servizio AI non configurato.'));
        return;
      }
      var body = JSON.stringify({
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ],
        model: MODEL
      });
      var req = new XMLHttpRequest();
      req.open('POST', ENDPOINT, true);
      req.setRequestHeader('Content-Type', 'application/json');
      req.setRequestHeader('x-easynote-client', CLIENT_TOKEN);
      req.timeout = 60000;
      req.onload = function () {
        if (req.status >= 200 && req.status < 300) {
          try {
            var data = JSON.parse(req.responseText);
            var text = (data.text || '').trim();
            if (!text) { reject(new Error('L AI non ha risposto.')); return; }
            resolve(text);
          } catch (e) {
            reject(new Error('Risposta non parsabile.'));
          }
        } else {
          var msg = 'Servizio AI non disponibile (HTTP ' + req.status + ')';
          reject(new Error(msg));
        }
      };
      req.onerror = function () { reject(new Error('Connessione non disponibile.')); };
      req.ontimeout = function () { reject(new Error('Il servizio AI ha impiegato troppo tempo.')); };
      req.send(body);
    });
  }

  // Prompts per le varie azioni (speche dall'app Swift)
  var AIAction = {
    summary: {
      title: 'Riassumi',
      system: "Sei l'assistente di SevenNotes, un blocco note per ragazzi. Rispondi sempre in italiano semplice e chiaro. Non usare titoli Markdown, non inventare fatti e non aggiungere frasi introduttive come \"Ecco il riassunto\". Restituisci solo il testo richiesto.",
      instruction: "Riassumi la nota in massimo 4 righe, con parole semplici. Restituisci solo il riassunto."
    },
    improve: {
      title: 'Migliora',
      system: AIAction.summary.system,
      instruction: "Riscrivi la nota in modo più chiaro e ordinato, senza cambiare il significato e senza aggiungere informazioni nuove. Restituisci solo il testo riscritto."
    },
    fix: {
      title: 'Correggi',
      system: AIAction.summary.system,
      instruction: "Correggi solo ortografia, grammatica e punteggiatura, senza cambiare lo stile. Restituisci solo il testo corretto."
    },
    continueIdea: {
      title: 'Continua',
      system: AIAction.summary.system,
      instruction: "Continua la nota con 3-5 frasi nuove e coerenti con quello che c'è già scritto. Restituisci solo le frasi nuove."
    },
    custom: {
      title: 'La tua richiesta',
      system: AIAction.summary.system,
      instruction: ''
    }
  };

  // Richiesta generica: passa la nota (max 8000 car.) e l'azione.
  function ask(note, action) {
    var content = (note.body || '').trim();
    if (!content) return Promise.reject(new Error('Scrivi qualcosa nella nota prima di chiedere all\'AI.'));
    var system = action.system || AIAction.summary.system;
    var instruction = action.instruction || AIAction.summary.instruction;
    var user = instruction + '\n\nNota da leggere:\n---\n' + content.slice(0, 8000) + '\n---';
    return complete(system, user);
  }

  // Effetti: l'AI scrive codice EffectSpec/Component in EasyLang; qui usiamo prompts simili.
  function effectCodeFor(description) {
    var system = [
      "Scrivi SOLO una istruzione `return { ... };` in un oggetto JavaScript (non una stringa).",
      "L'oggetto deve avere: name (testo, max 40), summary (testo), accent e secondary (#RRGGBB),",
      "background (una tra: void, aurora, stars, grid, sunset, ocean),",
      "density (numero 0-1), fontScale (0.85-1.4), glow (0-1), motion (una tra: none, slow, normal).",
      "Sono permessi: numeri, testi, oggetti, array, + - * / %, parentesi.",
      "Math.sin, Math.cos, Math.sqrt, Math.abs, Math.round, Math.min, Math.max, Math.PI.",
      "NON sono permessi: variabili, funzioni, cicli, template string, virgole finali.",
      "Rispondi con un oggetto JS valido, senza markdown e senza spiegazioni."
    ].join('\n');
    var user = 'Descrizione dell\'effetto: ' + description;
    return complete(system, user).then(function (raw) {
      try {
        var m = raw.match(/^\s*return\s*(\{.*\})\s*;?\s*$/s);
        var json = m ? m[1] : raw;
        var obj = JSON.parse(json);
        return obj;
      } catch (e) {
        throw new Error('L\'effetto restituito non è un oggetto valido.');
      }
    });
  }

  function componentCodeFor(description) {
    var system = [
      "Scrivi SOLO un oggetto JavaScript `return { ... };`.",
      "L'oggetto deve avere: type (una tra: checklist, callout, quote, table, progress, kv) e title (testo, max 80).",
      "Altri campi possibili: text (testo), items (array di testi), headers (array di testi),",
      "rows (array di array di testi), value (numero 0-1), label (testo).",
      "Sono permessi: numeri, testi, oggetti, array, + - * / %, parentesi.",
      "Math.sin, Math.cos, Math.sqrt, Math.abs, Math.round, Math.min, Math.max, Math.PI.",
      "NON sono permessi: variabili, funzioni, cicli, template string, virgole finali.",
      "Rispondi con un oggetto JS valido, senza markdown e senza spiegazioni."
    ].join('\n');
    var user = 'Componente richiesto: ' + description;
    return complete(system, user).then(function (raw) {
      try {
        var m = raw.match(/^\s*return\s*(\{.*\})\s*;?\s*$/s);
        var json = m ? m[1] : raw;
        var obj = JSON.parse(json);
        return obj;
      } catch (e) {
        throw new Error('Il componente restituito non è un oggetto valido.');
      }
    });
  }

  // Esposizione
  window.__aiClient = {
    ask: ask,
    action: AIAction,
    effectCodeFor: effectCodeFor,
    componentCodeFor: componentCodeFor,
    endpoint: ENDPOINT,
    clientToken: CLIENT_TOKEN,
    model: MODEL
  };

  // Se vuoi testare localmente senza servizio, forza stub:
  if (window.__stubAI) {
    window.__aiClient.complete = function () {
      return Promise.resolve('(AI stub) Risposta di prova.');
    };
    window.__aiClient.effectCodeFor = function () {
      return Promise.resolve({ name: 'Stato', summary: 'Un effetto di prova', accent: '#9B6BFF', secondary: '#4DE1FF', background: 'stars', density: 0.5, fontScale: 1, glow: 0.5, motion: 'slow' });
    };
    window.__aiClient.componentCodeFor = function () {
      return Promise.resolve({ type: 'checklist', title: 'Checklist di prova', items: ['Uno', 'Due'] });
    };
  }
})();
