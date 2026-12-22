
/* =====================================================
   DRS PATH LAB & PHARMACY
   PREMIUM BRANDING + ADVERTISEMENT SLIDER
   File: public/pharmacy/advertising.js
   ===================================================== */

(function () {
  "use strict";

  const CONFIG = {
    logo: "/assets/drs-logo.png",
    whatsapp: "https://wa.me/919660073709",
    interval: 4500,

    // Add future advertisements here.
    // Each new offer needs its own image file.
    advertisements: [
      {
        image: "/assets/pharmacy-banner.webp",
        title: "DRS Pharmacy",
        alt: "DRS Pharmacy Jodhpur - Pharmacy and healthcare services",
        link: "https://wa.me/919660073709",
        active: true
      }

      /*
      FUTURE OFFER EXAMPLE:

      ,{
        image: "/assets/offer-january.webp",
        title: "January Special Offers",
        alt: "January Pharmacy Offers",
        link: "https://wa.me/919660073709",
        active: true
      }

      ,{
        image: "/assets/baby-care-offer.webp",
        title: "Baby Care Offers",
        alt: "Baby Care Special Offers",
        link: "https://wa.me/919660073709",
        active: true
      }
      */
    ]
  };

  function init() {
    // -------------------------------------------------
    // 1. PREMIUM LOGO
    // -------------------------------------------------

    const brand = document.querySelector(".brand");

    if (brand) {
      const oldLogo = brand.querySelector(".logo");

      if (oldLogo) {
        const logo = document.createElement("img");
        logo.src = CONFIG.logo;
        logo.alt = "DRS PATH LAB AND PHARMACY";
        logo.className = "drs-premium-logo";
        oldLogo.replaceWith(logo);
      }
    }

    // -------------------------------------------------
    // 2. LOAD ACTIVE ADVERTISEMENTS
    // -------------------------------------------------

    const ads = CONFIG.advertisements.filter(
      ad => ad.active && ad.image
    );

    const shop = document.getElementById("shop");

    if (!shop || !ads.length) return;

    if (document.getElementById("drsAdvertising")) return;

    // -------------------------------------------------
    // 3. PREMIUM CSS
    // -------------------------------------------------

    const css = document.createElement("style");

    css.textContent = `
      .drs-premium-logo {
        width: 190px;
        height: 58px;
        object-fit: contain;
        display: block;
      }

      .drs-ad-section {
        width: 100%;
        margin: 24px 0 30px;
      }

      .drs-ad-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 13px;
      }

      .drs-ad-heading h3 {
        color: #082f3d;
        font-size: 19px;
        margin: 0;
        font-family: Georgia, serif;
        font-weight: normal;
      }

      .drs-ad-heading span {
        font-size: 9px;
        font-weight: bold;
        letter-spacing: 1.5px;
        color: #079b83;
        background: #e5f5ee;
        padding: 8px 12px;
        border-radius: 30px;
      }

      .drs-ad-frame {
        position: relative;
        overflow: hidden;
        border-radius: 23px;
        background: #082f3d;
        border: 1px solid #dceae4;
        box-shadow: 0 12px 35px rgba(8,47,61,.13);
      }

      .drs-ad-track {
        position: relative;
        width: 100%;
      }

      .drs-ad-slide {
        display: none;
        width: 100%;
        animation: drsAdFade .55s ease;
      }

      .drs-ad-slide.active {
        display: block;
      }

      .drs-ad-slide a {
        display: block;
        width: 100%;
      }

      .drs-ad-slide img {
        display: block;
        width: 100%;
        height: clamp(230px, 32vw, 410px);
        object-fit: contain;
        background: #f7faf8;
      }

      @keyframes drsAdFade {
        from { opacity: .35; }
        to { opacity: 1; }
      }

      .drs-ad-arrow {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        width: 43px;
        height: 43px;
        border-radius: 50%;
        background: rgba(255,255,255,.94);
        color: #082f3d;
        font-size: 24px;
        display: grid;
        place-items: center;
        z-index: 4;
        box-shadow: 0 4px 15px #0002;
      }

      .drs-ad-prev { left: 14px; }
      .drs-ad-next { right: 14px; }

      .drs-ad-bottom {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 13px 17px;
        background: white;
      }

      .drs-ad-caption {
        color: #082f3d;
        font-size: 12px;
        font-weight: bold;
      }

      .drs-ad-dots {
        display: flex;
        justify-content: center;
        gap: 7px;
      }

      .drs-ad-dot {
        width: 8px;
        height: 8px;
        padding: 0;
        border-radius: 20px;
        background: #c9d9d2;
        transition: .25s;
      }

      .drs-ad-dot.active {
        width: 24px;
        background: #079b83;
      }

      .drs-ad-cta {
        color: #079b83;
        font-size: 10px;
        font-weight: bold;
        white-space: nowrap;
      }

      @media(max-width:700px) {
        .drs-premium-logo {
          width: 145px;
          height: 49px;
        }

        .drs-ad-section {
          margin: 18px 0 23px;
        }

        .drs-ad-frame {
          border-radius: 17px;
        }

        .drs-ad-slide img {
          height: clamp(190px, 58vw, 280px);
        }

        .drs-ad-arrow {
          width: 34px;
          height: 34px;
          font-size: 19px;
        }

        .drs-ad-prev { left: 8px; }
        .drs-ad-next { right: 8px; }

        .drs-ad-bottom {
          padding: 11px;
          flex-wrap: wrap;
        }

        .drs-ad-caption {
          font-size: 10px;
        }
      }

      @media(prefers-reduced-motion:reduce) {
        .drs-ad-slide {
          animation: none;
        }
      }
    `;

    document.head.appendChild(css);

    // -------------------------------------------------
    // 4. CREATE ADVERTISEMENT SECTION
    // -------------------------------------------------

    const section = document.createElement("section");

    section.id = "drsAdvertising";
    section.className = "drs-ad-section";

    section.innerHTML = `
      <div class="drs-ad-heading">
        <h3>Offers & Updates</h3>
        <span>DRS SPECIALS</span>
      </div>

      <div class="drs-ad-frame">

        <div class="drs-ad-track">
          ${ads.map((ad, index) => `
            <div class="drs-ad-slide ${index === 0 ? "active" : ""}">
              <a href="${ad.link || CONFIG.whatsapp}"
                 target="_blank"
                 rel="noopener noreferrer"
                 aria-label="${ad.alt}">
                <img
                  src="${ad.image}"
                  alt="${ad.alt}"
                  loading="${index === 0 ? "eager" : "lazy"}"
                  ${index === 0 ? 'fetchpriority="high"' : ""}
                >
              </a>
            </div>
          `).join("")}
        </div>

        ${ads.length > 1 ? `
          <button type="button"
            class="drs-ad-arrow drs-ad-prev"
            aria-label="Previous advertisement">‹</button>

          <button type="button"
            class="drs-ad-arrow drs-ad-next"
            aria-label="Next advertisement">›</button>
        ` : ""}

        <div class="drs-ad-bottom">
          <div class="drs-ad-caption">DRS PATH LAB & PHARMACY</div>

          <div class="drs-ad-dots">
            ${ads.map((_, index) => `
              <button type="button"
                class="drs-ad-dot ${index === 0 ? "active" : ""}"
                aria-label="Show advertisement ${index + 1}">
              </button>
            `).join("")}
          </div>

          <a class="drs-ad-cta"
             href="${CONFIG.whatsapp}"
             target="_blank"
             rel="noopener noreferrer">
            ENQUIRE NOW →
          </a>
        </div>

      </div>
    `;

    // Insert inside Pharmacy, immediately before catalogue choices.
    const choices = document.getElementById("catalogueChoices");

    if (choices) {
      shop.insertBefore(section, choices);
    } else {
      shop.appendChild(section);
    }

    // -------------------------------------------------
    // 5. SLIDER CONTROLS
    // -------------------------------------------------

    const slides = [...section.querySelectorAll(".drs-ad-slide")];
    const dots = [...section.querySelectorAll(".drs-ad-dot")];

    let current = 0;
    let timer = null;

    function showSlide(index) {
      current = (index + slides.length) % slides.length;

      slides.forEach((slide, i) => {
        slide.classList.toggle("active", i === current);
      });

      dots.forEach((dot, i) => {
        dot.classList.toggle("active", i === current);
      });

      const image = slides[current].querySelector("img");

      if (image) {
        image.loading = "eager";
      }
    }

    function stopAuto() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    function startAuto() {
      stopAuto();

      if (slides.length < 2) return;

      if (document.hidden) return;

      timer = setInterval(() => {
        showSlide(current + 1);
      }, CONFIG.interval);
    }

    const previous = section.querySelector(".drs-ad-prev");
    const next = section.querySelector(".drs-ad-next");

    if (previous) {
      previous.addEventListener("click", () => {
        showSlide(current - 1);
        startAuto();
      });
    }

    if (next) {
      next.addEventListener("click", () => {
        showSlide(current + 1);
        startAuto();
      });
    }

    dots.forEach((dot, index) => {
      dot.addEventListener("click", () => {
        showSlide(index);
        startAuto();
      });
    });

    section.addEventListener("mouseenter", stopAuto);
    section.addEventListener("mouseleave", startAuto);

    section.addEventListener("focusin", stopAuto);
    section.addEventListener("focusout", startAuto);

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopAuto();
      } else {
        startAuto();
      }
    });

    // Start automatic advertising.
    showSlide(0);
    startAuto();

    console.log("DRS Premium Advertising System Loaded");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})();
