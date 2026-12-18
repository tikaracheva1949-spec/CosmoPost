(() => {
  'use strict';

  const SOUND_STORAGE_KEY = 'kosmopost-sound-enabled';
  const REQUEST_STORAGE_KEY = 'kosmopost-requests';

  // Укажите URL обработчика заявок (например, Formspree или ваш API), чтобы
  // получать заявки на стороне сервера. Пустое значение = демо-режим:
  // заявка сохраняется только в браузере посетителя.
  const FORM_ENDPOINT = '';
  const orderModal = document.getElementById('orderModal');
  const orderForm = document.getElementById('orderForm');
  const formStatus = document.getElementById('formStatus');
  const submitButton = document.getElementById('submitButton');
  const soundToggle = document.getElementById('soundToggle');
  const soundToggleText = document.getElementById('soundToggleText');
  const mobileToggle = document.getElementById('mobileToggle');
  const siteNav = document.getElementById('siteNav');
  const siteHeader = document.getElementById('siteHeader');
  const distanceInput = document.getElementById('distance');
  const modeInput = document.getElementById('modeInput');
  const modeButtons = document.querySelectorAll('[data-mode]');
  const estimateValue = document.getElementById('estimateValue');
  const estimateHint = document.getElementById('estimateHint');
  const demoNote = document.getElementById('demoNote');

  let deliveryMode = 'robot';

  if (demoNote) demoNote.hidden = Boolean(FORM_ENDPOINT);

  const sounds = {
    click: createSound('sounds/click.wav'),
    modalOpen: createSound('sounds/modal-open.wav'),
    submit: createSound('sounds/submit.wav'),
  };

  function createSound(src) {
    if (typeof Audio === 'undefined') return null;
    const audio = new Audio(src);
    audio.preload = 'auto';
    return audio;
  }

  function readSoundPreference() {
    try {
      return window.localStorage.getItem(SOUND_STORAGE_KEY) !== 'off';
    } catch (_error) {
      return true;
    }
  }

  function saveSoundPreference(enabled) {
    try {
      window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'on' : 'off');
    } catch (_error) {
      // Sound still works for this visit if storage is unavailable.
    }
  }

  let soundEnabled = readSoundPreference();

  function playSound(name) {
    if (!soundEnabled) return;
    const sound = sounds[name];
    if (!sound) return;

    try {
      sound.currentTime = 0;
      const playback = sound.play();
      if (playback && typeof playback.catch === 'function') {
        playback.catch(() => {
          // Browsers may block audio until a user gesture; controls remain usable.
        });
      }
    } catch (_error) {
      // Audio is an enhancement; the landing page remains fully functional.
    }
  }

  function updateSoundToggle() {
    if (!soundToggle) return;
    const action = soundEnabled ? 'Отключить звук' : 'Включить звук';
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.setAttribute('aria-label', action);
    soundToggle.title = action;
    if (soundToggleText) {
      soundToggleText.textContent = soundEnabled ? 'Звук включён' : 'Звук выключен';
    }
  }

  if (soundToggle) {
    soundToggle.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      saveSoundPreference(soundEnabled);
      updateSoundToggle();
      if (soundEnabled) playSound('click');
    });
  }
  updateSoundToggle();

  document.querySelectorAll('[data-sound-click]').forEach((element) => {
    element.addEventListener('click', () => playSound('click'));
  });

  // Live time estimate: robots are slower per kilometre, drones are faster.
  function updateEstimate() {
    if (!distanceInput || !estimateValue || !estimateHint) return;

    const distance = Number.parseFloat(String(distanceInput.value).replace(',', '.'));
    if (!Number.isFinite(distance) || distance < 0.5 || distance > 50) {
      estimateValue.textContent = '—';
      estimateHint.textContent = 'Укажите расстояние от 0,5 до 50 км';
      return;
    }

    const baseMinutes = deliveryMode === 'drone' ? 5 + 1.4 * distance : 10 + 3.2 * distance;
    const low = Math.max(3, Math.round(baseMinutes * 0.9));
    const high = Math.max(low + 2, Math.round(baseMinutes * 1.15));
    estimateValue.textContent = `${low}–${high} мин`;
    estimateHint.textContent = `${deliveryMode === 'drone' ? 'Дрон' : 'Робот'} · ${distance.toLocaleString('ru-RU')} км · без пробок`;
  }

  if (distanceInput) {
    distanceInput.addEventListener('input', updateEstimate);
  }

  function setDeliveryMode(mode) {
    deliveryMode = mode === 'drone' ? 'drone' : 'robot';
    modeButtons.forEach((item) => {
      const isActive = item.getAttribute('data-mode') === deliveryMode;
      item.classList.toggle('is-active', isActive);
      item.setAttribute('aria-pressed', String(isActive));
    });
    if (modeInput) modeInput.value = deliveryMode;
    updateEstimate();
  }

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => setDeliveryMode(button.getAttribute('data-mode')));
  });

  updateEstimate();

  // Modal opening, closing, focus and form submission.
  function clearFormErrors() {
    if (!orderForm) return;
    orderForm.querySelectorAll('[aria-invalid="true"]').forEach((field) => field.removeAttribute('aria-invalid'));
    orderForm.querySelectorAll('.is-invalid').forEach((field) => field.classList.remove('is-invalid'));
  }

  function clearFormStatus() {
    if (!formStatus) return;
    formStatus.textContent = '';
    formStatus.classList.remove('is-error', 'is-success');
  }

  function showFormStatus(message, type = 'error') {
    if (!formStatus) return;
    formStatus.textContent = message;
    formStatus.classList.remove('is-error', 'is-success');
    formStatus.classList.add(type === 'success' ? 'is-success' : 'is-error');
  }

  function saveDemoRequest(payload) {
    const record = {
      id: `KP-${Date.now().toString(36).toUpperCase()}`,
      createdAt: new Date().toISOString(),
      ...payload,
    };

    try {
      const stored = JSON.parse(window.localStorage.getItem(REQUEST_STORAGE_KEY) || '[]');
      const requests = Array.isArray(stored) ? stored : [];
      requests.push(record);
      window.localStorage.setItem(REQUEST_STORAGE_KEY, JSON.stringify(requests.slice(-20)));
    } catch (_error) {
      // Private browsing or disabled storage: the form still works for this visit.
    }
    return record.id;
  }

  function markInvalidFields() {
    if (!orderForm) return;
    orderForm.querySelectorAll('input').forEach((field) => {
      const invalid = !field.checkValidity();
      field.setAttribute('aria-invalid', String(invalid));
      field.classList.toggle('is-invalid', invalid);
    });
  }

  function openModal() {
    if (!orderModal) return;
    clearFormErrors();
    clearFormStatus();
    updateEstimate();
    closeMobileNav();

    if (!orderModal.open) orderModal.showModal();
    document.body.classList.add('modal-open');
    playSound('modalOpen');

    const firstField = orderModal.querySelector('input');
    if (firstField) firstField.focus();
  }

  function closeModal() {
    if (!orderModal || !orderModal.open) return;
    orderModal.close();
  }

  document.querySelectorAll('[data-open-modal]').forEach((trigger) => {
    trigger.addEventListener('click', () => openModal());
  });

  document.querySelectorAll('[data-close-modal]').forEach((trigger) => {
    trigger.addEventListener('click', () => closeModal());
  });

  if (orderModal) {
    orderModal.addEventListener('close', () => {
      document.body.classList.remove('modal-open');
      clearFormErrors();
    });

    orderModal.addEventListener('cancel', () => {
      playSound('click');
    });

    // A click on the dialog backdrop closes it; clicks inside the card stay open.
    orderModal.addEventListener('click', (event) => {
      if (event.target !== orderModal) return;
      playSound('click');
      closeModal();
    });
  }

  if (orderForm) {
    orderForm.addEventListener('input', (event) => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement)) return;
      field.removeAttribute('aria-invalid');
      field.classList.remove('is-invalid');
      if (formStatus && formStatus.classList.contains('is-error')) clearFormStatus();
    });

    orderForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearFormStatus();
      clearFormErrors();

      if (!orderForm.checkValidity()) {
        markInvalidFields();
        showFormStatus('Проверьте заполнение обязательных полей и формат данных.');
        orderForm.reportValidity();
        return;
      }

      const formData = new FormData(orderForm);
      const payload = Object.fromEntries(formData.entries());
      const originalButtonText = submitButton ? submitButton.textContent : '';

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Отправляем…';
      }
      showFormStatus('Отправляем заявку…', 'success');
      if (formStatus) formStatus.classList.remove('is-success');

      try {
        let successMessage;

        if (FORM_ENDPOINT) {
          const response = await fetch(FORM_ENDPOINT, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify(payload),
          });

          let result = {};
          try {
            result = await response.json();
          } catch (_error) {
            result = {};
          }

          if (!response.ok && !result.ok) {
            throw new Error(result.message || 'Не удалось отправить заявку. Попробуйте ещё раз.');
          }
          successMessage = result.message || 'Заявка принята. Куратор свяжется с вами, уточнит детали и подготовит расчёт.';
        } else {
          const requestId = saveDemoRequest(payload);
          successMessage = `Заявка ${requestId} подготовлена. Демо-режим GitHub Pages: данные сохранены в браузере. Для приёма заявок подключите обработчик в js/main.js.`;
        }

        orderForm.reset();
        setDeliveryMode('robot');
        clearFormErrors();
        showFormStatus(successMessage, 'success');
        playSound('submit');
      } catch (error) {
        const message = error instanceof Error && error.message
          ? error.message
          : 'Не удалось отправить заявку. Попробуйте ещё раз.';
        showFormStatus(message, 'error');
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = originalButtonText || 'Рассчитать доставку';
        }
      }
    });
  }

  // Responsive navigation.
  function closeMobileNav() {
    if (!mobileToggle || !siteNav) return;
    mobileToggle.setAttribute('aria-expanded', 'false');
    mobileToggle.setAttribute('aria-label', 'Открыть меню');
    siteNav.classList.remove('is-open');
  }

  function openMobileNav() {
    if (!mobileToggle || !siteNav) return;
    mobileToggle.setAttribute('aria-expanded', 'true');
    mobileToggle.setAttribute('aria-label', 'Закрыть меню');
    siteNav.classList.add('is-open');
  }

  if (mobileToggle && siteNav) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = mobileToggle.getAttribute('aria-expanded') === 'true';
      if (isOpen) closeMobileNav(); else openMobileNav();
      playSound('click');
    });

    siteNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => closeMobileNav());
    });

    document.addEventListener('click', (event) => {
      if (mobileToggle.getAttribute('aria-expanded') !== 'true') return;
      if (siteHeader && siteHeader.contains(event.target)) return;
      closeMobileNav();
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 820) closeMobileNav();
    });
  }
})();
