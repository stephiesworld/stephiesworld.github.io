// Shared night map for the city pages. Each page calls cityMap({...}) with its places.
//
// config: {
//   tz, bearing, home: { center, zoom, pitch }, bounds,
//   groups: [{ id, label, big, labels: 'always'|'hover', tagsLabel }],
//   places: [{ id, group, name, lngLat, address, category, role, years, copy, did: [], tags: [], links: [{ href, label }], route }]
// }
// Deep links: page.html#guide opens a tab, page.html#placeid opens a place.
function cityMap(cfg) {
  var mobile = window.innerWidth <= 760;
  var PAD = mobile ? { top: 150, bottom: 190, left: 0, right: 0 } : { top: 60, bottom: 0, left: Math.round(innerWidth * .36), right: 0 };
  var PAD_CARD = mobile ? { top: 190, bottom: 440, left: 0, right: 0 } : { top: 60, bottom: 0, left: Math.round(innerWidth * .3), right: 430 };
  var HOME = Object.assign({ bearing: cfg.bearing || 0, padding: PAD }, cfg.home);
  if (mobile) HOME.zoom -= 0.8;

  // ─── Dusk style over OpenFreeMap vector tiles ───
  var roadMajor = ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]];
  var roadMinor = ['in', ['get', 'class'], ['literal', ['tertiary', 'minor', 'service']]];
  var name = ['coalesce', ['get', 'name:en'], ['get', 'name']];
  var STYLE = {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    // Keep the light neutral: MapLibre adds (1 - light colour) as ambient, so a red light turns roofs teal
    light: { anchor: 'viewport', color: '#ffffff', intensity: 0.2, position: [1.4, 210, 35] },
    sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#1a2036' } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#0f1226' } },
      { id: 'shore-glow', type: 'line', source: 'omt', 'source-layer': 'water',
        paint: { 'line-color': '#ffb15c', 'line-opacity': 0.18, 'line-blur': 4, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2, 16, 8] } },
      { id: 'shore', type: 'line', source: 'omt', 'source-layer': 'water',
        paint: { 'line-color': '#ffb15c', 'line-opacity': 0.4, 'line-width': 0.6 } },
      { id: 'road-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: roadMinor,
        paint: { 'line-color': '#4a4f80', 'line-opacity': 0.6, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.3, 16, 1.6] } },
      { id: 'road-major-glow', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: roadMajor,
        paint: { 'line-color': '#ff7a92', 'line-opacity': 0.12, 'line-blur': 5, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 3, 16, 14] } },
      { id: 'road-major', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: roadMajor,
        paint: { 'line-color': '#e889a8', 'line-opacity': 0.55, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.4, 16, 1.6] } },
      { id: 'buildings', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 12,
        paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0], 0, '#1d2140', 80, '#252a50', 250, '#30366a'],
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 0],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.92
        } },
      { id: 'water-name', type: 'symbol', source: 'omt', 'source-layer': 'water_name',
        filter: ['in', ['get', 'class'], ['literal', ['river', 'bay', 'strait', 'sea', 'ocean']]],
        layout: { 'text-field': name, 'text-font': ['Noto Sans Italic'], 'text-size': 14, 'text-letter-spacing': 0.04 },
        paint: { 'text-color': 'rgba(255,177,92,0.35)' } },
      { id: 'hood', type: 'symbol', source: 'omt', 'source-layer': 'place',
        filter: ['in', ['get', 'class'], ['literal', ['neighbourhood', 'suburb', 'quarter']]],
        layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-letter-spacing': 0.02 },
        paint: { 'text-color': 'rgba(239,228,214,0.22)', 'text-halo-color': '#161a2e', 'text-halo-width': 1.2 } }
    ]
  };

  var map = new maplibregl.Map({
    container: 'map',
    style: STYLE,
    center: HOME.center, zoom: HOME.zoom - 1.2, pitch: 20, bearing: HOME.bearing - 20,
    attributionControl: false,
    maxBounds: cfg.bounds
  });

  var groups = {};
  cfg.groups.forEach(function (g) { groups[g.id] = g; });
  var byId = {};
  cfg.places.forEach(function (p) { byId[p.id] = p; });

  // ─── The wall changes with the sun, so the ink does too ───
  var INK = function (night) { return night ? {
    park: ['#8fb39a', .07], water: ['#7a86d8', .13], shore: ['#ffb15c', .55], glow: ['#ffb15c', .16], minor: ['#fbe9dc', .2], major: ['#ff9db0', .75], mglow: ['#ff7a92', .16],
    roof: ['#2b2650', '#3a3468', '#4c4484'], roofO: .6, text: '#fbe9dc', halo: '#1b1733', route: '#ffb15c'
  } : {
    park: ['#5f6b34', .2], water: ['#34566b', .3], shore: ['#260f1b', .5], glow: ['#34566b', .1], minor: ['#260f1b', .22], major: ['#260f1b', .62], mglow: ['#260f1b', .04],
    roof: ['#d3a78b', '#c08d72', '#a8745c'], roofO: .5, text: '#260f1b', halo: '#d7ab92', route: '#9c2f1f'
  } };
  function ink() {
    var k = INK(document.documentElement.classList.contains('night')), P = function (l, o) { if (map.getLayer(l)) for (var p in o) map.setPaintProperty(l, p, o[p]); };
    P('park', { 'fill-color': k.park[0], 'fill-opacity': k.park[1] });
    P('water', { 'fill-color': k.water[0], 'fill-opacity': k.water[1] });
    P('shore', { 'line-color': k.shore[0], 'line-opacity': k.shore[1], 'line-width': 1 });
    P('shore-glow', { 'line-color': k.glow[0], 'line-opacity': k.glow[1] });
    P('road-minor', { 'line-color': k.minor[0], 'line-opacity': k.minor[1] });
    P('road-major', { 'line-color': k.major[0], 'line-opacity': k.major[1] });
    P('road-major-glow', { 'line-color': k.mglow[0], 'line-opacity': k.mglow[1] });
    P('buildings', { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0], 0, k.roof[0], 80, k.roof[1], 250, k.roof[2]], 'fill-extrusion-opacity': k.roofO });
    ['water-name', 'hood'].forEach(function (l) { P(l, { 'text-opacity': .72, 'text-color': k.text, 'text-halo-color': k.halo, 'text-halo-width': 1.6 }); });
    cfg.places.forEach(function (p) { P('route-' + p.id, { 'line-color': k.route, 'line-opacity': 1, 'line-width': 3 }); P('route-glow-' + p.id, { 'line-color': k.route, 'line-opacity': .2 }); });
  }
  new MutationObserver(ink).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  map.on('load', function () {
    setTimeout(ink);
    document.getElementById('map').classList.add('ready');
    map.flyTo(Object.assign({ duration: 4200, essential: false }, HOME));

    // Routes (runs), lit like a strip of sodium lamps
    cfg.places.filter(function (p) { return p.route; }).forEach(function (p) {
      map.addSource('route-' + p.id, { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: p.route } } });
      map.addLayer({ id: 'route-glow-' + p.id, type: 'line', source: 'route-' + p.id, layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffb15c', 'line-opacity': 0.3, 'line-blur': 6, 'line-width': 10 } });
      map.addLayer({ id: 'route-' + p.id, type: 'line', source: 'route-' + p.id, layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffb15c', 'line-opacity': 0.75, 'line-width': 1.4, 'line-dasharray': [2, 2] } });
    });
  });

  // ─── Markers ───
  var markers = {};
  cfg.places.forEach(function (p) {
    if (!p.lngLat) return;
    var g = groups[p.group];
    var el = document.createElement('div');
    el.className = 'mk g-' + p.group + (g.big ? ' big' : '');
    el.innerHTML = '<span class="mk-dot"></span><span class="mk-label">' + p.name + '</span>';
    el.addEventListener('click', function (e) { e.stopPropagation(); select(p.id); });
    markers[p.id] = { el: el, place: p, marker: new maplibregl.Marker({ element: el }).setLngLat(p.lngLat).addTo(map) };
  });

  // ─── Tabs & list ───
  var tabsEl = document.getElementById('tabs');
  var listEl = document.getElementById('list');
  var activeGroup = null;

  if (cfg.groups.length > 1) {
    cfg.groups.forEach(function (g) {
      var b = document.createElement('button');
      b.className = 'tab hud g-' + g.id;
      b.dataset.group = g.id;
      b.innerHTML = '<span class="dot"></span>' + g.label;
      b.addEventListener('click', function () { showGroup(g.id); });
      tabsEl.appendChild(b);
    });
  } else {
    tabsEl.style.display = 'none';
  }

  function showGroup(id) {
    activeGroup = id;
    var g = groups[id];
    tabsEl.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('active', t.dataset.group === id); });
    listEl.className = 'list g-' + id;
    listEl.innerHTML = '';
    var n = 0, lastCat = null;
    cfg.places.filter(function (p) { return p.group === id; }).forEach(function (p) {
      if (p.category && p.category !== lastCat) {
        lastCat = p.category;
        var c = document.createElement('p');
        c.className = 'list-cat hud';
        c.textContent = p.category;
        listEl.appendChild(c);
      }
      var b = document.createElement('button');
      b.className = 'item' + (g.compact ? ' compact' : '') + (p.id === current ? ' active' : '');
      b.dataset.id = p.id;
      b.innerHTML = (g.compact ? '' : '<span class="n">' + String(++n).padStart(2, '0') + '</span>') +
        '<span>' + p.name + '</span>' + (p.years ? '<span class="yr">' + p.years.split(/\s*[–-]\s*/)[0] + '</span>' : '');
      b.addEventListener('click', function () { select(p.id); });
      listEl.appendChild(b);
    });
    listEl.scrollTop = 0;
    listEl.scrollLeft = 0;
    paintMarkers();
  }

  function paintMarkers() {
    Object.keys(markers).forEach(function (k) {
      var m = markers[k], g = groups[m.place.group];
      var inGroup = m.place.group === activeGroup;
      m.el.classList.toggle('muted', !inGroup && !current);
      m.el.classList.toggle('show-label', inGroup && g.labels === 'always' && !current);
      m.el.classList.toggle('active', k === current);
      m.el.classList.toggle('dim', !!current && k !== current);
      m.el.style.zIndex = k === current ? 3 : inGroup ? 2 : 1;
    });
    placeLabels();
  }

  // Labels that would cover a neighbour try the other side of their dot, then wait for a hover
  function placeLabels() {
    var ids = Object.keys(markers).filter(function (k) { return markers[k].el.classList.contains('show-label'); });
    var dots = ids.map(function (k) { return markers[k].el.querySelector('.mk-dot').getBoundingClientRect(); });
    var taken = [];
    var hits = function (a, b) { return a.left < b.right + 4 && a.right > b.left - 4 && a.top < b.bottom + 2 && a.bottom > b.top - 2; };
    ids.forEach(function (k, i) {
      var el = markers[k].el, label = el.querySelector('.mk-label');
      el.classList.remove('crowded', 'left');
      var fits = function () {
        var r = label.getBoundingClientRect();
        return r.left > 4 && r.right < window.innerWidth - 4 && !taken.some(function (t) { return hits(r, t); }) && !dots.some(function (d, j) { return j !== i && hits(r, d); }) && r;
      };
      var r = fits();
      if (!r) { el.classList.add('left'); r = fits(); }
      if (r) taken.push(r);
      else { el.classList.remove('left'); el.classList.add('crowded'); }
    });
  }
  map.on('moveend', placeLabels);

  // ─── Detail card ───
  var card = document.getElementById('card');
  var current = null;

  function $(id) { return document.getElementById(id); }
  function show(el, html) { el.innerHTML = html || ''; el.style.display = html ? '' : 'none'; }

  function select(id) {
    var p = byId[id], g = groups[p.group];
    current = id;
    if (activeGroup !== p.group) showGroup(p.group);
    listEl.querySelectorAll('.item').forEach(function (b) { b.classList.toggle('active', b.dataset.id === id); });
    var activeItem = listEl.querySelector('.item.active');
    if (activeItem) activeItem.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    paintMarkers();

    card.className = 'card open g-' + p.group;
    $('cKicker').innerHTML = p.category || g.label;
    $('cName').innerHTML = p.name;
    show($('cRole'), [p.role, p.years].filter(Boolean).join('<br>'));
    show($('cAddr'), [p.address, p.note].filter(Boolean).join('<br>'));
    show($('cCopy'), p.copy);
    show($('cDid'), (p.did || []).map(function (d) { return '<li>' + d + '</li>'; }).join(''));
    var tags = p.tags || [];
    $('cTagsLabel').style.display = tags.length && g.tagsLabel ? '' : 'none';
    $('cTagsLabel').textContent = g.tagsLabel || '';
    $('cTags').innerHTML = tags.map(function (t) { return '<span class="tag">' + t + '</span>'; }).join('');
    if ($('cLinks')) show($('cLinks'), (p.links || []).map(function (l) { return '<a href="' + l.href + '">' + l.label + '</a>'; }).join(''));
    card.scrollTop = 0;

    if (p.lngLat) {
      map.flyTo({
        center: p.lngLat, zoom: p.zoom || (p.route ? 13.8 : 15.2), pitch: 56, bearing: HOME.bearing + 12,
        padding: PAD_CARD, duration: 2400, essential: false
      });
    }
    history.replaceState(null, '', '#' + id);
  }

  function deselect() {
    if (!current) return;
    current = null;
    card.classList.remove('open');
    listEl.querySelectorAll('.item').forEach(function (b) { b.classList.remove('active'); });
    paintMarkers();
    map.flyTo(Object.assign({ duration: 2400, essential: false }, HOME));
    history.replaceState(null, '', '#' + activeGroup);
  }

  $('cardClose').addEventListener('click', deselect);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') deselect(); });
  map.on('click', deselect);

  // ─── Start ───
  var hash = location.hash.slice(1);
  showGroup(groups[hash] ? hash : byId[hash] ? byId[hash].group : cfg.groups[0].id);
  if (byId[hash]) map.once('load', function () { setTimeout(function () { select(hash); }, 4300); });

  if ($('clock')) {
  }

  // ─── Real weather: the sky over the map matches the city right now ───
  // Open-Meteo is free and keyless. Until it answers (or if it can't), the page keeps its usual light rain.
  var SKY = {
    0: ['clear', 'none', 0], 1: ['mostly clear', 'none', 0], 2: ['partly cloudy', 'none', 0], 3: ['overcast', 'none', 0],
    45: ['fog', 'fog', 0], 48: ['fog', 'fog', 0],
    51: ['light drizzle', 'rain', 0.3], 53: ['drizzle', 'rain', 0.5], 55: ['heavy drizzle', 'rain', 0.7],
    56: ['freezing drizzle', 'rain', 0.5], 57: ['freezing drizzle', 'rain', 0.7],
    61: ['light rain', 'rain', 0.6], 63: ['rain', 'rain', 1.0], 65: ['heavy rain', 'rain', 1.6],
    66: ['freezing rain', 'rain', 0.9], 67: ['freezing rain', 'rain', 1.4],
    71: ['light snow', 'snow', 0.6], 73: ['snow', 'snow', 1.0], 75: ['heavy snow', 'snow', 1.6], 77: ['snow grains', 'snow', 0.6],
    80: ['showers', 'rain', 0.8], 81: ['heavy showers', 'rain', 1.3], 82: ['downpour', 'rain', 1.9],
    85: ['snow showers', 'snow', 0.8], 86: ['heavy snow showers', 'snow', 1.4],
    95: ['thunderstorm', 'storm', 1.6], 96: ['thunderstorm', 'storm', 1.6], 99: ['thunderstorm', 'storm', 1.8]
  };
  var fahrenheit = /^America\//.test(cfg.tz);
  var wxEl = null;
  if ($('clock')) {
    wxEl = $('clock');
  }
  var lightning = null;

  function applySky(code, temp, isDay) {
    var sky = SKY[code] || ['', 'none', 0];
    var label = code === 0 && !isDay ? 'clear night' : sky[0];
    var ctl = window.sky;
    document.body.dataset.sky = sky[1];
    if (ctl) {
      if (sky[1] === 'rain' || sky[1] === 'storm') ctl.set('rain', sky[2]);
      else if (sky[1] === 'snow') ctl.set('snow', sky[2]);
      else ctl.set('none', 0);
    }
    clearInterval(lightning);
    if (sky[1] === 'storm' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      lightning = setInterval(function () {
        if (Math.random() < 0.5) return;
        document.body.classList.add('flash');
        setTimeout(function () { document.body.classList.remove('flash'); }, 140);
      }, 6000);
    }
    if (wxEl && label) {
      var t = Math.round(fahrenheit ? temp * 9 / 5 + 32 : temp);
      wxEl.innerHTML = label + ', ' + t + '&deg;';
    }
  }

  function loadWeather() {
    var c = cfg.home.center;
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + c[1].toFixed(3) + '&longitude=' + c[0].toFixed(3) +
          '&current=temperature_2m,weather_code,is_day')
      .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (d) { applySky(d.current.weather_code, d.current.temperature_2m, d.current.is_day === 1); })
      .catch(function () { if (window.sky) window.sky.set('none', 0); });
  }
  loadWeather();
  setInterval(loadWeather, 15 * 60 * 1000);

  return map;
}
