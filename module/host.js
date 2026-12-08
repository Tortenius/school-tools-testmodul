/*
 * Kleiner Client für die Host-API von School-Tools (Vorlage zum Kopieren).
 *
 * Das Modul läuft in einem sandboxed iFrame ohne eigenen Zugriff auf Dateien,
 * Netz oder Speicher. Alles läuft über Nachrichten an das Hauptprogramm, das
 * jede Anfrage gegen die im Manifest angeforderten Fähigkeiten prüft.
 *
 *   await SchoolTools.call('toast.show', { message: 'Hallo', kind: 'info' });
 *   await SchoolTools.call('file.save', { name: 'a.txt', data: 'Text' });
 *   await SchoolTools.call('table.import');           // { name, columns, rows } | null
 *   await SchoolTools.call('storage.set', { key: 'x', value: { a: 1 } });
 *   SchoolTools.on('theme.changed', function (theme) { … });  // Farben folgen automatisch
 */
(function () {
  'use strict';
  var PROTOCOL = 'school-tools.host/1';
  var nextId = 1;
  var pending = new Map();
  var listeners = [];

  window.addEventListener('message', function (event) {
    if (event.source !== window.parent) return;
    var data = event.data;
    if (!data || data.protocol !== PROTOCOL) return;
    if (data.kind === 'event') {
      listeners.forEach(function (listener) {
        if (listener.event === data.event) listener.callback(data.data);
      });
      return;
    }
    if (data.kind !== 'response') return;
    var entry = pending.get(data.id);
    if (!entry) return;
    pending.delete(data.id);
    if (data.ok) entry.resolve(data.result);
    else entry.reject(Object.assign(new Error(data.error.message), { code: data.error.code }));
  });

  function call(method, params) {
    return new Promise(function (resolve, reject) {
      var id = nextId++;
      pending.set(id, { resolve: resolve, reject: reject });
      // Die Herkunft des Hauptprogramms ist dem iFrame nicht bekannt – die
      // Nachricht geht nur an window.parent.
      window.parent.postMessage(
        { protocol: PROTOCOL, kind: 'request', id: id, method: method, params: params || {} },
        '*',
      );
    });
  }

  /** Ereignisse des Hauptprogramms, z. B. 'theme.changed'. */
  function on(event, callback) {
    listeners.push({ event: event, callback: callback });
  }

  /** Übernimmt Farben und Hell/Dunkel des Hauptprogramms (--st-* auf <html>). */
  function applyTheme(theme) {
    if (!theme) return;
    var root = document.documentElement;
    root.setAttribute('data-theme', theme.scheme);
    root.style.colorScheme = theme.scheme;
    Object.keys(theme.variables).forEach(function (name) {
      root.style.setProperty(name, theme.variables[name]);
    });
  }

  on('theme.changed', applyTheme);
  window.SchoolTools = { call: call, on: on, applyTheme: applyTheme };
})();
