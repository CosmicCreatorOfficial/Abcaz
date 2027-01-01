// Runs before the app, as a plain script: if the app's own files don't arrive, this is what says so.
(function () {
  var done = false;
  function ready() { return done || document.documentElement.hasAttribute('data-ready'); }
  function explain() {
    var main = document.getElementById('main');
    if (ready() || !main) return;
    done = true;
    var title = document.createElement('h1');
    title.textContent = 'Cutline didn\u2019t finish loading';
    var body = document.createElement('p');
    body.textContent = 'Check your connection, then reload the page. If that doesn\u2019t help, try an up-to-date browser.';
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-lead';
    button.textContent = 'Reload';
    button.addEventListener('click', function () { location.reload(); });
    main.textContent = '';
    main.appendChild(title);
    main.appendChild(body);
    main.appendChild(button);
  }
  // Script files that fail to load report on the script element, which only a capturing listener hears.
  window.addEventListener('error', function (event) {
    var source = event.target && event.target.tagName === 'SCRIPT' ? event.target : null;
    if (source || event.filename) explain();
  }, true);
  setTimeout(explain, 25000);
})();
