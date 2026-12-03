// Marca que o JavaScript carregou. O css usa a classe para ativar efeitos que dependem dele.
document.documentElement.classList.add('js-ready');

/* Configura o empilhamento fixo (sticky) de todas as seções ao scroll,
    o efeito de afastamento progressivo ao serem cobertas e a navegação suave.
*/
function initStickySections() {
  // Considera o início e todas as seções diretas do body para calcular suas posições na página.
  const sections = Array.from(document.querySelectorAll('.hero, body > section'));
  if (!sections.length) return;

  const footer = document.querySelector('footer');
  const progressFill = document.querySelector('.scroll-progress__fill');
  const navLinks = Array.from(document.querySelectorAll('header.nav a[href^="#"]'));
  const motionQuery = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  // Guarda medidas reutilizadas em cada scroll, evitando medir o layout continuamente.
  let metrics = [];
  let footerTop = 0;
  let rafId = 0;
  let travellingUntil = 0;

  function isReducedMotion() {
    return Boolean(motionQuery && motionQuery.matches);
  }

  function measureLayout() {
    // As seções são empilhadas a partir do padding superior do documento.
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const reduce = isReducedMotion();
    let acc = parseFloat(getComputedStyle(document.documentElement).paddingTop) || 0;

    metrics = sections.map((section) => {
      const h = section.offsetHeight;
      const top = acc;
      acc += h;

      if (reduce) {
        section.style.top = '';
      } else {
        section.style.top = h > vh ? `${vh - h}px` : '0px';
      }

      return {
        section,
        id: section.id,
        top,
        height: h,
        content: section.classList.contains('hero')
          ? section.querySelector('.hero-content')
          : section.querySelector('.wrap'),
      };
    });

    footerTop = acc;
    if (footer) {
      void footer.offsetHeight;
    }
  }

  function updateScrollEffects() {
    rafId = 0;
    const y = window.scrollY || window.pageYOffset || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const reduce = isReducedMotion();
    // Atualiza a barra de progresso usando a fração da página já percorrida.
    if (progressFill) {
      const scrollableHeight = document.documentElement.scrollHeight - vh;
      const progress = scrollableHeight > 0 ? Math.min(1, Math.max(0, y / scrollableHeight)) : 0;
      progressFill.style.transform = `scaleX(${progress})`;
    }

    let activeId = metrics[0] ? metrics[0].id : '';
    // A seção ativa é a última no qual topo passou por uma linha a 35% da tela.
    const focusLine = y + vh * 0.35;

    metrics.forEach((item, index) => {
      if (focusLine >= item.top) {
        activeId = item.id;
      }

      if (!item.content) return;

      if (reduce || index === metrics.length - 1) {
        item.content.style.setProperty('--recede-y', '0px');
        item.content.style.setProperty('--recede-scale', '1');
        item.content.style.setProperty('--recede-opacity', '1');
        return;
      }

      const nextTop = metrics[index + 1].top;
      const start = nextTop - vh;
      const progress = Math.min(1, Math.max(0, (y - start) / Math.max(1, vh)));
      const fadeProgress = Math.min(1, progress / 0.9);

      item.content.style.setProperty('--recede-y', `${(-progress * vh * 0.09).toFixed(2)}px`);
      item.content.style.setProperty('--recede-scale', (1 - progress * 0.06).toFixed(4));
      item.content.style.setProperty('--recede-opacity', (1 - fadeProgress).toFixed(3));
    });

    navLinks.forEach((link) => {
      const isActive = link.getAttribute('href') === `#${activeId}`;
      link.classList.toggle('active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function scheduleUpdate() {
    // Agrupa eventos de scroll no próximo frame para evitar várias atualizações por quadro
    if (!rafId) {
      rafId = window.requestAnimationFrame(updateScrollEffects);
    }
  }

  function scrollToSection(id) {
    const target = metrics.find((item) => item.id === id);
    if (!target) return;

    // O início sempre aponta para o topo do site, as outras seções usam a posição medida
    window.scrollTo({
      top: id === 'inicio' ? 0 : target.top,
      behavior: isReducedMotion() ? 'auto' : 'smooth',
    });
  }

  // Rolagem transicionada entre seções que cabem na viewport
  function handleWheel(event) {
    if (document.documentElement.classList.contains('menu-open')) {
      if (!(event.target instanceof Element) || !event.target.closest('.nav-links')) {
        event.preventDefault();
      }
      return;
    }

    if (event.ctrlKey || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;

    // Evita que um único gesto do trackpad/roda dispare saltos consecutivos.
    const now = Date.now();
    if (now < travellingUntil) {
      event.preventDefault();
      return;
    }

    const y = window.scrollY || window.pageYOffset || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    let currentIndex = 0;
    for (let index = 1; index < metrics.length; index += 1) {
      if (metrics[index].top <= y + 6) currentIndex = index;
      else break;
    }

    const current = metrics[currentIndex];
    // Certificados, projetos e qualquer outra seção alta continuam com rolagem livre.
    if (!current || current.height > vh + 1) return;

    let destination;
    if (event.deltaY > 0) {
      destination = metrics.find((item) => item.top > y + 6);
    } else if (y <= metrics[metrics.length - 1].top + 6 && currentIndex > 0) {
      destination = metrics[currentIndex - 1];
    }

    if (!destination) return;

    event.preventDefault();
    const reducedMotion = isReducedMotion();
    travellingUntil = now + (reducedMotion ? 150 : 900);
    window.scrollTo({
      top: destination.top,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
      const href = anchor.getAttribute('href');
      if (!href || href === '#') return;
      const id = href.slice(1);
      if (!metrics.some((item) => item.id === id)) return;

      // Intercepta apenas links para seções conhecidas e mantém o hash da URL atualizado.
      event.preventDefault();
      scrollToSection(id);
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', href);
      }
    });
  });

  if ('ResizeObserver' in window) {
    const resizeObserver = new ResizeObserver(() => {
      measureLayout();
      scheduleUpdate();
    });
    sections.forEach((section) => resizeObserver.observe(section));
  }

  window.addEventListener('resize', () => {
    measureLayout();
    scheduleUpdate();
  });
  window.addEventListener('wheel', handleWheel, { passive: false });
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('load', () => {
    measureLayout();
    updateScrollEffects();
    if (window.location.hash) {
      scrollToSection(window.location.hash.slice(1));
    }
  });

  if (motionQuery && motionQuery.addEventListener) {
    motionQuery.addEventListener('change', () => {
      measureLayout();
      updateScrollEffects();
    });
  }

  measureLayout();
  updateScrollEffects();
}

/* Revela elementos ao longo das seções com efeito escalonado conforme entram na vp */
function initScrollReveal() {
  // Cada grupo define os elementos animados e o intervalo entre as entradas em sequência.
  const revealGroups = [
    { selector: '.about > div:first-of-type > *', step: 65 },
    { selector: '.about .polaroid', step: 0, base: 140 },
    { selector: '.about .profile-support', step: 0, base: 190 },
    { selector: '#mural .section-center', step: 0 },
    { selector: '#mural .board', step: 0, base: 80 },
    { selector: '#mural .pin', step: 75 },
    { selector: '#formacao .tag, #formacao h2', step: 70 },
    { selector: '#formacao .item', step: 95 },
    { selector: '#certificados .tag, #certificados h2, #certificados .section-subtitle', step: 65 },
    { selector: '#certificados .cert', step: 80 },
    { selector: '#projetos .tag, #projetos h2, #projetos .wrap > p', step: 65 },
    { selector: '#projetos .proj', step: 100 },
    { selector: '#projetos .btn', step: 0, base: 120 },
    { selector: '#contato .tag, #contato h2, #contato .section-subtitle, #contato .interest-card', step: 65 },
    { selector: '#contato .contact', step: 75 },
    { selector: '#contato #cv', step: 0, base: 100 },
  ];

  const elements = [];
  revealGroups.forEach(({ selector, step = 0, base = 0 }) => {
    document.querySelectorAll(selector).forEach((el, index) => {
      el.classList.add('reveal');
      const delay = base + index * step;
      if (delay > 0) {
        el.style.setProperty('--reveal-delay', `${delay}ms`);
      }
      elements.push(el);
    });
  });

  if (!elements.length) return;

  if (
    !('IntersectionObserver' in window) ||
    (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  ) {
    // Sem observador ou com movimento reduzido, deixa tudo visível sem animação.
    elements.forEach((el) => el.classList.add('in'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          // A animação acontece uma vez, depois o observador não precisa acompanhar o elemento
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.06, rootMargin: '0px 0px -30px 0px' }
  );

  elements.forEach((el) => observer.observe(el));

  function revealVisibleFallback() {
    const vh = window.innerHeight || document.documentElement.clientHeight;
    elements.forEach((el) => {
      if (el.classList.contains('in')) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < vh - 20 && rect.bottom > 0) {
        el.classList.add('in');
        observer.unobserve(el);
      }
    });
  }

  window.addEventListener('scroll', revealVisibleFallback, { passive: true });
  revealVisibleFallback();
}

// Alterna o tema pelo botão da nav
function initThemeToggle() {
  const root = document.documentElement;
  const button = document.getElementById('theme');
  if (!button) return;

  button.addEventListener('click', () => {
    // Usa o tema atual explícito ou, antes da primeira troca, a preferência do sistema
    const isDark = root.dataset.theme
      ? root.dataset.theme === 'dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = isDark ? 'light' : 'dark';
  });
}

/** Abre o menu hamburger, bloqueia a página e preserva o foco do teclado */
function setMenuOpen(isOpen, manageFocus = false) {
  const root = document.documentElement;
  const header = document.querySelector('header.nav');
  const toggle = document.getElementById('menu-toggle');
  const backdrop = document.getElementById('nav-backdrop');
  const menu = document.getElementById('primary-navigation');
  if (!header || !toggle || !backdrop || !menu) return;

  header.classList.toggle('is-open', isOpen);
  root.classList.toggle('menu-open', isOpen);
  toggle.setAttribute('aria-expanded', String(isOpen));
  toggle.setAttribute('aria-label', isOpen ? 'Fechar menu de navegação' : 'Abrir menu de navegação');
  backdrop.hidden = !isOpen;

  if (manageFocus) {
    if (isOpen) {
      const firstLink = menu.querySelector('a[href^="#"]');
      if (firstLink) firstLink.focus();
    } else {
      toggle.focus();
    }
  }
}

function initMobileMenu() {
  const root = document.documentElement;
  const header = document.querySelector('header.nav');
  const toggle = document.getElementById('menu-toggle');
  const menu = document.getElementById('primary-navigation');
  const backdrop = document.getElementById('nav-backdrop');
  if (!header || !toggle || !menu || !backdrop) return;

  const mobileQuery = window.matchMedia('(max-width: 1200px)');
  const menuLinks = Array.from(menu.querySelectorAll('a[href^="#"]'));

  toggle.addEventListener('click', () => {
    setMenuOpen(toggle.getAttribute('aria-expanded') !== 'true', true);
  });

  backdrop.addEventListener('click', () => setMenuOpen(false, true));
  menuLinks.forEach((link) => link.addEventListener('click', () => setMenuOpen(false)));

  document.addEventListener('keydown', (event) => {
    if (!header.classList.contains('is-open')) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      setMenuOpen(false, true);
    } else if (event.key === 'Tab') {
      const focusable = [toggle, ...menuLinks, document.getElementById('theme')].filter(Boolean);
      // mantem o foco dentro do menu quando a navegação por tab alcança o final
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  const handleBreakpointChange = (event) => {
    if (!event.matches) setMenuOpen(false);
  };
  if (mobileQuery.addEventListener) {
    mobileQuery.addEventListener('change', handleBreakpointChange);
  } else if (mobileQuery.addListener) {
    mobileQuery.addListener(handleBreakpointChange);
  }
}

// Mostra o skeleton durante o carregamento das prévias e remove imagens quebradas.
function initProjectImageFallbacks() {
  document.querySelectorAll('.shot img, .cert .zoom .thumb').forEach((img) => {
    const preview = img.closest('.shot, .cert .zoom');
    if (!preview) return;

    preview.classList.add('is-loading');
    const finishLoading = () => preview.classList.remove('is-loading');
    img.addEventListener('load', finishLoading, { once: true });
    img.addEventListener('error', () => {
      img.remove();
      finishLoading();
    }, { once: true });

    if (img.complete) {
      if (img.naturalWidth === 0) img.remove();
      finishLoading();
    }
  });
}

// Configura flip por clique/teclado e inclinação do ponteiro para os pins do mural.
function initMuralPins() {
  const reduceMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('.pin').forEach((pin) => {
    const tilt = pin.querySelector('.tilt');
    function flip() {
      const isFlipped = pin.classList.toggle('on');
      pin.setAttribute('aria-pressed', isFlipped ? 'true' : 'false');
    }

    pin.addEventListener('click', flip);
    pin.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        flip();
      }
    });

    if (reduceMotion || !tilt) return;
    pin.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      const rect = pin.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      tilt.style.transform = `rotateY(${(x * 18).toFixed(1)}deg) rotateX(${(-y * 18).toFixed(1)}deg)`;
    });
    pin.addEventListener('pointerleave', () => { tilt.style.transform = ''; });
  });
}

// Copia o código da credencial dos certificados e exibe o toast de confirmação.

function initCertificateCopy() {
  const toast = document.getElementById('toast');
  const msgEl = document.getElementById('toastmsg');
  if (!toast || !msgEl) return;

  const bar = toast.querySelector('.bar');
  const duration = 2000;
  let timerId;

  toast.style.setProperty('--d', `${duration}ms`);

  function showToast(text, ok) {
    // Reinicia a barra e o temporizador para cada nova confirmação.
    msgEl.textContent = '';
    if (ok) {
      const icon = document.createElement('b');
      icon.textContent = '✦';
      msgEl.appendChild(icon);
      msgEl.appendChild(document.createTextNode(` ${text}`));
    } else {
      msgEl.textContent = text;
    }

    if (bar) {
      bar.style.animation = 'none';
      void bar.offsetWidth;
      bar.style.animation = '';
    }

    toast.classList.add('show');
    clearTimeout(timerId);
    timerId = setTimeout(() => {
      toast.classList.remove('show');
    }, duration);
  }

  function fallbackCopy(text) {
    // Método compatível com navegadores antigos ou páginas sem Clipboard API.
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(textarea);
    textarea.select();

    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (error) {
      copied = false;
    }

    textarea.remove();
    return copied;
  }

  function copyText(text) {
    // Prefere a API moderna e usa a cópia alternativa se ela não estiver disponível ou falhar.
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => fallbackCopy(text)
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  document.querySelectorAll('.cert .code').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const code = button.getAttribute('data-code') || '';
      copyText(code).then((ok) => {
        showToast(ok ? 'Código copiado' : 'Não foi possível copiar', ok);
      });
    });
  });
}

// Controla o modal para ampliação dos certificados.

function initLightbox() {
  const lightbox = document.getElementById('lb');
  const image = document.getElementById('lbimg');
  const closeButton = document.getElementById('lbclose');
  if (!lightbox || !image || !closeButton) return;

  let lastTrigger = null;

  function openLightbox(trigger) {
    const thumb = trigger.querySelector('.thumb');
    if (!thumb) return;

    // Guarda o elemento acionador para devolver o foco ao fechar a imagem ampliada.
    lastTrigger = trigger;
    image.src = thumb.src;
    image.alt = thumb.alt;
    lightbox.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    closeButton.focus();
  }

  function closeLightbox() {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    image.removeAttribute('src');
    document.documentElement.style.overflow = '';
    if (lastTrigger) lastTrigger.focus();
  }

  document.querySelectorAll('.cert .zoom').forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      openLightbox(trigger);
    });
  });

  closeButton.addEventListener('click', closeLightbox);

  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) {
      closeLightbox();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (lightbox.hidden) return;
    if (event.key === 'Escape') {
      closeLightbox();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      closeButton.focus();
    }
  });
}

// Realiza o download do cv em PDF
function initCvDownload() {
  const button = document.getElementById('cv');
  const message = document.getElementById('cvmsg');
  if (!button || !message) return;

  button.addEventListener('click', () => {
    // Cria um link temporário para solicitar ao navegador o download do PDF.
    message.textContent = '';
    try {
      const link = document.createElement('a');
      link.href = 'assets/docs/Ana_Magalhaes_CV.pdf';
      link.download = 'Ana_Magalhaes_CV.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      message.textContent =
        'Não consegui baixar agora. Abra o portfólio em um navegador e tente de novo.';
    }
  });
}

// Inicializa os recursos independentes depois que o script é carregado no fim do documento
initMobileMenu();
initStickySections();
initScrollReveal();
initThemeToggle();
initProjectImageFallbacks();

initMuralPins();
initCertificateCopy();
initLightbox();
initCvDownload();
