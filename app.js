(function () {
  'use strict';

  // In questa pagina web, "Apri SevenNotes" apre la finestra dell'app nella stessa pagina.
  // Per il momento, il pulsante mostra il checklist/effetti/componenti già provati.
  var openBtn = document.getElementById('openBtn');
  if (openBtn) openBtn.addEventListener('click', function () {
    openApp();
  });
  var openBtn2 = document.getElementById('openBtn2');
  if (openBtn2) openBtn2.addEventListener('click', function () {
    openApp();
  });

  function openApp() {
    var host = window.location.hostname;
    var url = window.location.protocol + '//' + host + '/app.html';
    window.location.href = url;
  }

  // mostra l'integrità dello zip se presente
  try {
    fetch('docs/download/SevenNotes-macOS.zip.sha256')
      .then(function (r) { return r.ok ? r.text() : Promise.reject(); })
      .then(function (t) {
        var el = document.getElementById('sha');
        if (el) { el.textContent = 'SHA-256: ' + t.trim() + ' (integrità del download, non firma)'; }
      })
      .catch(function () {
        var el = document.getElementById('sha');
        if (el) { el.textContent = 'SHA-256: non disponibile (file .sha256 non presente)'; }
      });
  } catch (e) { /* non bloccare */ }
})();
