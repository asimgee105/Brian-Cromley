(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  /* Scroll progress & sticky header */
  const header = $('.site-header');
  const progress = $('.scroll-progress');
  const onScroll = () => {
    const y = window.scrollY || 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.transform = `scaleX(${max > 0 ? Math.min(y / max, 1) : 0})`;
    if (header) header.classList.toggle('scrolled', y > 24);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* Mobile Drawer */
  const burger = $('#burger'), drawer = $('#mobileDrawer'), drawerClose = $('#drawerClose');
  const setDrawer = open => {
    if (!drawer || !burger) return;
    drawer.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    burger.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open && drawerClose) drawerClose.focus();
  };
  if (burger) burger.addEventListener('click', () => setDrawer(true));
  if (drawerClose) drawerClose.addEventListener('click', () => setDrawer(false));
  if (drawer) $$('a', drawer).forEach(a => a.addEventListener('click', () => setDrawer(false)));

  /* Subtle Reveal Observer */
  const reveals = $$('.reveal');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    reveals.forEach(el => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.08 });
    reveals.forEach(el => {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.96) el.classList.add('in');
      else io.observe(el);
    });
  }

  /* Copy Referral URL */
  $$('[data-copy-ref]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const url = btn.dataset.copyRef || 'https://xabclub.com/signup?referer_id=Rockstar';
      const orig = btn.innerHTML;
      try { await navigator.clipboard.writeText(url); }
      catch {
        const inp = document.createElement('input');
        inp.value = url; document.body.appendChild(inp); inp.select(); document.execCommand('copy'); inp.remove();
      }
      btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied Rockstar URL';
      setTimeout(() => { btn.innerHTML = orig; }, 2200);
    });
  });

  /* Lightbox / Study Brief Modal */
  const modal = $('#guideModal'), mTitle = $('#guideModalTitle'), mMeta = $('#guideModalMeta'), mBody = $('#guideModalBody'), mClose = $('#guideModalClose');
  const closeModal = () => {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };
  if (modal) {
    if (mClose) mClose.addEventListener('click', closeModal);
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
    $$('[data-guide-title]').forEach(tr => {
      const openM = async () => {
        if (mTitle) mTitle.textContent = tr.dataset.guideTitle || '';
        if (mMeta) mMeta.textContent = tr.dataset.guideMeta || '';
        const img = tr.dataset.guideImg;
        const vid = tr.dataset.guideVideo;
        let hasVid = false;
        if (vid) {
          try {
            const res = await fetch('assets/videos/manifest.json');
            if (res.ok) {
              const data = await res.json();
              const base = vid.split('/').pop();
              hasVid = Array.isArray(data.videos) && (data.videos.includes(base) || data.videos.includes(vid));
            }
          } catch {}
        }
        if (mBody) {
          let mediaHtml = '';
          if (hasVid) {
            mediaHtml = `<video autoplay muted playsinline controls preload="auto"${img ? ` poster="${img}"` : ''} style="width:100%;max-height:58vh;border-radius:10px;margin-bottom:14px;background:#07080b;"><source src="${vid}" type="video/mp4"></video>`;
          } else if (img) {
            mediaHtml = `<img src="${img}" alt="${(tr.dataset.guideTitle || '').replace(/"/g, '&quot;')}" style="width:100%;max-height:58vh;object-fit:contain;border-radius:10px;margin-bottom:14px;">`;
          }
          mBody.innerHTML = mediaHtml + `<p class="prose" style="margin:0;">${tr.dataset.guideBody || ''}</p>`;
        }
        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
      };
      tr.addEventListener('click', openM);
      tr.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openM(); } });
    });
  }

  /* Registration / Inquiry Form (Join Now & Contact Pages) */
  const form = $('#contactForm'), fb = $('#formFeedback');
  if (form && fb) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      const name = String(fd.get('full_name') || '').trim();
      const subj = String(fd.get('subject') || 'Team & Platform Inquiry').trim();
      fb.style.display = 'block';
      fb.innerHTML = `<strong>Thank you, ${name.replace(/[<>&]/g, '')}.</strong> Your inquiry (${subj.replace(/[<>&]/g, '')}) is validated and ready for Brian Cromley’s team.`;
      form.reset();
    });
  }

  /* Category Filter Tabs (Events & Media Galleries) */
  $$('[data-filter-group]').forEach(bar => {
    const targetId = bar.dataset.filterGroup;
    const scope = targetId ? document.getElementById(targetId) : document;
    if (!scope) return;
    const buttons = $$('.filter-tab', bar);
    const items = $$('[data-cat]', scope);
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.filter || 'all';
        buttons.forEach(b => b.classList.toggle('active', b === btn));
        items.forEach(el => {
          const cats = (el.dataset.cat || '').split(/\s+/);
          el.style.display = (val === 'all' || cats.includes(val)) ? '' : 'none';
        });
      });
    });
  });

  /* AI Assistant Drawer */
  const aBtn = $('#assistantToggle'), aDraw = $('#assistantDrawer'), aClose = $('#assistantClose'), aMsg = $('#assistantMsg');
  const setA = open => {
    if (!aDraw || !aBtn) return;
    aDraw.classList.toggle('open', open);
    aDraw.setAttribute('aria-hidden', String(!open));
    aBtn.setAttribute('aria-expanded', String(open));
  };
  if (aBtn && aDraw) {
    aBtn.addEventListener('click', () => setA(!aDraw.classList.contains('open')));
    if (aClose) aClose.addEventListener('click', () => setA(false));
    $$('.assistant-q', aDraw).forEach(q => q.addEventListener('click', () => { if (aMsg) aMsg.textContent = q.dataset.ans || ''; }));
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (drawer?.classList.contains('open')) setDrawer(false);
      if (aDraw?.classList.contains('open')) setA(false);
      if (modal?.classList.contains('open')) closeModal();
    }
  });
})();
