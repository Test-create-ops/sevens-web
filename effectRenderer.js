(function () {
  'use strict';

  // Effetti come quelli dell'app: ogni effetto ha uno spec (EffectSpec) e il renderer
  // disegna il background animato su un canvas.
  var bgRoot = document.getElementById('bgRoot');
  var canvas, ctx, tick;

  function createCanvas() {
    var c = document.createElement('canvas');
    bgRoot.appendChild(c);
    canvas = c;
    ctx = c.getContext('2d');
    return c;
  }

  function resize() {
    if (!canvas) return;
    var rect = bgRoot.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
  }

  window.addEventListener('resize', resize);

  function hexToRgb(hex) {
    hex = hex.replace('#', '');
    var n = parseInt(hex, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function lerpColor(a, b, t) {
    return {
      r: a.r + (b.r - a.r) * t,
      g: a.g + (b.g - a.g) * t,
      b: a.b + (b.b - a.b) * t
    };
  }

  function colorStr(c) { return 'rgb(' + Math.round(c.r) + ',' + Math.round(c.g) + ',' + Math.round(c.b) + ')'; }

  function pseudoRandom(i, salt) {
    var v = Math.sin(i * 12.9898 + salt) * 43758.5453;
    return v - Math.floor(v);
  }

  // Effetti: nostri sono quei background dichiarativi.
  // spec: { background, accent, secondary, density, glow, motion, fontScale }
  // motion: 'none' | 'slow' | 'normal'
  // background: 'void' | 'aurora' | 'stars' | 'grid' | 'sunset' | 'ocean'
  function drawVoid(accent, glow) {
    var a = hexToRgb(accent);
    var g = ctx.createRadialGradient(canvas.width * 0.8, canvas.height * 0.1, 10, canvas.width * 0.8, canvas.height * 0.1, 640);
    g.addColorStop(0, colorStr({ r: a.r, g: a.g, b: a.b, a: 0.22 }));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawAurora(accent, secondary, glow, t) {
    var a = hexToRgb(accent);
    var s = hexToRgb(secondary);
    var blobs = [
      { c: a, x: 0.3 + 0.08 * Math.sin(t * 0.3), y: 0.25, r: 0.55 },
      { c: s, x: 0.7 + 0.06 * Math.cos(t * 0.24), y: 0.7, r: 0.45 }
    ];
    for (var i = 0; i < blobs.length; i++) {
      var blob = blobs[i];
      var cx = canvas.width * blob.x;
      var cy = canvas.height * blob.y;
      var w = canvas.width * blob.r;
      var h = canvas.height * blob.r;
      var grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) / 2);
      var opacity = 0.20 * (0.6 + glow * 0.6);
      grad.addColorStop(0, colorStr({ r: blob.c.r, g: blob.c.g, b: blob.c.b, a: opacity }));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.filter = 'blur(22px)';
  }

  function drawStars(accent, secondary, density, glow, t, animated) {
    var a = hexToRgb(accent);
    var s = hexToRgb(secondary);
    var count = Math.floor(16 + density * 90);
    for (var i = 0; i < count; i++) {
      var rx = pseudoRandom(i, 1.7);
      var ry = pseudoRandom(i, 9.2);
      var drift = animated ? Math.sin(t * 0.25 + i) * 6 : 0;
      var radius = 0.6 + pseudoRandom(i, 4.4) * 1.7;
      var x = rx * canvas.width;
      var y = ry * canvas.height + drift;
      var color = i % 3 === 0 ? s : a;
      var opacity = 0.25 + pseudoRandom(i, 7.7) * 0.55;
      ctx.fillStyle = colorStr({ r: color.r, g: color.g, b: color.b, a: opacity });
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.filter = 'none';
  }

  function drawGrid(accent, density) {
    var a = hexToRgb(accent);
    var step = 38;
    ctx.strokeStyle = colorStr({ r: a.r, g: a.g, b: a.b, a: 0.10 + density * 0.10 });
    ctx.lineWidth = 0.7;
    for (var x = 0; x < canvas.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (var y = 0; y < canvas.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
    ctx.filter = 'none';
    // mask gradiente
    var mask = ctx.createLinearGradient(0, 0, 0, canvas.height);
    mask.addColorStop(0, 'rgba(255,255,255,1)');
    mask.addColorStop(1, 'rgba(255,255,255,0.15)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawSunset(accent, secondary) {
    var a = hexToRgb(accent);
    var s = hexToRgb(secondary);
    var g = ctx.createLinearGradient(0, canvas.height, 0, 0);
    g.addColorStop(0, colorStr({ r: a.r, g: a.g, b: a.b, a: 0.34 }));
    g.addColorStop(0.5, colorStr({ r: s.r, g: s.g, b: s.b, a: 0.16 }));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawOcean(accent, secondary) {
    var a = hexToRgb(accent);
    var s = hexToRgb(secondary);
    var g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    g.addColorStop(0, colorStr({ r: s.r, g: s.g, b: s.b, a: 0.30 }));
    g.addColorStop(0.5, colorStr({ r: a.r, g: a.g, b: a.b, a: 0.18 }));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawGlow(accent, glow) {
    if (glow < 0.02) return;
    var a = hexToRgb(accent);
    var g = ctx.createRadialGradient(canvas.width * 0.75, canvas.height * 0.05, 4, canvas.width * 0.75, canvas.height * 0.05, 520);
    var op = 0.30 * glow;
    g.addColorStop(0, colorStr({ r: a.r, g: a.g, b: a.b, a: op }));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.globalCompositeOperation = 'screen';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawBase(accent, secondary) {
    var a = hexToRgb(accent);
    var s = hexToRgb(secondary);
    var g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    g.addColorStop(0, colorStr({ r: a.r, g: a.g, b: a.b, a: 0.10 }));
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(1, colorStr({ r: s.r, g: s.g, b: s.b, a: 0.08 }));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Crea un mini canvas di previsualizzazione (effetto) per la sidebar dei componenti
  function previewEffect(spec, container, width, height) {
    width = width || 120;
    height = height || 120;
    var c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    container.appendChild(c);
    var x = c.getContext('2d');
    // copia della logica di drawing rimpicciolita
    var accent = hexToRgb(spec.accent);
    var secondary = hexToRgb(spec.secondary);
    var bg = spec.background;
    x.fillStyle = '#0d0b16';
    x.fillRect(0, 0, width, height);
    // base
    var g = x.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, 'rgba(' + accent.r + ',' + accent.g + ',' + accent.b + ',0.10)');
    g.addColorStop(1, 'rgba(' + secondary.r + ',' + secondary.g + ',' + secondary.b + ',0.08)');
    x.fillStyle = g;
    x.fillRect(0, 0, width, height);
    if (bg === 'aurora') {
      var t = Date.now() * 0.001;
      var blobs = [
        { c: accent, x: 0.3 + 0.08 * Math.sin(t * 0.3), y: 0.25, r: 0.55 },
        { c: secondary, x: 0.7 + 0.06 * Math.cos(t * 0.24), y: 0.7, r: 0.45 }
      ];
      for (var i = 0; i < blobs.length; i++) {
        var blob = blobs[i];
        var cx = width * blob.x;
        var cy = height * blob.y;
        var w = width * blob.r;
        var h = height * blob.r;
        var grad = x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) / 2);
        grad.addColorStop(0, 'rgba(' + blob.c.r + ',' + blob.c.g + ',' + blob.c.b + ',0.20)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = grad;
        x.beginPath();
        x.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
        x.fill();
      }
      x.filter = 'blur(6px)';
    }
    if (bg === 'stars') {
      var count = Math.floor(6 + spec.density * 20);
      for (var i = 0; i < count; i++) {
        var rx = pseudoRandom(i, 1.7);
        var ry = pseudoRandom(i, 9.2);
        var radius = 0.6 + pseudoRandom(i, 4.4) * 1.7;
        var color = i % 3 === 0 ? secondary : accent;
        x.fillStyle = 'rgba(' + color.r + ',' + color.g + ',' + color.b + ',0.5)';
        x.beginPath();
        x.ellipse(rx * width, ry * height, radius, radius, 0, 0, Math.PI * 2);
        x.fill();
      }
      x.filter = 'none';
    }
    if (bg === 'grid') {
      var step = 10;
      x.strokeStyle = 'rgba(' + accent.r + ',' + accent.g + ',' + accent.b + ',0.2)';
      x.lineWidth = 0.5;
      for (var x0 = 0; x0 < width; x0 += step) {
        x.beginPath();
        x.moveTo(x0, 0);
        x.lineTo(x0, height);
        x.stroke();
      }
      for (var y0 = 0; y0 < height; y0 += step) {
        x.beginPath();
        x.moveTo(0, y0);
        x.lineTo(width, y0);
        x.stroke();
      }
    }
    if (bg === 'sunset') {
      var g2 = x.createLinearGradient(0, height, 0, 0);
      g2.addColorStop(0, 'rgba(' + accent.r + ',' + accent.g + ',' + accent.b + ',0.3)');
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g2;
      x.fillRect(0, 0, width, height);
    }
    if (bg === 'ocean') {
      var g3 = x.createLinearGradient(0, 0, width, height);
      g3.addColorStop(0, 'rgba(' + secondary.r + ',' + secondary.g + ',' + secondary.b + ',0.30)');
      g3.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g3;
      x.fillRect(0, 0, width, height);
    }
    if (spec.glow > 0.02) {
      var g4 = x.createRadialGradient(width * 0.75, height * 0.05, 2, width * 0.75, height * 0.05, 40);
      g4.addColorStop(0, 'rgba(' + accent.r + ',' + accent.g + ',' + accent.b + ',' + (0.30 * spec.glow) + ')');
      g4.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g4;
      x.globalCompositeOperation = 'screen';
      x.fillRect(0, 0, width, height);
      x.globalCompositeOperation = 'source-over';
    }
    return c;
  }

  // Effetti anmation loop: attiva/disattiva in base a motion
  var currentSpec = null;
  function startAnimation(spec) {
    if (!canvas) createCanvas();
    currentSpec = spec;
    if (tick) return;
    var motion = spec && spec.motion !== 'none' ? spec.motion : 'none';
    var interval = motion === 'normal' ? 1000 / 12 : motion === 'slow' ? 1000 / 8 : 1000 / 24;
    var running = !!motion;
    if (!running) {
      drawStatic(spec);
      return;
    }
    var last = Date.now();
    function frame() {
      if (!currentSpec || !running) { tick = null; return; }
      var now = Date.now();
      var dt = (now - last) / 1000;
      last = now;
      t = t + dt;
      drawAll(currentSpec, t);
      tick = requestAnimationFrame(frame);
    }
    var t = 0;
    tick = requestAnimationFrame(frame);
  }

  function drawStatic(spec) {
    if (!canvas) createCanvas();
    drawAll(spec, 0);
  }

  function drawAll(spec, t) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBase(spec.accent, spec.secondary);
    switch (spec.background) {
      case 'void': drawVoid(spec.accent, spec.glow); break;
      case 'aurora': drawAurora(spec.accent, spec.secondary, spec.glow, t); break;
      case 'stars': drawStars(spec.accent, spec.secondary, spec.density, spec.glow, t, spec.motion !== 'none'); break;
      case 'grid': drawGrid(spec.accent, spec.density); break;
      case 'sunset': drawSunset(spec.accent, spec.secondary); break;
      case 'ocean': drawOcean(spec.accent, spec.secondary); break;
    }
    drawGlow(spec.accent, spec.glow);
  }

  function stopAnimation() {
    if (tick) {
      cancelAnimationFrame(tick);
      tick = null;
    }
  }

  // Esposizione pubblica
  window.__effectRenderer = {
    setSpec: function (spec) {
      stopAnimation();
      startAnimation(spec);
    },
    preview: previewEffect,
    resize: resize
  };

  // Inizializza
  createCanvas();
  resize();
  // se c'è uno spec da URL o altro, applicalo; altrimenti void statico
  var initial = window.__initialEffect;
  if (initial) {
    window.__effectRenderer.setSpec(initial);
  } else {
    var voidSpec = { background: 'void', accent: '#9B6BFF', secondary: '#4DE1FF', density: 0.5, glow: 0.5, motion: 'none' };
    window.__effectRenderer.setSpec(voidSpec);
  }
})();
