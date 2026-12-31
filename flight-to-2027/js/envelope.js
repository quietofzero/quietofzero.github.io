// 2027 结尾信封：在歌曲循环段结束后出现，点击信封展开新年祝福。
export class EnvelopeExperience {
  constructor(options = {}) {
    this.recipient = this._escapeHtml(options.recipient || '亲爱的朋友');
    this.onOpen = options.onOpen || null;
    this.onReplay = options.onReplay || null;
    this.opened = false;
    this._build();
  }

  _escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[ch]);
  }

  _build() {
    const root = document.createElement('div');
    root.id = 'envelope-overlay';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = `
      <div class="envelope-stars" aria-hidden="true"></div>
      <div class="envelope-nebula" aria-hidden="true"></div>
      <div class="envelope-shooting-star" aria-hidden="true"></div>

      <section class="envelope-stage" role="dialog" aria-modal="true" aria-labelledby="envelope-title">
        <header class="env-heading">
          <div class="env-script" id="envelope-title">For You</div>
          <div class="env-to"><span></span>To: <b id="env-to-name">${this.recipient}</b><span></span></div>
        </header>

        <button class="envelope-open" id="env-open" type="button" aria-label="点开新年信封">
          <span class="envelope-orbit" aria-hidden="true"></span>
          <span class="envelope" aria-hidden="true">
            <span class="env-back"></span>
            <span class="env-letter-mini"></span>
            <span class="env-front"></span>
            <span class="env-flap"></span>
            <span class="env-seal">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 21s-7.4-4.6-9.7-9.1C.8 8.6 2.7 5 6.2 5c2 0 3.5 1.1 4.3 2.4h3C14.3 6.1 15.8 5 17.8 5c3.5 0 5.4 3.6 3.9 6.9C19.4 16.4 12 21 12 21z"/>
              </svg>
            </span>
          </span>
        </button>

        <p class="env-question">是否要收下这份新年礼物？</p>
        <button class="env-tap" id="env-tap" type="button"><span>✦</span> 轻触开启</button>
        <button class="env-compare-link" id="env-compare-initial" type="button">使用原版自动循环对比</button>

        <article class="env-letter" id="env-letter" aria-hidden="true">
          <div class="env-letter-paper">
            <div class="env-letter-kicker">2027 · 新年祝福</div>
            <h2>致 ${this.recipient}</h2>
            <p>当烟花在夜空里一朵朵绽开，我把新年的第一份祝福，藏进了这段代码里。</p>
            <p>愿你在 2027 年，奔赴山海都有回响，平凡日子也有闪光；想做的事慢慢实现，想见的人都在身旁。</p>
            <p>愿你平安喜乐，万事胜意，好运像今晚的烟花一样，一场接着一场。</p>
            <p class="env-sign">新年快乐，不止今晚。</p>
          </div>
        </article>

        <div class="env-actions">
          <button class="env-action primary" id="env-replay" type="button">再看一次烟花</button>
          <button class="env-action" id="env-compare" type="button">对比原版循环</button>
        </div>
      </section>
    `;

    document.body.appendChild(root);
    this.root = root;
    this.openBtn = root.querySelector('#env-open');
    this.tapBtn = root.querySelector('#env-tap');
    this.replayBtn = root.querySelector('#env-replay');
    this.compareBtn = root.querySelector('#env-compare');
    this.compareInitialBtn = root.querySelector('#env-compare-initial');
    this.letter = root.querySelector('#env-letter');

    this._makeStars(root.querySelector('.envelope-stars'));

    this.openBtn.addEventListener('click', () => this.open());
    this.tapBtn.addEventListener('click', () => this.open());
    this.replayBtn.addEventListener('click', () => {
      if (typeof this.onReplay === 'function') this.onReplay();
    });
    this.compareBtn.addEventListener('click', () => this._goClassic());
    this.compareInitialBtn.addEventListener('click', () => this._goClassic());
  }

  _makeStars(container) {
    if (!container) return;
    const count = window.innerWidth < 700 ? 58 : 96;
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i += 1) {
      const star = document.createElement('span');
      const size = Math.random() < 0.86 ? 1 + Math.random() * 1.4 : 2.4 + Math.random() * 1.8;
      star.style.left = `${Math.random() * 100}%`;
      star.style.top = `${Math.random() * 100}%`;
      star.style.setProperty('--size', `${size.toFixed(2)}px`);
      star.style.setProperty('--opacity', (0.35 + Math.random() * 0.65).toFixed(2));
      star.style.setProperty('--duration', `${(2.2 + Math.random() * 4.8).toFixed(2)}s`);
      star.style.setProperty('--delay', `${(-Math.random() * 5).toFixed(2)}s`);
      fragment.appendChild(star);
    }
    container.appendChild(fragment);
  }

  _goClassic() {
    const url = new URL(window.location.href);
    url.searchParams.set('classic', '1');
    url.searchParams.delete('envelope');
    window.location.href = url.toString();
  }

  show() {
    this.opened = false;
    this.root.classList.remove('opened');
    this.root.classList.add('show');
    this.root.setAttribute('aria-hidden', 'false');
    this.letter.setAttribute('aria-hidden', 'true');
  }

  hide() {
    this.root.classList.remove('show', 'opened');
    this.root.setAttribute('aria-hidden', 'true');
    this.letter.setAttribute('aria-hidden', 'true');
    this.opened = false;
  }

  open() {
    if (this.opened) return;
    this.opened = true;
    this.root.classList.add('opened');
    this.letter.setAttribute('aria-hidden', 'false');
    if (typeof this.onOpen === 'function') this.onOpen();
  }
}
