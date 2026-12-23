/* Market Masters — Wireframe de experiência (cinza)
   Lenis + GSAP/ScrollTrigger. Grayscale, mas com a experiência completa:
   entrada cinematográfica, revelações ancoradas no scroll, Programas em
   scroll horizontal fixado, contadores, parallax, marquees e magnetismo. */

(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* -------- Lenis smooth scroll -------- */
  var lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })();
  }

  /* -------- barra de progresso + estado da navbar no scroll -------- */
  var bar = document.getElementById("progress");
  var navEl = document.getElementById("nav");
  function onScroll() {
    var h = document.documentElement;
    var st = h.scrollTop || window.scrollY || 0;
    var p = st / (h.scrollHeight - h.clientHeight || 1);
    if (bar) bar.style.width = (p * 100) + "%";
    /* navbar ganha fundo+blur assim que sai do topo (primeiro scroll) */
    if (navEl) navEl.classList.toggle("scrolled", st > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* -------- menu mobile --------
     Alterna .nav--open no header; toda a aparência do painel (links empilhados
     + CTA no fim, burger→X) é CSS. Fecha ao clicar num link/CTA (a âncora
     rola pro alvo e o painel some). */
  var burger = document.getElementById("burger");
  if (burger && navEl) {
    burger.addEventListener("click", function () {
      var open = navEl.classList.toggle("nav--open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    navEl.querySelectorAll(".nav-menu a").forEach(function (a) {
      a.addEventListener("click", function () {
        navEl.classList.remove("nav--open");
        burger.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* -------- In-Company: logo do header troca pra variante escura --------
     Enquanto a seção clara (In-Company) está sob o header, o header ganha
     .nav--light e o logo faz crossfade pro gradiente (escuro). IntersectionObserver
     alterna nos dois sentidos do scroll automaticamente; independe do GSAP (funciona
     em mobile também). O rootMargin restringe a "zona ativa" a uma faixa fina no topo
     (abaixo do header), então só dispara quando o topo da seção alcança o header. */
  var incoSection = document.querySelector(".incompany");
  if (incoSection && navEl && "IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        navEl.classList.toggle("nav--light", e.isIntersecting);
      });
    }, { rootMargin: "-72px 0px -90% 0px", threshold: 0 }).observe(incoSection);
  }

  if (!window.gsap) return;
  gsap.registerPlugin(ScrollTrigger);
  /* UM refresh só, pós-layout (o afterLayout debounced abaixo), em vez dos
     automáticos em DOMContentLoaded e load: os 3 refreshes em cascata na
     carga revertiam os pins 3x em ~80ms; cada revert re-parenta a seção
     In-Company (o iframe do Bunny dentro dela RECARREGA a cada re-parent) e
     a corrida acabava estourando o re-wrap do pin-spacer (insertBefore
     NotFoundError), destruindo os pins. "resize" fica (debounced pelo GSAP);
     "visibilitychange" fica (padrão inofensivo). */
  ScrollTrigger.config({ autoRefreshEvents: "visibilitychange,resize" });
  if (lenis) {
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  /* -------- parallax de profundidade --------
     PRECISA vir ANTES da timeline de entrada da hero: o .from() da entrada
     inicializa na criação (immediateRender) e "assa" o transform-base do
     .hero-object dentro dele — cada frame da entrada reescreve o translateY
     com esse valor assado. Se o parallax ainda não tiver aplicado o frame
     atual do scrub, a entrada assa o CSS puro (translateY(-50%)) e o 3D
     nasce ~170px mais alto, caindo pro lugar só no 1º scroll. */
  /* Tween scrubado só renderiza na primeira MUDANÇA de progresso (= primeiro
     scroll do usuário). O GSAP absorve o translateY(-50%) do CSS como yPercent
     inicial, então o frame 0 do scrub NÃO coincide com o CSS parado; e
     ScrollTrigger.refresh() re-sincroniza o progress SEM renderizar. Fix:
     forçar o render do frame atual na criação e após TODO refreshAll (o
     duplo progress(0)→progress(p) contorna o lazy-skip de valor igual).
     Mesmo princípio do fix do vídeo In-Company: estado inicial tem que valer
     no load, não só quando o handler de scroll roda. */
  var parallaxTws = [];
  function renderParallaxNow() {
    parallaxTws.forEach(function (t) {
      if (t.scrollTrigger) t.progress(0, true).progress(t.scrollTrigger.progress, true);
    });
  }
  /* Parallax do 3D SÓ no desktop/tablet (≥769px). No mobile (≤768) o 3D é
     camada de fundo ESTÁTICA (CSS position:absolute) — nada atrelado ao scroll.
     gsap.matchMedia cria os tweens só quando a query casa e os REVERTE (mata os
     tweens + limpa o transform inline) ao entrar no mobile → 3D imóvel. O
     callback roda síncrono na criação, então no desktop o parallax continua
     vindo ANTES da timeline de entrada (que "assa" o transform-base). */
  gsap.matchMedia().add("(min-width: 769px)", function () {
    gsap.utils.toArray("[data-parallax]").forEach(function (el) {
      var depth = parseFloat(el.getAttribute("data-parallax")) || .1;
      parallaxTws.push(gsap.to(el, {
        yPercent: -depth * 100, ease: "none",
        scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true }
      }));
    });
    renderParallaxNow();
    return function () { parallaxTws = []; };
  });
  /* Qualquer refreshAll reverte tweens scrubados e re-sincroniza sem render —
     inclusive os que não passam pelo afterLayout (ex.: auto-refresh de resize
     do GSAP). No mobile parallaxTws=[] → no-op. */
  ScrollTrigger.addEventListener("refresh", renderParallaxNow);

  /* -------- entrada da hero -------- */
  /* O H1 NÃO participa mais desta timeline (removido de propósito, não é
     esquecimento). Causa raiz do bug intermitente que isso resolve: o
     .from() de um elemento no meio da timeline aplica seu estado INICIAL
     oculto de forma SÍNCRONA já na criação (immediateRender) e só reverte
     pro visível se o ticker (RAF) rodar sem interrupção até completar; um
     hiccup no meio do caminho (CDN lenta, aba em segundo plano) deixava as
     linhas ainda não alcançadas pelo stagger — "e quer ir mais além.", 3ª/4ª
     linha, dentro de .grad — travadas invisíveis, e o gradiente (CSS puro
     sobre esse texto) sumia junto por tabela. Tentei consertar a RECUPERAÇÃO
     (forçar progress/clearProps/killTweensOf num safety-net) e nenhuma
     abordagem colava de forma confiável — GSAP mantinha alguma referência
     interna revivendo o valor antigo. Correto é eliminar a classe de bug na
     raiz: H1 é HTML/CSS estático (ver .hero-title no CSS), sempre completo e
     com gradiente desde o primeiro paint, sem depender de JS pra existir.
     Os outros elementos da entrada (badge/3D/lede/marquee) continuam
     animados; suas posições agora são tempos ABSOLUTOS (eram relativas ao
     fim do tween do H1, que não existe mais) — valores calculados pra
     preservar o MESMO ritmo visual de antes (0.72/1.22/1.62s eram onde cada
     um começava na timeline original). */
  gsap.timeline({ defaults: { ease: "expo.out" } })
    .from(".hero-lede, .hero-actions", { y: 26, opacity: 0, duration: .9, stagger: .1 }, 1.22)
    .from(".marquee", { opacity: 0, duration: .8 }, 1.62);

  /* -------- revelações de linha (títulos com .line > span) -------- */
  gsap.utils.toArray(".comm-title, .contact-title").forEach(function (title) {
    gsap.from(title.querySelectorAll(".line > span"), {
      scrollTrigger: { trigger: title, start: "top 80%" },
      yPercent: 115, duration: 1, ease: "expo.out", stagger: .1
    });
  });

  /* -------- reveals genéricos -------- */
  gsap.utils.toArray("[data-reveal]").forEach(function (el) {
    gsap.from(el, {
      scrollTrigger: { trigger: el, start: "top 85%" },
      y: 22, opacity: 0, duration: .8, ease: "power2.out"
    });
  });

  /* -------- pilares -------- */
  gsap.from(".pillar", {
    scrollTrigger: { trigger: ".pillars", start: "top 78%" },
    y: 40, opacity: 0, duration: .8, ease: "power3.out", stagger: .12
  });

  /* -------- contadores -------- */
  gsap.utils.toArray("[data-count]").forEach(function (el) {
    var end = parseFloat(el.getAttribute("data-count"));
    var pre = el.getAttribute("data-prefix") || "";
    var suf = el.getAttribute("data-suffix") || "";
    var obj = { v: 0 };
    ScrollTrigger.create({
      trigger: el, start: "top 88%", once: true,
      onEnter: function () {
        gsap.to(obj, {
          v: end, duration: 1.6, ease: "power2.out",
          onUpdate: function () { el.textContent = pre + Math.round(obj.v) + suf; }
        });
      }
    });
  });

  /* -------- Programas: scroll horizontal fixado (desktop) -------- */
  var mm = gsap.matchMedia();
  mm.add("(min-width: 901px)", function () {
    var track = document.getElementById("progTrack");
    var count = document.getElementById("progCount");
    var panels = gsap.utils.toArray(".prog-panel");
    if (!track) return;

    var distance = function () { return track.scrollWidth - window.innerWidth; };

    var tween = gsap.to(track, {
      x: function () { return -distance(); },
      ease: "none",
      scrollTrigger: {
        trigger: ".programs",
        pin: true,
        scrub: 1,
        end: function () { return "+=" + distance(); },
        invalidateOnRefresh: true,
        onUpdate: function (self) {
          var i = Math.min(panels.length, Math.floor(self.progress * panels.length) + 1);
          if (count) count.textContent = "0" + i + " / 0" + panels.length;
        }
      }
    });

    /* AUTO-CURA DA MEDIDA DO PIN (corrige o "só encaixa com zoom < 100%").
       O translateX e o 'end' derivam de (scrollWidth - innerWidth), calculados
       no refresh. Numa carga real a largura EFETIVA do layout ainda muda DEPOIS
       do refresh inicial — webfont troca métrica, os 3 webp dos cards decodificam,
       a barra de rolagem aparece quando o pin adiciona altura à página (dpr
       fracionário de escala do Windows agrava). Sem um novo refresh a distância
       fica obsoleta e o carrossel só reencaixava quando o usuário mexia no zoom
       (que dispara 'resize' → refresh). Aqui o refresh acontece SOZINHO no load,
       sem depender do zoom, de duas formas:
       1) ResizeObserver na largura real do <html> (= viewport de layout; não é
          afetada pelo transform do track, então não há loop de refresh). A página
          é longa → barra vertical sempre presente → largura estável, sem toggle.
       2) Após as imagens dos cards DECODIFICAREM (não só 'load'), um refresh final.
       Debounced pra não reentrar na fase de revert do pin-spacer (mesma trava do
       afterLayout). */
    var _progRefreshT;
    var progRefresh = function () {
      clearTimeout(_progRefreshT);
      _progRefreshT = setTimeout(function () { ScrollTrigger.refresh(); }, 140);
    };
    var _lastLayoutW = Math.round(document.documentElement.clientWidth);
    var progRO = new ResizeObserver(function (entries) {
      var w = Math.round(entries[0].contentRect.width);
      if (w !== _lastLayoutW) { _lastLayoutW = w; progRefresh(); }
    });
    progRO.observe(document.documentElement);
    Promise.all(gsap.utils.toArray(".prog-visual img").map(function (img) {
      if (img.complete && img.naturalWidth) return Promise.resolve();
      return img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    })).then(progRefresh);

    return function () {
      progRO.disconnect(); clearTimeout(_progRefreshT);
      tween.scrollTrigger && tween.scrollTrigger.kill(); tween.kill(); gsap.set(track, { x: 0 });
    };
  });

  /* Depoimentos: pin agora é 100% CSS (position: sticky), sem GSAP aqui. */

  /* -------- In-Company: H2 (coluna esquerda) acompanha o topo real do vídeo --------
     O vídeo é absolute e seu "top" de repouso é definido pelo JS (abaixo do CTA).
     Pra manter "topo do H2 == topo do vídeo", medimos a posição real do vídeo depois
     do layout (load / fontes / resize) e escrevemos em --inco-body-top. */
  function syncIncoBodyTop() {
    var video = document.querySelector(".inco-video");
    var left = document.querySelector(".inco-left");
    if (!video || !left) return;
    var vr = video.getBoundingClientRect();
    var lr = left.getBoundingClientRect();
    left.style.setProperty("--inco-body-top", (vr.top - lr.top) + "px");
  }
  // recalcula pin/medidas com o layout final (fontes, imagens) e re-sincroniza o H2.
  // DEBOUNCED: "load" e fonts.ready podem disparar a ~1ms um do outro; o segundo
  // ScrollTrigger.refresh() entrava RE-ENTRANTE na fase de revert do primeiro e o
  // re-wrap do pin-spacer estourava (insertBefore NotFoundError), destruindo os
  // pins de Programas e In-Company um a um (bug flaky, dependia do timing de
  // fontes/iframes). O setTimeout serializa: só um refresh, fora de qualquer
  // fase interna do ScrollTrigger.
  var _afterLayoutT;
  function afterLayout() {
    clearTimeout(_afterLayoutT);
    _afterLayoutT = setTimeout(function () {
      ScrollTrigger.refresh();
      renderParallaxNow(); // re-renderiza o frame do parallax (refresh não renderiza scrub)
      syncIncoBodyTop();
    }, 120);
  }
  syncIncoBodyTop();
  window.addEventListener("load", afterLayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(afterLayout);

  /* -------- In-Company: vídeo cresce pra full-bleed (>=769px), UM só tween --------
     Sem troca de position: o vídeo é position:absolute do começo ao fim (definido no CSS),
     então não há descontinuidade de sistema de coordenadas (a causa dos saltos/sumiço).
     Um ÚNICO tween scrubado, num ÚNICO ScrollTrigger, interpola top/left/width/height/
     border-radius do estado pequeno (medido abaixo do CTA via FUNÇÕES, recalculadas no
     invalidateOnRefresh) até full-bleed (window.innerWidth/innerHeight — sempre ao vivo).
     Fade do texto, scrim e overlay entram no MESMO timeline (props/elementos diferentes,
     sincronizados pelo mesmo playhead), então não há tweens concorrentes na mesma prop. */
  mm.add("(min-width: 769px)", function () {
    var section = document.querySelector(".incompany");
    var video = document.querySelector(".inco-video");
    var inner = section && section.querySelector(".inco-inner");
    var right = section && section.querySelector(".inco-right");
    var cta = right && right.querySelector(".btn");
    if (!section || !video || !right) return;
    var scrim = video.querySelector(".inco-scrim");
    var overlay = video.querySelector(".inco-overlay");
    var GAP = parseFloat(getComputedStyle(section).getPropertyValue("--section-stack-gap")) || 40;

    function rel(el) {
      var r = el.getBoundingClientRect(), s = section.getBoundingClientRect();
      return { top: r.top - s.top, left: r.left - s.left, bottom: r.bottom - s.top, width: r.width };
    }
    // estado pequeno, medido ao vivo (recalculado no refresh): abaixo do CTA, na largura
    // e borda esquerda da coluna direita (reproduz o repouso já validado)
    function fromTop()    { return rel(cta || right).bottom + GAP; }
    function fromLeft()   { return rel(right).left; }
    function fromWidth()  { return rel(right).width; }
    function fromHeight() { return fromWidth() * 9 / 16; }

    var tl = gsap.timeline({
      scrollTrigger: {
        trigger: section, start: "top top", end: "+=900",
        pin: true, scrub: 0.5, anticipatePin: 1, invalidateOnRefresh: true
      }
    });
    // ÚNICO tween do vídeo: pequeno (medido) -> full-bleed, border-radius -> 0.
    tl.fromTo(video,
      { top: fromTop, left: fromLeft, width: fromWidth, height: fromHeight, borderRadius: 14, immediateRender: true },
      { top: 0, left: 0,
        width: function () { return window.innerWidth; },
        height: function () { return window.innerHeight; },
        borderRadius: 0, ease: "none", duration: 1 },
      0);
    // texto inicial cede espaço na primeira metade do pin
    if (inner) tl.to(inner, { opacity: 0, ease: "none", duration: 0.5 }, 0);
    // scrim + overlay só no trecho final (~70%+), com o vídeo já quase cheio
    if (scrim)   tl.fromTo(scrim,   { opacity: 0 },        { opacity: 1, ease: "none", duration: 0.3 }, 0.7);
    if (overlay) tl.fromTo(overlay, { opacity: 0, y: 30 }, { opacity: 1, y: 0, ease: "power2.out", duration: 0.28 }, 0.72);

    syncIncoBodyTop();

    return function () {
      tl.scrollTrigger && tl.scrollTrigger.kill();
      tl.kill();
      gsap.set(video, { clearProps: "top,left,width,height,borderRadius" });
      if (inner) gsap.set(inner, { clearProps: "opacity" });
      if (scrim) gsap.set(scrim, { clearProps: "opacity" });
      if (overlay) gsap.set(overlay, { clearProps: "opacity,transform" });
      syncIncoBodyTop();
    };
  });

  /* -------- refresh do ScrollTrigger no resize -------- */
  var _resizeT;
  window.addEventListener("resize", function () {
    clearTimeout(_resizeT);
    _resizeT = setTimeout(function () { ScrollTrigger.refresh(); renderParallaxNow(); syncIncoBodyTop(); }, 200);
  });

  /* -------- Professores: carrossel arrastável (click-drag no desktop) --------
     SEM GSAP/pin, independente da mecânica de Programas. Só desliza o scrollLeft
     do .professors-viewport (overflow-x nativo). Toque e trackpad já rolam sozinhos
     pelo overflow-x + scroll-snap do CSS; aqui habilitamos o arraste com o MOUSE.
     O clique nos links (LinkedIn) é preservado: se houve arraste (>6px) o clique é
     suprimido na fase de captura; clique sem arraste passa normal. */
  (function () {
    var vp = document.querySelector(".professors-viewport");
    if (!vp) return;
    var down = false, startX = 0, startScroll = 0, moved = 0;

    vp.addEventListener("mousedown", function (e) {
      if (e.button !== 0) return;            // só botão principal
      down = true; moved = 0;
      startX = e.clientX; startScroll = vp.scrollLeft;
      vp.classList.add("is-dragging");
      e.preventDefault();                    // sem seleção de texto / ghost-drag
    });
    window.addEventListener("mousemove", function (e) {
      if (!down) return;
      if (e.buttons === 0) { endDrag(); return; }   // soltou fora da janela
      var dx = e.clientX - startX;
      if (Math.abs(dx) > moved) moved = Math.abs(dx);
      vp.scrollLeft = startScroll - dx;
    });
    function endDrag() {
      if (!down) return;
      down = false;
      vp.classList.remove("is-dragging");    // reativa o scroll-snap → encaixa
    }
    window.addEventListener("mouseup", endDrag);
    /* captura o clique ANTES de chegar no link: se arrastou, cancela a navegação */
    vp.addEventListener("click", function (e) {
      if (moved > 6) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  }());

  /* -------- Professores: dots de paginação (mobile) --------
     Um dot por card. O dot ATIVO acompanha o scroll/swipe em tempo real: escuta o
     evento "scroll" do viewport, que dispara tanto no swipe touch quanto no drag do
     mouse (que altera scrollLeft). Tocar num dot rola suavemente até o card. Os dots
     só aparecem no mobile (CSS); no desktop o container é display:none e este JS
     segue rodando inofensivo (atualiza classes de elementos ocultos). */
  (function () {
    var vp = document.querySelector(".professors-viewport");
    var dotsWrap = document.querySelector(".professors-dots");
    if (!vp || !dotsWrap) return;
    var cards = Array.prototype.slice.call(vp.querySelectorAll(".prof-card"));
    if (!cards.length) return;

    function pad() { return parseFloat(getComputedStyle(vp).scrollPaddingLeft) || 0; }
    // posição do card i dentro do conteúdo rolável (independe do scroll atual)
    function cardLeft(card) { return vp.scrollLeft + (card.getBoundingClientRect().left - vp.getBoundingClientRect().left); }

    function scrollToCard(i) {
      var left = cardLeft(cards[i]) - pad();
      vp.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
    }

    var dots = cards.map(function (card, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-label", "Ir para o professor " + (i + 1));
      b.addEventListener("click", function () { scrollToCard(i); });
      dotsWrap.appendChild(b);
      return b;
    });

    function activeIndex() {
      // no fim do scroll o último card não alcança o gutter → força o último dot
      if (vp.scrollLeft + vp.clientWidth >= vp.scrollWidth - 2) return cards.length - 1;
      var gutter = vp.scrollLeft + pad();      // ponto de snap (início do card ativo)
      var best = 0, bestDist = Infinity;
      cards.forEach(function (card, i) {
        var d = Math.abs(cardLeft(card) - gutter);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      return best;
    }

    var cur = -1;
    function update() {
      var i = activeIndex();
      if (i === cur) return;
      cur = i;
      dots.forEach(function (d, k) {
        var on = k === i;
        d.classList.toggle("is-active", on);
        d.setAttribute("aria-selected", on ? "true" : "false");
      });
    }

    var ticking = false;
    vp.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { update(); ticking = false; });
    }, { passive: true });

    window.addEventListener("resize", function () { cur = -1; update(); });
    update();
  }());

  /* -------- Formulário de contato → API do site -------- */
  (function () {
    var form = document.getElementById("leadForm");
    if (!form) return;
    var btn = form.querySelector("button[type=submit]");
    var statusEl = document.getElementById("leadStatus");
    var sending = false;

    /* Atribuição de mídia paga: parâmetros UTM + ids de clique (Google/Meta).
       Captura da URL no load e PERSISTE na sessão, pra sobreviver a navegação por
       âncoras (#contato) até o envio. No submit, o que estiver na URL tem prioridade;
       senão usa o guardado (first-touch da sessão). */
    var UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "gad_source"];
    var STORE_KEY = "mm_utms";
    (function persistFromUrl() {
      try {
        var params = new URLSearchParams(location.search);
        var stored = {};
        try { stored = JSON.parse(sessionStorage.getItem(STORE_KEY) || "{}"); } catch (_) {}
        var changed = false;
        UTM_KEYS.forEach(function (k) {
          var v = params.get(k);
          if (v && !stored[k]) { stored[k] = v; changed = true; }  // não sobrescreve (first-touch)
        });
        if (changed) sessionStorage.setItem(STORE_KEY, JSON.stringify(stored));
      } catch (_) {}
    }());
    function getUTMs() {
      var stored = {};
      try { stored = JSON.parse(sessionStorage.getItem(STORE_KEY) || "{}"); } catch (_) {}
      var params;
      try { params = new URLSearchParams(location.search); } catch (_) { params = null; }
      var out = {};
      UTM_KEYS.forEach(function (k) {
        out[k] = (params && params.get(k)) || stored[k] || "";
      });
      return out;
    }

    /* Conversão no GA4 (gtag no HTML) e evento no dataLayer para gatilhos do GTM.
       Só valores fixos do formulário: nunca nome, e-mail ou WhatsApp.
       Atenção: se um dia o GA4 entrar também no GTM, não criar tag GA4 nesse
       evento, senão o lead conta em dobro. */
    function trackLead(interest) {
      var params = { form_id: "leadForm", lead_interest: interest };
      try {
        if (typeof window.gtag === "function") window.gtag("event", "generate_lead", params);
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ event: "lead_form_submit", form_id: params.form_id, lead_interest: interest });
      } catch (_) {}
    }

    function setStatus(msg, kind) {
      if (!statusEl) return;
      statusEl.textContent = msg || "";
      statusEl.hidden = !msg;
      statusEl.className = "lead-status" + (kind ? " lead-status--" + kind : "");
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (sending) return;
      if (!form.checkValidity()) { form.reportValidity(); return; }  // validação nativa (required)

      var data = {
        nome: form.nome.value.trim(),
        email: form.email.value.trim(),
        whatsapp: form.whatsapp.value.trim(),
        cargo: form.cargo.value.trim(),
        busca: form.busca.value,
        origem: "site market-masters",
        pagina: location.href,
        enviado_em: new Date().toISOString()
      };
      // acrescenta os UTMs / click ids como campos SEPARADOS (vazios quando não houver)
      var utms = getUTMs();
      UTM_KEYS.forEach(function (k) { data[k] = utms[k]; });
      var body = new URLSearchParams(data).toString();

      sending = true;
      var originalLabel = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = "<span>Enviando…</span>";
      setStatus("", "");

      function done(ok) {
        btn.innerHTML = originalLabel;
        btn.disabled = false;
        sending = false;
        if (ok) {
          trackLead(data.busca);
          form.reset();
          setStatus("Recebemos seus dados! Um consultor entra em contato em breve.", "ok");
        } else {
          setStatus("Não foi possível enviar agora. Tente novamente em instantes.", "err");
        }
      }

      fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: body
      }).then(function (res) { done(res.ok); }).catch(function () { done(false); });
    });
  }());

  /* Botões magnéticos: REMOVIDO (bug validado — o translate que seguia o
     cursor deslocava os botões da posição). Hover agora é 100% visual, via
     CSS (:hover de cor/borda/gradiente), sem movimento. */
})();

/* -------- vídeos de fundo (hero, in-company, contato) --------
   Fica fora do bloco principal de propósito: lá existe um `return` quando o
   GSAP não carrega, e os vídeos precisam funcionar mesmo assim.
   - preload="none" no HTML: nada é baixado até o vídeo entrar na tela.
   - Só começa depois do `load`, para não disputar banda com o primeiro paint.
   - Pausa quando sai da tela; volta a tocar quando entra.
   - Com "reduzir movimento" ou economia de dados ativos, fica só o pôster.
   - O pin do GSAP re-parenta a seção In-Company, e o navegador pausa um
     <video> removido do DOM. O handler de `pause` retoma se ele ainda estiver
     na tela. */
(function () {
  var videos = Array.prototype.slice.call(document.querySelectorAll("video.bg-video"));
  if (!videos.length) return;

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  if (reduceMotion || saveData || !("IntersectionObserver" in window)) return;

  function tryPlay(video) {
    var playing = video.play();
    if (playing && typeof playing.catch === "function") playing.catch(function () {});
  }

  function start() {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var video = entry.target;
        video.__inView = entry.isIntersecting;
        if (entry.isIntersecting) tryPlay(video);
        else video.pause();
      });
    }, { rootMargin: "200px 0px" });

    videos.forEach(function (video) {
      video.addEventListener("pause", function () {
        if (video.__inView && !document.hidden) requestAnimationFrame(function () { tryPlay(video); });
      });
      observer.observe(video);
    });
  }

  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
})();
