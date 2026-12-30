/* Modo online (Supabase): cuenta anónima con nick, subir el club, ligas con jornadas diarias a hora fija (Madrid).
   Sin librerías: fetch contra la API REST de Supabase. La clave publicable es pública por diseño; lo que protege los datos
   son las políticas y funciones de supabase/migrations. Los partidos los juega el servidor (tools/online_runner.js). */
(function (G) {
  var CM = G.CM, ON = CM.online = {};
  ON.URL = 'https://spxzjxzxauwqqxlkixip.supabase.co';
  ON.KEY = 'sb_publishable_3LrYrhBSIsmvb34dv9EaKA_LhDJLGdM';
  ON.MAPS = ['dust2', 'borgo', 'deposito'];
  var SK = 'fpsmanager_online_v1';

  // ------------------------------------------------------------------ tarjeta online: la de los retos + tácticas de cada mapa
  ON.card = function (S) {
    var c = CM.share.card(S, 'dust2'); delete c.tc; c.tcm = {};
    ON.MAPS.forEach(function (m) { c.tcm[m] = CM.share.card(S, m).tc; });
    c.v = 1; return c;
  };
  // tarjeta lista para jugar en un mapa (limpia; null si no vale)
  ON.cardFor = function (c, map) {
    if (!c || typeof c !== 'object') return null;
    var x = {}; Object.keys(c).forEach(function (k) { if (k !== 'tcm') x[k] = c[k]; });
    x.tc = (c.tcm && c.tcm[map]) || c.tc || {};
    return CM.share.cleanCard(x);
  };
  // juega un partido de liga igual que el servidor (a = local, b = visitante)
  ON.play = function (m, ch, ca) { return CM.share.play({ a: ch, b: ca, m: m.map, s: +m.seed >>> 0 }); };
  ON.match = function (m, plain) { return CM.share.match({ a: m.card_h, b: m.card_a, m: m.map, s: +m.seed >>> 0 }, plain); };

  // ------------------------------------------------------------------ sesión (en este dispositivo)
  function load() { try { var s = JSON.parse(localStorage.getItem(SK) || 'null'); return s && s.rt ? s : null; } catch (e) { return null; } }
  function store(s) { try { if (s) localStorage.setItem(SK, JSON.stringify(s)); else localStorage.removeItem(SK); } catch (e) {} }
  ON.sess = function () { return load(); };
  function setFromAuth(d, prev) {
    var s = prev || {}; s.at = d.access_token; s.rt = d.refresh_token; s.exp = Date.now() + ((+d.expires_in || 3600) - 60) * 1000;
    if (d.user && d.user.id) s.uid = d.user.id; store(s); return s;
  }
  function req(path, opt) {
    opt = opt || {}; var h = { apikey: ON.KEY, 'Content-Type': 'application/json' };
    if (opt.token) h.Authorization = 'Bearer ' + opt.token;
    if (opt.prefer) h.Prefer = opt.prefer;
    return fetch(ON.URL + path, { method: opt.method || 'GET', headers: h, body: opt.body != null ? JSON.stringify(opt.body) : undefined }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) { var msg = (j && (j.message || j.msg || j.error_description || j.error)) || ('Error ' + r.status); var err = new Error(msg); err.status = r.status; throw err; }
        return j;
      });
    }, function () { throw new Error('Sin conexión con el servidor online'); });
  }
  // token válido (renueva si caduca); crea la cuenta anónima si no hay sesión y create = true
  ON.token = function (create) {
    var s = load();
    if (s && s.at && s.exp > Date.now()) return Promise.resolve(s.at);
    if (s && s.rt) return req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.rt } }).then(function (d) { return setFromAuth(d, s).at; }, function (e) {
      if (e.status === 400 || e.status === 401) { store(null); throw new Error('Tu sesión online ha caducado en este dispositivo'); }
      throw e;
    });
    if (!create) return Promise.resolve(null);
    return req('/auth/v1/signup', { method: 'POST', body: {} }).then(function (d) { return setFromAuth(d, null).at; });
  };
  ON.rpc = function (fn, args, create) {
    return ON.token(create).then(function (tk) {
      if (!tk) throw new Error('Entra antes en el modo online');
      return req('/rest/v1/rpc/' + fn, { method: 'POST', token: tk, body: args || {} });
    });
  };
  ON.get = function (path) { return ON.token(false).then(function (tk) { return req('/rest/v1/' + path, { token: tk || null }); }); };
  ON.logout = function () { store(null); };
  // borrar la cuenta online (RGPD): el servidor borra perfil, club, ligas sin otros equipos, denuncias y código; aquí, la sesión
  ON.deleteAccount = function () {
    var s = load(); if (!s) return Promise.resolve({ ok: true });
    return ON.rpc('online_delete_account', {}).then(function (r) { store(null); return r; }, function (e) {
      if (/caducado|Entra antes/.test(e.message)) { store(null); return { ok: true, local: true }; } // ya no queda cuenta que borrar desde aquí
      if (e.status === 404 || /online_delete_account|schema cache/i.test(e.message)) { // el servidor aún no tiene la función
        var x = new Error('El borrado automático aún no está disponible. Pídelo en github.com/buscasclientes/Fpsmanager/issues indicando tu nick y lo borramos a mano.');
        x.noServer = true; throw x;
      }
      throw e;
    });
  };

  // código de recuperación: se guarda también en este dispositivo para poder enseñarlo otra vez
  ON.newCode = function () { return ON.rpc('online_new_code', {}).then(function (r) { var s = load(); s.rc = r.code; store(s); return r.code; }); };
  ON.recover = function (code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 16) return Promise.reject(new Error('El código tiene 16 letras y números'));
    return ON.rpc('online_recover', { p_code: code }, true).then(function (r) {
      var s = load(); s.club = r.club; s.nick = r.nick; s.rc = code.replace(/(.{4})(?=.)/g, '$1-'); s.hold = true; store(s); return r;
    });
  };
  ON.report = function (club, reason) { return ON.rpc('online_report', { p_club: club, p_reason: reason || '' }); };

  // ------------------------------------------------------------------ acciones
  ON.hello = function (nick) { return ON.rpc('online_hello', { p_nick: nick }, true).then(function (r) { var s = load(); s.nick = r.nick; s.club = r.club; store(s); return r; }); };
  ON.upload = function (S) {
    return ON.rpc('online_save_club', { p_card: ON.card(S) }).then(function (r) { var s = load(); s.club = r.club; s.avg = r.avg; s.up = Date.now(); s.cname = r.name; delete s.hold; store(s); return r; });
  };
  // subida automática (como mucho cada 15 min) si ya tienes club online; tras recuperar la cuenta espera a que la subas tú
  ON.autoUpload = function (S) {
    var s = load(); if (!s || !s.club || !S || s.hold) return Promise.resolve(null);
    if (s.up && Date.now() - s.up < 15 * 60000) return Promise.resolve(null);
    return ON.upload(S).catch(function () { return null; });
  };
  ON.create = function (name, pub) { return ON.rpc('online_create_league', { p_name: name, p_public: !!pub, p_max: 8 }); };
  ON.join = function (code) { return ON.rpc('online_join', { p_code: String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '') }); };
  ON.quick = function () { return ON.rpc('online_quick', {}); };
  ON.start = function (id) { return ON.rpc('online_start', { p_league: id }); };
  ON.leave = function (id) { return ON.rpc('online_leave', { p_league: id }); };

  // mis ligas con sus clubes y partidos
  function inList(ids) { return '(' + ids.map(encodeURIComponent).join(',') + ')'; }
  ON.myLeagues = function () {
    var s = load(); if (!s || !s.club) return Promise.resolve([]);
    return ON.get('league_members?select=league_id&club_id=eq.' + s.club).then(function (rows) {
      var ids = (rows || []).map(function (r) { return r.league_id; }); if (!ids.length) return [];
      return ON.get('leagues?select=*&id=in.' + inList(ids) + '&order=created_at.desc');
    });
  };
  ON.openLeagues = function () {
    return ON.get('leagues?select=id,code,name,max_teams,created_at,league_members(count)&is_public=eq.true&status=eq.open&order=created_at.asc&limit=20');
  };
  ON.league = function (id) {
    return Promise.all([
      ON.get('leagues?select=*&id=eq.' + id),
      ON.get('league_members?select=club_id&league_id=eq.' + id),
      ON.get('league_matches?select=id,md,home,away,map,seed,at,score_h,score_a,played_at,note&league_id=eq.' + id + '&order=md.asc,id.asc')
    ]).then(function (r) {
      var lg = r[0] && r[0][0]; if (!lg) return null;
      var ids = (r[1] || []).map(function (x) { return x.club_id; });
      return (ids.length ? ON.get('clubs?select=id,name,tag,color,avg,rating,owner&id=in.' + inList(ids)) : Promise.resolve([])).then(function (clubs) {
        var byId = {}; (clubs || []).forEach(function (c) { byId[c.id] = c; });
        return { lg: lg, clubs: byId, ids: ids, matches: r[2] || [] };
      });
    });
  };
  ON.matchFull = function (id) { return ON.get('league_matches?select=*&id=eq.' + id).then(function (r) { return r && r[0]; }); };
  // mi próximo partido y el último jugado (para el aviso de Inicio)
  ON.mine = function () {
    var s = load(); if (!s || !s.club) return Promise.resolve(null);
    var f = 'league_matches?select=id,league_id,md,home,away,map,at,score_h,score_a,played_at&or=(home.eq.' + s.club + ',away.eq.' + s.club + ')';
    return Promise.all([ON.get(f + '&played_at=is.null&order=at.asc&limit=1'), ON.get(f + '&played_at=not.is.null&order=played_at.desc&limit=1')]).then(function (r) {
      var nx = r[0] && r[0][0], ls = r[1] && r[1][0], ids = [];
      [nx, ls].forEach(function (m) { if (m) ids.push(m.home === s.club ? m.away : m.home); });
      return (ids.length ? ON.get('clubs?select=id,name,tag,color&id=in.' + inList(ids)) : Promise.resolve([])).then(function (cl) {
        var by = {}; (cl || []).forEach(function (c) { by[c.id] = c; });
        var wrap = function (m) { if (!m) return null; var home = m.home === s.club; return { m: m, opp: by[home ? m.away : m.home] || null, us: home ? m.score_h : m.score_a, them: home ? m.score_a : m.score_h }; };
        return { next: wrap(nx), last: wrap(ls) };
      });
    });
  };
  ON.ranking = function () { return ON.get('clubs?select=id,name,tag,color,avg,rating,played,won&played=gt.0&order=rating.desc&limit=50'); };

  // clasificación: 3 puntos por victoria (no hay empates en el motor), desempate por diferencia de rondas
  ON.table = function (L) {
    var t = {}; L.ids.forEach(function (id) { t[id] = { id: id, pj: 0, g: 0, p: 0, rf: 0, rc: 0, pts: 0 }; });
    L.matches.forEach(function (m) {
      if (m.played_at == null || !t[m.home] || !t[m.away]) return;
      var h = t[m.home], a = t[m.away]; h.pj++; a.pj++; h.rf += m.score_h; h.rc += m.score_a; a.rf += m.score_a; a.rc += m.score_h;
      if (m.score_h > m.score_a) { h.g++; a.p++; h.pts += 3; } else if (m.score_a > m.score_h) { a.g++; h.p++; a.pts += 3; } else { h.pts++; a.pts++; }
    });
    return Object.keys(t).map(function (k) { return t[k]; }).sort(function (x, y) { return y.pts - x.pts || (y.rf - y.rc) - (x.rf - x.rc) || y.rf - x.rf; });
  };
})(typeof window !== 'undefined' ? window : globalThis);
