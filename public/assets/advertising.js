
(function () {
  "use strict";

  const DRS_CONFIG = {
    logo: "/assets/drs-logo.png",

    adInterval: 4500,

    // Future advertisements can be added here.
    // First upload each banner into public/assets/.
    advertisements: [
      // {
      //   image: "/assets/pharmacy-banner.webp",
      //   title: "DRS Pharmacy Offers",
      //   alt: "DRS Pharmacy promotional banner",
      //   link: "https://wa.me/919660073709",
      //   active: true
      // }
    ]
  };

  // --------------------------------
  // DRS OFFICIAL LOGO
  // --------------------------------

  function setupLogo() {
    const brand = document.querySelector(".brand");
    if (!brand) return;

    const oldLogo = brand.querySelector(".logo");
    if (!oldLogo) return;

    const logo = document.createElement("img");

    logo.src = DRS_CONFIG.logo;
    logo.alt = "DRS Official Medical Logo";
    logo.className = "drs-official-logo";

    logo.style.cssText = `
      width: 52px;
      height: 52px;
      object-fit: contain;
      display: block;
      flex-shrink: 0;
      border-radius: 0;
      background: transparent;
    `;

    logo.onerror = function () {
      logo.remove();
      oldLogo.style.display = "grid";
    };

    oldLogo.replaceWith(logo);
  }

  // --------------------------------
  // PREMIUM ADVERTISEMENT SLIDER
  // --------------------------------

  function setupAdvertisements() {
    const shop = document.getElementById("shop");
    const anchor = document.getElementById("catalogueChoices");

    if (!shop || !anchor) return;

    if (document.getElementById("drs-ad-strip")) return;

    const ads = DRS_CONFIG.advertisements.filter(
      ad => ad.active && ad.image
    );

    if (!ads.length) return;

    const style = document.createElement("style");

    style.textContent = `
      #drs-ad-strip {
        position: relative;
        margin: 0 0 24px;
        overflow: hidden;
        border-radius: 22px;
        background: #082f3d;
        box-shadow: 0 10px 28px #082f4018;
      }

      #drs-ad-strip .drs-ad-slide {
        display: none;
        position: relative;
        color: white;
      }

      #drs-ad-strip .drs-ad-slide.active {
        display: block;
      }

      #drs-ad-strip img {
        display: block;
        width: 100%;
        height: clamp(170px, 28vw, 300px);
        object-fit: cover;
      }

      #drs-ad-strip .drs-ad-caption {
        position: absolute;
        inset: auto 0 0;
        padding: 35px 22px 18px;
        color: white;
        background: linear-gradient(
          transparent,
          #041f2be8
        );
        font-size: 21px;
        font-weight: bold;
      }

      #drs-ad-strip .drs-ad-controls {
        position: absolute;
        right: 12px;
        bottom: 12px;
        display: flex;
        gap: 7px;
      }

      #drs-ad-strip button {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        background: white;
        color: #082f3d;
        font-size: 20px;
      }

      @media(max-width:600px) {
        #drs-ad-strip {
          border-radius: 16px;
        }

        #drs-ad-strip img {
          height: 175px;
        }
      }
    `;

    document.head.appendChild(style);

    const strip = document.createElement("div");
    strip.id = "drs-ad-strip";

    ads.forEach((ad, index) => {
      const slide = document.createElement("a");

      slide.className =
        "drs-ad-slide" + (index === 0 ? " active" : "");

      slide.href =
        ad.link || "https://wa.me/919660073709";

      slide.target = "_blank";
      slide.rel = "noopener";

      const img = document.createElement("img");

      img.src = ad.image;
      img.alt = ad.alt || ad.title || "DRS Pharmacy Ad";

      slide.appendChild(img);

      if (ad.title) {
        const caption = document.createElement("span");

        caption.className = "drs-ad-caption";
        caption.textContent = ad.title;

        slide.appendChild(caption);
      }

      strip.appendChild(slide);
    });

    anchor.parentNode.insertBefore(strip, anchor);

    if (ads.length < 2) return;

    const controls = document.createElement("div");
    controls.className = "drs-ad-controls";

    const prev = document.createElement("button");
    const next = document.createElement("button");

    prev.type = "button";
    next.type = "button";

    prev.textContent = "‹";
    next.textContent = "›";

    prev.setAttribute("aria-label", "Previous ad");
    next.setAttribute("aria-label", "Next ad");

    controls.append(prev, next);
    strip.appendChild(controls);

    const slides = Array.from(
      strip.querySelectorAll(".drs-ad-slide")
    );

    let current = 0;
    let timer;

    function showSlide(index) {
      slides[current].classList.remove("active");

      current = (index + slides.length) % slides.length;

      slides[current].classList.add("active");
    }

    function restartTimer() {
      clearInterval(timer);

      timer = setInterval(() => {
        showSlide(current + 1);
      }, DRS_CONFIG.adInterval);
    }

    prev.addEventListener("click", function (event) {
      event.preventDefault();

      showSlide(current - 1);
      restartTimer();
    });

    next.addEventListener("click", function (event) {
      event.preventDefault();

      showSlide(current + 1);
      restartTimer();
    });

    strip.addEventListener("mouseenter", () => {
      clearInterval(timer);
    });

    strip.addEventListener("mouseleave", restartTimer);

    restartTimer();
  }

  // --------------------------------
  // INITIALIZE
  // --------------------------------

  function initializeDRS() {
    setupLogo();
    setupAdvertisements();
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initializeDRS,
      { once: true }
    );
  } else {
    initializeDRS();
  }

})();
