(function () {
  'use strict';

  const SHOP_WHATSAPP_INTL = '94718865022';

  // Footer copyright year
  const yearEl = document.getElementById('year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Mobile menu toggle
  const menuToggle = document.getElementById('menu-toggle');
  const mainNav = document.getElementById('main-nav');

  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
      const isOpen = mainNav.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });

    mainNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mainNav.classList.remove('is-open');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Mount future payment gateway slot if enabled in js/payment-gateway.js
  if (window.ChathuraPayments) {
    window.ChathuraPayments.mount(document.getElementById('online-payment-slot'));
  }

  // Render any real verified Google Reviews added by the owner in js/reviews.js
  const reviewsGrid = document.getElementById('featured-reviews-grid');
  const reviewsList = Array.isArray(window.CHATHURA_GOOGLE_REVIEWS)
    ? window.CHATHURA_GOOGLE_REVIEWS
    : [];
  if (reviewsGrid && reviewsList.length > 0) {
    reviewsList.forEach((rev) => {
      const card = document.createElement('article');
      card.className = 'glass-card review-quote-card';

      const stars = document.createElement('div');
      stars.className = 'review-stars';
      const count = Math.max(1, Math.min(5, Number(rev.rating) || 5));
      stars.textContent = '★'.repeat(count) + '☆'.repeat(5 - count);

      const quote = document.createElement('blockquote');
      quote.textContent = `"${rev.text}"`;

      const foot = document.createElement('footer');
      foot.textContent = rev.date ? `${rev.author} · ${rev.date}` : rev.author;

      card.appendChild(stars);
      card.appendChild(quote);
      card.appendChild(foot);
      reviewsGrid.appendChild(card);
    });
    reviewsGrid.hidden = false;
  }

  // Completed Orders Lightbox Viewer
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxCat = document.getElementById('lightbox-cat');
  const lightboxClose = document.getElementById('lightbox-close');

  function openLightbox(src, title, category) {
    if (!lightbox || !lightboxImg) return;
    lightboxImg.src = src;
    lightboxImg.alt = title || 'Completed customer order preview';
    if (lightboxTitle) lightboxTitle.textContent = title || '';
    if (lightboxCat) lightboxCat.textContent = category || '';
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
  }

  document.querySelectorAll('[data-lightbox]').forEach((card) => {
    const trigger = card.querySelector('.order-trigger');
    if (!trigger) return;
    trigger.addEventListener('click', () => {
      openLightbox(
        card.getAttribute('data-lightbox'),
        card.getAttribute('data-title'),
        card.getAttribute('data-category')
      );
    });
  });

  if (lightboxClose) {
    lightboxClose.addEventListener('click', closeLightbox);
  }
  document.querySelectorAll('[data-close-lightbox]').forEach((el) => {
    el.addEventListener('click', closeLightbox);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightbox && !lightbox.hidden) {
      closeLightbox();
    }
  });

  // Quick Quote Form -> formatted WhatsApp order inquiry
  const quoteForm = document.getElementById('quote-form');
  const feedbackEl = document.getElementById('form-feedback');
  const copyBtn = document.getElementById('copy-quote-btn');
  let lastBuiltMessage = '';

  function setFeedback(text, type) {
    if (!feedbackEl) return;
    feedbackEl.textContent = text;
    feedbackEl.classList.remove('is-error', 'is-success');
    if (type) feedbackEl.classList.add(type);
  }

  if (quoteForm) {
    quoteForm.addEventListener('submit', (event) => {
      event.preventDefault();

      const name = quoteForm.elements.name.value.trim();
      const phone = quoteForm.elements.phone.value.trim();
      const service = quoteForm.elements.service.value.trim();
      const material = quoteForm.elements.material.value.trim();
      const details = quoteForm.elements.details.value.trim();

      if (!name || !details) {
        setFeedback('Please enter your name and basic print details.', 'is-error');
        return;
      }

      const lines = [
        'Hello Chathura Printers, I would like a quote:',
        '',
        `Name: ${name}`,
      ];
      if (phone) lines.push(`Phone: ${phone}`);
      lines.push(`Service: ${service}`);
      if (material) lines.push(`Stock / Material: ${material}`);
      lines.push(`Details: ${details}`);

      lastBuiltMessage = lines.join('\n');
      const waUrl = `https://wa.me/${SHOP_WHATSAPP_INTL}?text=${encodeURIComponent(lastBuiltMessage)}`;

      window.open(waUrl, '_blank', 'noopener,noreferrer');
      setFeedback('Opening WhatsApp with your quote request. You can also copy the message below.', 'is-success');

      if (copyBtn) {
        copyBtn.hidden = false;
      }
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      if (!lastBuiltMessage) return;
      try {
        await navigator.clipboard.writeText(lastBuiltMessage);
        setFeedback('Quote message copied to clipboard.', 'is-success');
      } catch (_err) {
        setFeedback('Could not copy automatically — please send via WhatsApp at 071 886 5022.', 'is-error');
      }
    });
  }
})();
