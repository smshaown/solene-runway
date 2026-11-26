/**
 * Solène — Resort 2027 Runway First Section GSAP Controller
 */
(() => {
  "use strict";

  const LOOKS = window.SOLENE_LOOKS || [];
  if (!LOOKS.length || typeof window.gsap === "undefined") return;

  const root = document.getElementById("rwRoot");
  const stage = document.getElementById("rwStage");
  const numeralTrack = document.getElementById("numeralTrack");
  const lookIndexLabel = document.getElementById("lookIndexLabel");
  const lookName = document.getElementById("lookName");
  const lookLine = document.getElementById("lookLine");
  const lookTotal = document.getElementById("lookTotal");
  const addLookBtn = document.getElementById("addLookBtn");
  const piecesList = document.getElementById("rwPiecesList");
  const ticksWrap = document.getElementById("rwTicks");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");

  // Bag & Toast
  const bagTrigger = document.getElementById("bagTrigger");
  const bagCountEl = document.getElementById("bagCount");
  const bagDrawer = document.getElementById("bagDrawer");
  const closeBagBtn = document.getElementById("closeBagBtn");
  const bagEmpty = document.getElementById("bagEmpty");
  const bagItems = document.getElementById("bagItems");
  const bagFoot = document.getElementById("bagFoot");
  const bagSubtotal = document.getElementById("bagSubtotal");
  const checkoutBtn = document.getElementById("checkoutBtn");
  const toastEl = document.getElementById("rwToast");
  const toastMsg = document.getElementById("toastMsg");
  const toastViewBag = document.getElementById("toastViewBag");
  const srAnnouncer = document.getElementById("srAnnouncer");

  const state = {
    activeIndex: 0,
    progress: 0,
    bag: [],
    isBagOpen: false,
  };

  const figureEls = [];
  const tickBtns = [];
  let railTween = null;
  let toastTimer = null;

  const reducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const formatUSD = (n) => `$${n}`;

  const getLookTotal = (look) =>
    look.pieces.reduce((sum, p) => sum + p.price, 0);

  function wrapDiff(raw, total) {
    let d = ((raw % total) + total) % total;
    if (d > total / 2) d -= total;
    return d;
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    toastMsg.textContent = message;
    toastEl.hidden = false;
    gsap.killTweensOf(toastEl);

    if (reducedMotion()) {
      gsap.set(toastEl, { autoAlpha: 1, y: 0 });
    } else {
      gsap.fromTo(
        toastEl,
        { autoAlpha: 0, y: -18, scale: 0.94 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.6)" }
      );
    }

    toastTimer = setTimeout(() => {
      gsap.to(toastEl, {
        autoAlpha: 0,
        y: -12,
        duration: 0.35,
        onComplete: () => {
          toastEl.hidden = true;
        },
      });
    }, 3000);
  }

  /* ========================================================================
     1. Build Stage Figures & Stepper Ticks
     ======================================================================== */
  function buildDOM() {
    LOOKS.forEach((look, idx) => {
      // Runway Figure
      const fig = document.createElement("div");
      fig.className = "rw-figure";
      fig.setAttribute("aria-hidden", idx === 0 ? "false" : "true");

      const lean = document.createElement("div");
      lean.className = "rw-lean";

      const shadow = document.createElement("span");
      shadow.className = "rw-shadow";

      const body = document.createElement("div");
      body.className = "rw-body";

      const refl = document.createElement("img");
      refl.className = "rw-refl";
      refl.src = look.modelImage;
      refl.alt = "";
      refl.draggable = false;

      const img = document.createElement("img");
      img.className = "rw-img";
      img.src = look.modelImage;
      img.alt = look.alt;
      img.draggable = false;

      body.appendChild(refl);
      body.appendChild(img);

      // Interactive Hotspots
      look.spots.forEach((spot, k) => {
        const piece = look.pieces[k];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `rw-spot${spot.leftSide ? " rw-spot--left" : ""}`;
        btn.style.left = spot.left;
        btn.style.top = spot.top;
        btn.style.setProperty("--k", String(k));
        btn.setAttribute("aria-label", `${piece.title}, ${formatUSD(piece.price)}`);
        btn.innerHTML = `<i></i><span class="rw-tag">${piece.title} · ${formatUSD(piece.price)}</span>`;

        btn.addEventListener("mouseenter", () => highlightPiece(k, true));
        btn.addEventListener("mouseleave", () => highlightPiece(k, false));
        btn.addEventListener("focus", () => highlightPiece(k, true));
        btn.addEventListener("blur", () => highlightPiece(k, false));

        body.appendChild(btn);
      });

      lean.appendChild(shadow);
      lean.appendChild(body);
      fig.appendChild(lean);

      fig.addEventListener("click", (e) => {
        if (e.target.closest(".rw-spot")) return;
        if (idx !== state.activeIndex) {
          goToLook(idx);
        }
      });

      fig.addEventListener("mouseenter", () => {
        if (idx === state.activeIndex || root.classList.contains("is-drag") || reducedMotion()) return;
        gsap.to(fig, {
          filter: "blur(0px)",
          autoAlpha: 1,
          duration: 0.45,
          ease: "power2.out",
          overwrite: "auto",
        });
      });

      fig.addEventListener("mouseleave", () => {
        if (idx === state.activeIndex || reducedMotion()) return;
        renderRunway();
      });

      stage.appendChild(fig);
      figureEls.push(fig);

      // Stepper Tick
      const tick = document.createElement("button");
      tick.type = "button";
      tick.setAttribute("role", "tab");
      tick.setAttribute("aria-selected", idx === 0 ? "true" : "false");
      tick.setAttribute("aria-label", `Look ${idx + 1}, ${look.name}`);
      tick.innerHTML = "<i></i>";
      tick.addEventListener("click", () => goToLook(idx));
      ticksWrap.appendChild(tick);
      tickBtns.push(tick);
    });
  }

  function highlightPiece(pieceIdx, active) {
    const cards = piecesList.querySelectorAll(".rw-piece");
    const frontSpots = stage.querySelectorAll(".rw-figure.is-front .rw-spot");
    if (cards[pieceIdx]) cards[pieceIdx].classList.toggle("is-hot", active);
    if (frontSpots[pieceIdx]) frontSpots[pieceIdx].classList.toggle("is-hot", active);
  }

  /* ========================================================================
     2. 3D Diagonal Runway Rail Renderer (GSAP-driven)
     ======================================================================== */
  function renderRunway() {
    const total = LOOKS.length;
    const progress = state.progress;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw <= 820;

    figureEls.forEach((fig, idx) => {
      // Forward circular slot: 0 = front, 1..3.5 = receding right, -1.5..0 = zooming past left
      let slot = ((idx - progress) % total + total) % total;
      if (slot >= total - 1.5) slot -= total;

      let xVw, ySvh, scale, blurPx, opacity, zIndex;

      if (slot < 0) {
        // Outgoing figure zooming past camera to the left (clamped at slot = -1)
        const t = Math.min(1, Math.abs(slot));
        xVw = (mobile ? -48 : -25) * t;
        ySvh = (mobile ? 5 : 8) * t;
        scale = 1 + (mobile ? 0.5 : 0.42) * t;
        blurPx = 12 * t;
        opacity = Math.max(0, 1 - t * 1.15);
        zIndex = 30;
      } else {
        const d = slot;
        if (mobile) {
          if (d <= 1) {
            xVw = 36 * d;
            ySvh = -3 * d;
            scale = 1 - 0.34 * d;
            blurPx = 2 * d;
            opacity = 1;
          } else if (d <= 2) {
            const k = d - 1;
            xVw = 36 + 19 * k;
            ySvh = -3 - 3 * k;
            scale = 0.66 - 0.2 * k;
            blurPx = 2 + 3 * k;
            opacity = 1 - 0.15 * k;
          } else if (d <= 3) {
            const k = d - 2;
            xVw = 55 + 13 * k;
            ySvh = -6 - 2 * k;
            scale = 0.46 - 0.12 * k;
            blurPx = 5 + 4 * k;
            opacity = Math.max(0, 0.85 * (1 - k));
          } else {
            xVw = 68;
            ySvh = -8;
            scale = 0.34;
            blurPx = 9;
            opacity = 0;
          }
        } else {
          if (d <= 1) {
            xVw = 18 * d;
            ySvh = -5 * d;
            scale = 1 - 0.28 * d;
            blurPx = 2 * d;
            opacity = 1;
          } else if (d <= 2) {
            const k = d - 1;
            xVw = 18 + 10.5 * k;
            ySvh = -5 - 4.5 * k;
            scale = 0.72 - 0.19 * k;
            blurPx = 2 + 3 * k;
            opacity = 1 - 0.08 * k;
          } else if (d <= 3) {
            const k = d - 2;
            xVw = 28.5 + 7 * k;
            ySvh = -9.5 - 3.5 * k;
            scale = 0.53 - 0.13 * k;
            blurPx = 5 + 4 * k;
            opacity = 0.92 - 0.22 * k;
          } else {
            const k = Math.min(1, (d - 3) * 2);
            xVw = 35.5 + 4 * k;
            ySvh = -13 - 2 * k;
            scale = 0.4 - 0.06 * k;
            blurPx = 9 + 3 * k;
            opacity = Math.max(0, 0.7 * (1 - k));
          }
        }
        zIndex = Math.round(20 - d * 4);
      }

      const isFront = Math.abs(wrapDiff(idx - state.activeIndex, total)) < 0.01 && Math.abs(slot) < 0.35;
      fig.classList.toggle("is-front", isFront);
      fig.setAttribute("aria-hidden", isFront ? "false" : "true");
      fig.style.cursor = !isFront && opacity > 0.2 ? "pointer" : "default";
      fig.style.pointerEvents = opacity < 0.05 ? "none" : "auto";

      gsap.set(fig, {
        xPercent: -50,
        x: (xVw / 100) * vw,
        y: (ySvh / 100) * vh,
        scale,
        autoAlpha: opacity,
        filter: `blur(${blurPx.toFixed(2)}px)`,
        zIndex,
      });
    });
  }

  /* ========================================================================
     3. Look Switch, Numeral Scroll & Piece Cards
     ======================================================================== */
  function renderPieces(look, animate = true) {
    piecesList.setAttribute("aria-label", `Pieces in look ${look.number}`);
    piecesList.innerHTML = "";

    look.pieces.forEach((piece, k) => {
      const li = document.createElement("li");
      li.className = "rw-piece";

      const sizeMarkup = piece.sizes.length
        ? `<label class="rw-size">
             <span class="rw-sr">Size of ${piece.title}</span>
             <select aria-label="Size of ${piece.title}">
               ${piece.sizes
                 .map(
                   (s) =>
                     `<option value="${s.label}" ${s.disabled ? "disabled" : ""}>${s.label}</option>`
                 )
                 .join("")}
             </select>
           </label>`
        : `<span class="rw-one">One size</span>`;

      li.innerHTML = `
        <span class="rw-thumb"><img src="${piece.thumb}" alt="" loading="lazy" /></span>
        <div class="rw-info">
          <p class="rw-no">${piece.code}</p>
          <h3>${piece.title}</h3>
          <p class="rw-price">
            <b>${formatUSD(piece.price)}</b>
            ${piece.oldPrice ? `<s>${formatUSD(piece.oldPrice)}</s>` : ""}
          </p>
          <div class="rw-buy">
            ${sizeMarkup}
            <button type="button" class="rw-add" aria-label="Add ${piece.title} to bag">+</button>
          </div>
        </div>
      `;

      li.addEventListener("mouseenter", () => highlightPiece(k, true));
      li.addEventListener("mouseleave", () => highlightPiece(k, false));

      li.querySelector(".rw-add").addEventListener("click", () => {
        const select = li.querySelector("select");
        const size = select ? select.value : "One size";
        addToBag([{ title: piece.title, price: piece.price, size, look: look.name }]);
        showToast(`Added ${piece.title} (${size})`);
      });

      piecesList.appendChild(li);
    });

    if (animate && !reducedMotion()) {
      gsap.fromTo(
        piecesList.querySelectorAll(".rw-piece"),
        { x: 40, autoAlpha: 0 },
        {
          x: 0,
          autoAlpha: 1,
          duration: 0.9,
          stagger: 0.09,
          delay: 0.22,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }
  }

  function renderLookMeta(look, animate = true) {
    lookIndexLabel.textContent = `Look ${look.number}`;
    lookName.textContent = look.name;
    lookLine.textContent = look.line;
    lookTotal.textContent = formatUSD(getLookTotal(look));

    if (animate && !reducedMotion()) {
      gsap.fromTo(
        lookName,
        { yPercent: 105 },
        { yPercent: 0, duration: 1.05, delay: 0.08, ease: "power3.out" }
      );
      gsap.fromTo(
        [lookLine, addLookBtn],
        { y: 24, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.9,
          stagger: 0.07,
          delay: 0.14,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }
  }

  function goToLook(targetIdx, { instant = false } = {}) {
    const total = LOOKS.length;
    const normalized = ((targetIdx % total) + total) % total;
    const prevIdx = state.activeIndex;
    const look = LOOKS[normalized];

    state.activeIndex = normalized;
    root.style.setProperty("--tone", look.tone);

    tickBtns.forEach((btn, i) => {
      btn.setAttribute("aria-selected", i === normalized ? "true" : "false");
    });

    if (reducedMotion() || instant) {
      gsap.set(numeralTrack, { y: `${-normalized * 0.78}em` });
    } else {
      gsap.to(numeralTrack, {
        y: `${-normalized * 0.78}em`,
        duration: 1.15,
        ease: "power4.inOut",
      });
    }

    renderLookMeta(look, !instant && prevIdx !== normalized);
    renderPieces(look, !instant && prevIdx !== normalized);

    if (railTween) railTween.kill();

    if (instant || reducedMotion()) {
      state.progress = normalized;
      renderRunway();
    } else {
      const delta = wrapDiff(normalized - state.progress, total);
      railTween = gsap.to(state, {
        progress: state.progress + delta,
        duration: 1.25,
        ease: "power4.inOut",
        onUpdate: renderRunway,
        onComplete: () => {
          state.progress = normalized;
          renderRunway();
        },
      });
    }

    srAnnouncer.textContent = `Look ${look.number} of ${total}: ${look.name}`;
  }

  /* ========================================================================
     4. Drag & Parallax Lean Controls
     ======================================================================== */
  function initInteractions() {
    let down = false;
    let startX = 0;
    let startProg = 0;
    let dragged = false;
    let pointerId = null;
    let clickedFigIdx = -1;

    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".rw-spot")) return;
      down = true;
      dragged = false;
      startX = e.clientX;
      startProg = state.progress;
      pointerId = e.pointerId;
      const fig = e.target.closest(".rw-figure");
      clickedFigIdx = fig ? figureEls.indexOf(fig) : -1;
      if (railTween) railTween.kill();
    });

    stage.addEventListener("pointermove", (e) => {
      if (down) {
        const dx = e.clientX - startX;
        if (!dragged && Math.abs(dx) > 6) {
          dragged = true;
          root.classList.add("is-drag");
          if (pointerId !== null) {
            try {
              stage.setPointerCapture(pointerId);
            } catch {}
          }
        }
        if (dragged) {
          state.progress = startProg - dx / 260;
          renderRunway();
        }
      } else if (!reducedMotion()) {
        // Subtle parallax lean on pointer hover
        const normX = (e.clientX / window.innerWidth - 0.5) * 2;
        stage.querySelectorAll(".rw-lean").forEach((el, idx) => {
          const depth = Math.abs(wrapDiff(idx - state.activeIndex, LOOKS.length));
          el.style.transform = `translateX(${(-normX * depth * 7).toFixed(1)}px)`;
        });
      }
    });

    const endDrag = (e) => {
      if (!down) return;
      down = false;
      root.classList.remove("is-drag");
      if (stage.hasPointerCapture(e.pointerId)) {
        stage.releasePointerCapture(e.pointerId);
      }
      if (dragged) {
        goToLook(Math.round(state.progress));
      } else if (clickedFigIdx !== -1 && clickedFigIdx !== state.activeIndex) {
        goToLook(clickedFigIdx);
      }
    };

    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);

    prevBtn.addEventListener("click", () => goToLook(state.activeIndex - 1));
    nextBtn.addEventListener("click", () => goToLook(state.activeIndex + 1));

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.isBagOpen) {
        closeBag();
        return;
      }
      if (state.isBagOpen) return;
      if (e.key === "ArrowRight") goToLook(state.activeIndex + 1);
      if (e.key === "ArrowLeft") goToLook(state.activeIndex - 1);
    });

    window.addEventListener("resize", () => requestAnimationFrame(renderRunway));
  }

  /* ========================================================================
     5. Bag Management & Entrance Animation
     ======================================================================== */
  function addToBag(items) {
    state.bag.push(...items);
    updateBagUI(true);
  }

  function updateBagUI(pop = false) {
    bagCountEl.textContent = String(state.bag.length);
    bagTrigger.setAttribute("aria-label", `Bag, ${state.bag.length} items`);
    if (pop && !reducedMotion()) {
      gsap.fromTo(bagCountEl, { scale: 1.4 }, { scale: 1, duration: 0.45, ease: "elastic.out(1,0.5)" });
    }

    bagItems.innerHTML = "";
    if (!state.bag.length) {
      bagEmpty.hidden = false;
      bagFoot.hidden = true;
      return;
    }

    bagEmpty.hidden = true;
    bagFoot.hidden = false;
    let total = 0;

    state.bag.forEach((item, i) => {
      total += item.price;
      const li = document.createElement("li");
      li.className = "rw-bag-item";
      li.innerHTML = `
        <div>
          <h4>${item.title}</h4>
          <p>${item.look} · ${item.size}</p>
        </div>
        <div>
          <span>${formatUSD(item.price)}</span>
          <button type="button" class="rw-bag-remove">Remove</button>
        </div>
      `;
      li.querySelector(".rw-bag-remove").addEventListener("click", () => {
        state.bag.splice(i, 1);
        updateBagUI(false);
      });
      bagItems.appendChild(li);
    });

    bagSubtotal.textContent = formatUSD(total);
  }

  function openBag() {
    state.isBagOpen = true;
    bagDrawer.setAttribute("aria-hidden", "false");
    bagTrigger.setAttribute("aria-expanded", "true");
    gsap.fromTo(
      bagDrawer,
      { autoAlpha: 1, x: 0, xPercent: 103 },
      { x: 0, xPercent: 0, duration: reducedMotion() ? 0 : 0.65, ease: "power3.out" }
    );
  }

  function closeBag() {
    state.isBagOpen = false;
    bagDrawer.setAttribute("aria-hidden", "true");
    bagTrigger.setAttribute("aria-expanded", "false");
    gsap.to(bagDrawer, {
      xPercent: 103,
      duration: reducedMotion() ? 0 : 0.5,
      ease: "power3.inOut",
      onComplete: () => gsap.set(bagDrawer, { autoAlpha: 0 }),
    });
  }

  addLookBtn.addEventListener("click", () => {
    const look = LOOKS[state.activeIndex];
    const selects = piecesList.querySelectorAll("select");
    let selIdx = 0;
    const items = look.pieces.map((p) => {
      let size = "One size";
      if (p.sizes.length) {
        size = selects[selIdx] ? selects[selIdx].value : p.sizes[0].label;
        selIdx++;
      }
      return { title: p.title, price: p.price, size, look: look.name };
    });
    addToBag(items);
    showToast(`Added ${look.name} (${items.length} pieces)`);
  });

  bagTrigger.addEventListener("click", () => (state.isBagOpen ? closeBag() : openBag()));
  closeBagBtn.addEventListener("click", closeBag);
  toastViewBag.addEventListener("click", openBag);
  checkoutBtn.addEventListener("click", () => showToast("Demo checkout complete"));

  function runIntro() {
    if (reducedMotion()) return;
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.from(".rw-title i", { yPercent: 110, duration: 1.0, stagger: 0.12 }, 0.2)
      .from([".rw-bar", ".rw-season", ".rw-step", ".rw-hint"], { autoAlpha: 0, duration: 0.9 }, 0.35);
  }

  buildDOM();
  initInteractions();
  updateBagUI(false);
  goToLook(0, { instant: true });
  document.fonts.ready.then(() => {
    renderRunway();
    runIntro();
  });
})();
