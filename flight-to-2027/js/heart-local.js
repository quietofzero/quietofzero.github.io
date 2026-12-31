(function () {
  window.__heartErrors = [];
  window.addEventListener('error', function (event) {
    window.__heartErrors.push({
      type: 'error',
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      stack: event.error && event.error.stack,
    });
  });
  window.addEventListener('unhandledrejection', function (event) {
    var reason = event.reason;
    window.__heartErrors.push({
      type: 'unhandledrejection',
      message: reason && (reason.stack || reason.message || String(reason)),
      stack: reason && reason.stack,
    });
  });

  var originalFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : ((input && input.url) || '');
    if (url.indexOf('./api/events') !== -1) {
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    return originalFetch ? originalFetch(input, init) : Promise.reject(new Error('fetch unavailable'));
  };
})();
