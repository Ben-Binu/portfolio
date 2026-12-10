'use strict';

(function () {
  const EDITIONS = {
    titanium: {
      name: 'Nocturne Titanium',
      metalSubtitle: 'Grade-5 Titanium · Meteorite',
      basePrice: 118000,
      image: 'assets/images/edition-titanium.jpg',
      serial: 'NO. 07 / 25'
    },
    rose: {
      name: 'Solstice 18k Rose Gold',
      metalSubtitle: '18k 5N Rose Gold · Smoked Bronze',
      basePrice: 134000,
      image: 'assets/images/edition-rose.jpg',
      serial: 'NO. 04 / 25'
    },
    platinum: {
      name: 'Glacier 950 Platinum',
      metalSubtitle: '950 Platinum · Ice-Silver Guilloché',
      basePrice: 148000,
      image: 'assets/images/edition-platinum.jpg',
      serial: 'NO. 02 / 25'
    }
  };

  const STRAPS = {
    alligator: { name: 'Matte Obsidian Alligator', delta: 0 },
    rubber: { name: 'Vulcanized FKM Rubber', delta: -1200 },
    bracelet: { name: 'Brushed Metal Bracelet', delta: 6800 }
  };

  const CALIBRE_DATA = {
    tourbillon: {
      code: 'SUBSYSTEM 01 · ESCAPEMENT',
      title: 'Flying Tourbillon Cage',
      desc: 'Cantilevered entirely from beneath with no upper bridge obstructing the dial plane, the 0.34-gram titanium carriage completes one full rotation every 60 seconds to average positional gravity errors.',
      material: 'Grade-5 Titanium & 18k Gold Poising',
      tolerance: '± 0.002 mm Axial Concentricity',
      components: '67 Micro-Parts (0.34 g Total Mass)',
      note: '14 hours of gentian-wood specular black polishing on the cage arms.'
    },
    barrels: {
      code: 'SUBSYSTEM 02 · ENERGY STORAGE',
      title: 'Co-Axial Twin Barrels',
      desc: 'Two rapid-rotating mainspring barrels coupled in series deliver linear torque across 72 hours, preventing amplitude drop even as the tourbillon draws steady impulse energy.',
      material: 'Nivaflex NM Alloy & Rhodium Brass',
      tolerance: '± 0.004 mm Gear Tooth Profile',
      components: '48 Micro-Parts (Dual Ratchet Train)',
      note: 'Hand-snailing on barrel covers with gilded bevel chamfers.'
    },
    bridges: {
      code: 'SUBSYSTEM 03 · CHASSIS',
      title: 'Hand-Beveled Anglage Bridges',
      desc: 'German silver and Grade-5 bridges are skeletonized by wire EDM, then individually relieved with twelve sharp interior angles that no CNC spindle can reproduce.',
      material: 'Rhodium-Plated Maillechort & Gold Chatons',
      tolerance: '45° Mirror Chamfer Geometry',
      components: '9 Main Bridges & 33 Ruby Chatons',
      note: 'Côtes de Genève striping aligned continuously across adjoining plates.'
    },
    balance: {
      code: 'SUBSYSTEM 04 · OSCILLATOR',
      title: 'Silicon Free-Sprung Balance',
      desc: 'Oscillating at 28,800 vibrations per hour, the variable-inertia balance features four recessed gold timing weights and a diamagnetic silicon hairspring for isochronism.',
      material: 'Monocrystalline Silicon & Gold Inertia Blocks',
      tolerance: '−1 / +2 sec/day Chronometric Rate',
      components: '24 Micro-Parts (298° Nominal Amplitude)',
      note: 'Laser-etched Breguet overcoil profile stabilized across six positions.'
    }
  };

  const state = {
    edition: 'titanium',
    strap: 'alligator',
    view: 'dial',
    engraving: 'PIÈCE UNIQUE · GENÈVE',
    salon: 'Geneva',
    audioEnabled: false
  };

  // DOM References
  const siteHeader = document.getElementById('siteHeader');
  const scrollProgress = document.getElementById('scrollProgress');
  const heroSection = document.getElementById('hero');
  const heroImg = document.getElementById('heroImg');
  const genevaTimeReadout = document.getElementById('genevaTimeReadout');

  const hotspots = document.querySelectorAll('.hotspot');
  const dossierTabs = document.querySelectorAll('.dossier-tab');
  const dossierCode = document.getElementById('dossierCode');
  const dossierTitle = document.getElementById('dossierTitle');
  const dossierDesc = document.getElementById('dossierDesc');
  const dossierMaterial = document.getElementById('dossierMaterial');
  const dossierTolerance = document.getElementById('dossierTolerance');
  const dossierComponents = document.getElementById('dossierComponents');
  const dossierNote = document.getElementById('dossierNote');

  const studioStage = document.getElementById('studioStage');
  const stageSerialLabel = document.getElementById('stageSerialLabel');
  const stageMetalName = document.getElementById('stageMetalName');
  const stageStrapName = document.getElementById('stageStrapName');
  const dialView = document.getElementById('dialView');
  const casebackView = document.getElementById('casebackView');
  const viewTabs = document.querySelectorAll('.view-tab');
  const editionPhotos = document.querySelectorAll('.edition-photo');
  const editionOptions = document.querySelectorAll('.edition-option');
  const strapOptions = document.querySelectorAll('.strap-option');
  const engravingInput = document.getElementById('engravingInput');
  const engravingCount = document.getElementById('engravingCount');
  const previewCasebackBtn = document.getElementById('previewCasebackBtn');
  const casebackTopEngraving = document.getElementById('casebackTopEngraving');
  const casebackCustomEngraving = document.getElementById('casebackCustomEngraving');
  const summaryTotalPrice = document.getElementById('summaryTotalPrice');

  // Drawer DOM
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  const allocationDrawer = document.getElementById('allocationDrawer');
  const closeDrawerBtn = document.getElementById('closeDrawerBtn');
  const openDrawerBtns = document.querySelectorAll('.open-allocation-btn');
  const drawerPieceThumb = document.getElementById('drawerPieceThumb');
  const drawerSerial = document.getElementById('drawerSerial');
  const drawerEditionName = document.getElementById('drawerEditionName');
  const drawerStrapName = document.getElementById('drawerStrapName');
  const drawerEngravingPreview = document.getElementById('drawerEngravingPreview');
  const drawerPrice = document.getElementById('drawerPrice');
  const salonPills = document.querySelectorAll('.salon-pill');
  const allocationForm = document.getElementById('allocationForm');
  const allocationConfirmation = document.getElementById('allocationConfirmation');
  const confirmMessage = document.getElementById('confirmMessage');
  const confirmRefId = document.getElementById('confirmRefId');
  const resetDrawerBtn = document.getElementById('resetDrawerBtn');

  function formatCHF(amount) {
    return 'CHF ' + amount.toLocaleString('en-US');
  }

  // 1. Live Geneva Clock
  function updateGenevaClock() {
    try {
      const now = new Date();
      const timeStr = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Zurich',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(now);
      const tzPart = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Zurich',
        timeZoneName: 'short'
      }).formatToParts(now).find((p) => p.type === 'timeZoneName');
      const zone = tzPart ? tzPart.value : 'CET';
      genevaTimeReadout.textContent = `GENÈVE ${timeStr} ${zone}`;
    } catch {
      genevaTimeReadout.textContent = 'GENÈVE · RUE DU RHÔNE 42';
    }
  }
  updateGenevaClock();
  setInterval(updateGenevaClock, 1000);

  // 2. Header Scroll State + Scroll Progress Hairline
  function handleScroll() {
    const scrollY = window.scrollY || window.pageYOffset;
    if (scrollY > 28) {
      siteHeader.classList.add('is-scrolled');
    } else {
      siteHeader.classList.remove('is-scrolled');
    }

    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollY / docHeight) * 100)) : 0;
    scrollProgress.style.width = pct.toFixed(2) + '%';
  }
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  // 3. Unified Damped Scroll Choreography + Pointer Depth + Metrics Count-Up
  const heroEditorial = document.getElementById('heroEditorial');
  const heroFooterBar = document.getElementById('heroFooterBar');
  const calibreSection = document.getElementById('calibre');
  const calibreOpticalPlane = document.getElementById('calibreOpticalPlane');
  const calibreSheen = document.getElementById('calibreSheen');
  const configuratorSection = document.getElementById('configurator');
  const stageViewport = document.getElementById('stageViewport');
  const studioAmbient = document.getElementById('studioAmbient');
  const scrollGallery = document.getElementById('scrollGallery');
  const galleryMarqueeText = document.getElementById('galleryMarqueeText');
  const galleryTrack = document.getElementById('galleryTrack');
  const atelierSection = document.getElementById('atelier');
  const atelierImg = document.getElementById('atelierImg');
  const atelierEditorial = document.getElementById('atelierEditorial');
  const salonCard = document.getElementById('salonCard');

  function initScrollChoreography() {
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let targetScrollY = window.scrollY || window.pageYOffset;
    let smoothScrollY = targetScrollY;
    let targetHeroX = 0;
    let targetHeroY = 0;
    let heroX = 0;
    let heroY = 0;
    let targetTiltX = 0;
    let targetTiltY = 0;
    let tiltX = 0;
    let tiltY = 0;

    window.addEventListener('scroll', () => {
      targetScrollY = window.scrollY || window.pageYOffset;
    }, { passive: true });

    if (heroSection) {
      heroSection.addEventListener('mousemove', (e) => {
        const rect = heroSection.getBoundingClientRect();
        targetHeroX = -((e.clientX - rect.left) / rect.width - 0.5) * 18;
        targetHeroY = -((e.clientY - rect.top) / rect.height - 0.5) * 12;
      });
      heroSection.addEventListener('mouseleave', () => {
        targetHeroX = 0;
        targetHeroY = 0;
      });
    }

    if (stageViewport) {
      stageViewport.addEventListener('mousemove', (e) => {
        const rect = stageViewport.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        targetTiltY = nx * 9;
        targetTiltX = -ny * 7;
      });
      stageViewport.addEventListener('mouseleave', () => {
        targetTiltX = 0;
        targetTiltY = 0;
      });
    }

    function clamp(v, min, max) {
      return v < min ? min : v > max ? max : v;
    }

    function sectionProgress(el, viewH, scrollDelta) {
      if (!el) return 0.5;
      const rect = el.getBoundingClientRect();
      const adjustedTop = rect.top + scrollDelta;
      const total = viewH + rect.height;
      return total > 0 ? clamp((viewH - adjustedTop) / total, 0, 1) : 0.5;
    }

    function tick() {
      smoothScrollY += (targetScrollY - smoothScrollY) * 0.11;
      heroX += (targetHeroX - heroX) * 0.09;
      heroY += (targetHeroY - heroY) * 0.09;
      tiltX += (targetTiltX - tiltX) * 0.1;
      tiltY += (targetTiltY - tiltY) * 0.1;

      const viewH = window.innerHeight || 900;
      const scrollDelta = targetScrollY - smoothScrollY;

      // 1. Hero Parallax + Editorial Fade Drift
      if (heroSection && heroImg) {
        const heroH = heroSection.offsetHeight || viewH;
        const hp = clamp(smoothScrollY / heroH, 0, 1);
        heroImg.style.transform = `translate3d(${heroX.toFixed(1)}px, ${(hp * 95 + heroY).toFixed(1)}px, 0) scale(${(1.03 + hp * 0.13).toFixed(4)})`;
        if (heroEditorial) {
          heroEditorial.style.transform = `translate3d(0, ${(-hp * 65).toFixed(1)}px, 0)`;
          heroEditorial.style.opacity = (1 - hp * 0.85).toFixed(3);
        }
        if (heroFooterBar) {
          heroFooterBar.style.opacity = Math.max(0, 1 - hp * 2.2).toFixed(3);
        }
      }

      // 2. Calibre Optical Plane Glide + Specular Sheen Sweep
      if (calibreSection && calibreOpticalPlane) {
        const cp = sectionProgress(calibreSection, viewH, scrollDelta);
        const cy = (cp - 0.5) * -52;
        const cScale = 1.2 - cp * 0.08;
        calibreOpticalPlane.style.transform = `translate3d(0, ${cy.toFixed(1)}px, 0) scale(${cScale.toFixed(4)})`;
        if (calibreSheen) {
          calibreSheen.style.setProperty('--sheen-x', `${(10 + cp * 80).toFixed(1)}%`);
        }
      }

      // 3. Configurator Watch Levitation, Ambient Counter-Shift & 3D Tilt
      if (configuratorSection) {
        const cfgP = sectionProgress(configuratorSection, viewH, scrollDelta);
        const levY = (0.5 - cfgP) * 52;
        const levScale = 0.95 + Math.sin(cfgP * Math.PI) * 0.08;
        const levRotZ = (cfgP - 0.5) * 6;
        const watchTransform = `translate3d(0, ${levY.toFixed(1)}px, 0) scale(${levScale.toFixed(4)}) rotateZ(${levRotZ.toFixed(2)}deg) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;

        if (dialView) dialView.style.transform = watchTransform;
        if (casebackView) casebackView.style.transform = watchTransform;
        if (studioAmbient) {
          studioAmbient.style.transform = `translate3d(${((cfgP - 0.5) * -40).toFixed(1)}px, ${((cfgP - 0.5) * 40).toFixed(1)}px, 0)`;
        }
      }

      // 4. Scroll-Scrubbed Horizontal Gallery Band
      if (scrollGallery) {
        const gp = sectionProgress(scrollGallery, viewH, scrollDelta);
        if (galleryMarqueeText) {
          galleryMarqueeText.style.transform = `translate3d(${(-gp * 320).toFixed(1)}px, 0, 0)`;
        }
        if (galleryTrack) {
          galleryTrack.style.transform = `translate3d(${(140 - gp * 420).toFixed(1)}px, 0, 0)`;
        }
      }

      // 5. Geneva Atelier Parallax + Editorial Counter-Drift
      if (atelierSection) {
        const ap = sectionProgress(atelierSection, viewH, scrollDelta);
        if (atelierImg) {
          const ay = (ap - 0.5) * 60;
          const aScale = 1.22 - Math.sin(ap * Math.PI) * 0.06;
          atelierImg.style.transform = `translate3d(0, ${ay.toFixed(1)}px, 0) scale(${aScale.toFixed(4)})`;
        }
        if (atelierEditorial) {
          atelierEditorial.style.transform = `translate3d(0, ${((0.5 - ap) * 28).toFixed(1)}px, 0)`;
        }
      }

      // 6. Salon Spotlight Gentle Breathe
      if (salonCard) {
        const sp = sectionProgress(salonCard, viewH, scrollDelta);
        salonCard.style.transform = `scale(${(0.97 + Math.sin(sp * Math.PI) * 0.035).toFixed(4)})`;
      }

      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }
  initScrollChoreography();

  // Metrics Count-Up Animation
  const metricsBar = document.getElementById('metricsBar');
  const metricNums = document.querySelectorAll('.metric-num[data-count]');
  if (metricsBar && metricNums.length && 'IntersectionObserver' in window) {
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced) {
      const countObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            countObserver.unobserve(entry.target);
            const start = performance.now();
            const duration = 1100;

            function stepCounts(now) {
              const t = Math.min(1, (now - start) / duration);
              const eased = 1 - Math.pow(1 - t, 3);
              metricNums.forEach((el) => {
                const target = Number(el.dataset.count || 0);
                el.textContent = Math.round(target * eased).toLocaleString('en-US');
              });
              if (t < 1) requestAnimationFrame(stepCounts);
            }
            requestAnimationFrame(stepCounts);
          });
        },
        { threshold: 0.25 }
      );
      countObserver.observe(metricsBar);
    }
  }

  // 4. IntersectionObserver Scroll Reveals
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-inview');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-inview'));
  }

  // 5. Interactive Calibre S-09 Explorer
  function selectSubsystem(key) {
    const data = CALIBRE_DATA[key];
    if (!data) return;

    hotspots.forEach((btn) => {
      const active = btn.dataset.hotspot === key;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    dossierTabs.forEach((tab) => {
      const active = tab.dataset.hotspot === key;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    dossierCode.textContent = data.code;
    dossierTitle.textContent = data.title;
    dossierDesc.textContent = data.desc;
    dossierMaterial.textContent = data.material;
    dossierTolerance.textContent = data.tolerance;
    dossierComponents.textContent = data.components;
    dossierNote.textContent = data.note;
  }

  hotspots.forEach((btn) => {
    btn.addEventListener('click', () => selectSubsystem(btn.dataset.hotspot));
  });
  dossierTabs.forEach((tab) => {
    tab.addEventListener('click', () => selectSubsystem(tab.dataset.hotspot));
  });

  // 6. Real-Time 4 Hz Escapement Oscilloscope + Optional Web Audio Tick
  const oscCanvas = document.getElementById('oscilloscopeCanvas');
  const audioToggleBtn = document.getElementById('audioToggleBtn');
  const audioBtnLabel = document.getElementById('audioBtnLabel');
  const oscStateLabel = document.getElementById('oscStateLabel');

  let audioCtx = null;
  let tickTimer = null;
  let lastBeatTime = performance.now();
  let beatPolarity = 1;

  function triggerAcousticTick(accent) {
    if (!audioCtx || !state.audioEnabled) return;
    const now = audioCtx.currentTime;

    // Crisp horological pallet-stone impulse (high-Q metallic transient)
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 3950 : 3450, now);
    osc.frequency.exponentialRampToValueAtTime(1100, now + 0.016);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3600, now);
    filter.Q.setValueAtTime(4.2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(accent ? 0.09 : 0.065, now + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.025);
  }

  function toggleAudio() {
    state.audioEnabled = !state.audioEnabled;
    audioToggleBtn.classList.toggle('is-playing', state.audioEnabled);
    audioToggleBtn.setAttribute('aria-pressed', state.audioEnabled ? 'true' : 'false');

    if (state.audioEnabled) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass && !audioCtx) {
        audioCtx = new AudioContextClass();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      audioBtnLabel.textContent = 'Mute · 4 Hz Escapement';
      oscStateLabel.textContent = 'ACOUSTIC TICK LIVE';

      let step = 0;
      clearInterval(tickTimer);
      tickTimer = setInterval(() => {
        step += 1;
        lastBeatTime = performance.now();
        beatPolarity = step % 2 === 0 ? 1 : -1;
        triggerAcousticTick(step % 2 === 0);
      }, 125); // 8 beats/sec = 28,800 vph = 4 Hz
    } else {
      clearInterval(tickTimer);
      tickTimer = null;
      audioBtnLabel.textContent = 'Listen · 4 Hz Escapement';
      oscStateLabel.textContent = 'VISUAL TRACE ACTIVE';
    }
  }

  if (audioToggleBtn) {
    audioToggleBtn.addEventListener('click', toggleAudio);
  }

  if (oscCanvas && oscCanvas.getContext) {
    const ctx = oscCanvas.getContext('2d');
    let visualBeatTimer = 0;

    function renderOscilloscope(ts) {
      const w = oscCanvas.width;
      const h = oscCanvas.height;
      const mid = h / 2;

      if (!state.audioEnabled && ts - visualBeatTimer >= 125) {
        visualBeatTimer = ts;
        lastBeatTime = ts;
        beatPolarity *= -1;
      }

      ctx.clearRect(0, 0, w, h);

      // Subtle centerline
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, mid);
      ctx.lineTo(w, mid);
      ctx.stroke();

      // Draw scrolling 4 Hz Swiss lever impulse train
      ctx.strokeStyle = state.audioEnabled ? '#E4C392' : '#C8A97E';
      ctx.lineWidth = 1.35;
      ctx.beginPath();

      const samples = 220;
      const phaseOffset = (ts * 0.12) % 60;

      for (let i = 0; i <= samples; i++) {
        const x = (i / samples) * w;
        const pos = (x + phaseOffset) % 60;
        let amp = Math.sin(x * 0.04 + ts * 0.005) * 1.4;

        if (pos < 22) {
          const decay = Math.exp(-pos * 0.24);
          const ring = Math.sin(pos * 1.55) * 25 * decay;
          const polarity = Math.floor((x + phaseOffset) / 60) % 2 === 0 ? 1 : -1;
          amp += ring * polarity;
        }

        const y = mid + amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      requestAnimationFrame(renderOscilloscope);
    }

    requestAnimationFrame(renderOscilloscope);
  }

  // 7. Bespoke Edition Configurator
  function updateConfiguratorUI() {
    const ed = EDITIONS[state.edition];
    const st = STRAPS[state.strap];
    const total = ed.basePrice + st.delta;
    const cleanEngraving = (state.engraving || 'PIÈCE UNIQUE · GENÈVE').trim().toUpperCase();

    studioStage.dataset.metal = state.edition;
    stageSerialLabel.textContent = `EDITION ${ed.serial} · GENÈVE`;
    stageMetalName.textContent = ed.metalSubtitle;
    stageStrapName.textContent = st.name;

    editionPhotos.forEach((img) => {
      img.classList.toggle('is-visible', img.dataset.editionImg === state.edition);
    });

    editionOptions.forEach((btn) => {
      const selected = btn.dataset.edition === state.edition;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
    });

    strapOptions.forEach((btn) => {
      const selected = btn.dataset.strap === state.strap;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
    });

    casebackTopEngraving.textContent = `SÉVÉRIN GENÈVE · CALIBRE S-09 · ${ed.serial}`;
    casebackCustomEngraving.textContent = cleanEngraving || 'SÉVÉRIN GENÈVE';
    summaryTotalPrice.textContent = formatCHF(total);

    // Sync Drawer Summary
    drawerPieceThumb.src = ed.image;
    drawerPieceThumb.alt = `${ed.name} Calibre S-09`;
    drawerSerial.textContent = `CALIBRE S-09 · ${ed.serial}`;
    drawerEditionName.textContent = ed.name;
    drawerStrapName.textContent = st.name;
    drawerEngravingPreview.textContent = `Engraving: "${cleanEngraving || 'NONE'}"`;
    drawerPrice.textContent = formatCHF(total);
  }

  function setStageView(viewMode) {
    state.view = viewMode;
    viewTabs.forEach((tab) => {
      const active = tab.dataset.view === viewMode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    const showDial = viewMode === 'dial';
    dialView.classList.toggle('is-active', showDial);
    casebackView.classList.toggle('is-active', !showDial);
    casebackView.setAttribute('aria-hidden', showDial ? 'true' : 'false');
    if (previewCasebackBtn) {
      previewCasebackBtn.textContent = showDial ? 'Inspect Caseback' : 'View Dial Portrait';
    }
  }

  editionOptions.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.edition = btn.dataset.edition;
      updateConfiguratorUI();
    });
  });

  strapOptions.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.strap = btn.dataset.strap;
      updateConfiguratorUI();
    });
  });

  viewTabs.forEach((tab) => {
    tab.addEventListener('click', () => setStageView(tab.dataset.view));
  });

  if (previewCasebackBtn) {
    previewCasebackBtn.addEventListener('click', () => {
      setStageView(state.view === 'caseback' ? 'dial' : 'caseback');
      previewCasebackBtn.textContent = state.view === 'caseback' ? 'View Dial Portrait' : 'Inspect Caseback';
    });
  }

  engravingInput.addEventListener('input', () => {
    state.engraving = engravingInput.value;
    engravingCount.textContent = `${engravingInput.value.length} / 24`;
    updateConfiguratorUI();
  });

  updateConfiguratorUI();

  // 8. Private Allocation Concierge Drawer
  function openDrawer() {
    updateConfiguratorUI();
    drawerBackdrop.hidden = false;
    allocationDrawer.hidden = false;
    requestAnimationFrame(() => {
      drawerBackdrop.classList.add('is-open');
      allocationDrawer.classList.add('is-open');
    });
    document.body.style.overflow = 'hidden';
  }

  function closeDrawer() {
    drawerBackdrop.classList.remove('is-open');
    allocationDrawer.classList.remove('is-open');
    document.body.style.overflow = '';
    setTimeout(() => {
      if (!allocationDrawer.classList.contains('is-open')) {
        drawerBackdrop.hidden = true;
        allocationDrawer.hidden = true;
      }
    }, 360);
  }

  openDrawerBtns.forEach((btn) => {
    btn.addEventListener('click', openDrawer);
  });

  closeDrawerBtn.addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && allocationDrawer.classList.contains('is-open')) {
      closeDrawer();
    }
  });

  salonPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      state.salon = pill.dataset.salon;
      salonPills.forEach((p) => {
        const active = p === pill;
        p.classList.toggle('is-selected', active);
        p.setAttribute('aria-checked', active ? 'true' : 'false');
      });
    });
  });

  allocationForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const clientName = document.getElementById('clientName').value.trim() || 'Collector';
    const ed = EDITIONS[state.edition];
    const randomCode = Math.floor(1000 + Math.random() * 9000);

    confirmRefId.textContent = `SEV-S09-${randomCode}`;
    confirmMessage.textContent = `Thank you, ${clientName}. Your bespoke ${ed.name} (${ed.serial}) specification has been assigned to our ${state.salon} Salon director for private presentation.`;

    allocationForm.hidden = true;
    allocationConfirmation.hidden = false;
    const drawerContent = allocationDrawer.querySelector('.drawer-content');
    if (drawerContent) drawerContent.scrollTop = 0;
  });

  resetDrawerBtn.addEventListener('click', () => {
    allocationConfirmation.hidden = true;
    allocationForm.hidden = false;
  });
})();
