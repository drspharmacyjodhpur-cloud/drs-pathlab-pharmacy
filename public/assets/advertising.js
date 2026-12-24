
(function () {
  "use strict";

  const DRS_CONFIG = {
    logo: "/assets/drs-logo.png",
    adInterval: 4500,
    advertisements: []
  };

  // DRS OFFICIAL LOGO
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
      width:52px;
      height:52px;
      object-fit:contain;
      display:block;
      flex-shrink:0;
      border-radius:0;
      background:transparent;
    `;

    logo.onerror = function () {
      logo.remove();
      oldLogo.style.display = "grid";
    };

    oldLogo.replaceWith(logo);
  }

  // PREMIUM LIVE OFFERS SLIDER
  async function setupAdvertisements() {

    const shop = document.getElementById("shop");
    const anchor = document.getElementById("catalogueChoices");

    if (!shop || !anchor) return;
    if (document.getElementById("drs-ad-strip")) return;

    let liveOffers = [];

    // GET ACTIVE OFFERS FROM D1 DATABASE
    try {
      const response = await fetch("/api/public/offers", {
        method: "GET",
        headers: {
          "Accept": "application/json"
        },
        cache: "no-store",
        credentials: "same-origin"
      });

      if (response.ok) {
        const data = await response.json();
        liveOffers = Array.isArray(data.items)
          ? data.items
          : [];
      } else {
        console.warn(
          "DRS offers API error:",
          response.status
        );
      }

    } catch (error) {
      console.warn("DRS offers loading failed:", error);
    }

    // DATABASE OFFERS
    const databaseAds = liveOffers
      .filter(offer => offer && offer.title)
      .map(offer => ({
        kind: "offer",
        title: String(offer.title || ""),
        description: String(offer.description || ""),
        offerType: String(
          offer.offer_type || "GENERAL"
        ).toUpperCase(),
        discount: Number(offer.discount_value || 0),
        minimum: Number(offer.min_order_value || 0),
        image: String(offer.banner_image || ""),
        link: String(
          offer.link_url || "/pharmacy/#shop"
        )
      }));

    // MANUAL ADVERTISEMENTS
    const configuredAds = DRS_CONFIG.advertisements
      .filter(ad => ad && ad.active && (ad.image || ad.title))
      .map(ad => ({
        kind: "advertisement",
        title: String(ad.title || "DRS Pharmacy"),
        description: String(ad.description || ""),
        offerType: "",
        discount: 0,
        minimum: 0,
        image: String(ad.image || ""),
        link: String(
          ad.link || "https://wa.me/919660073709"
        )
      }));

    const ads = [
      ...databaseAds,
      ...configuredAds
    ];

    if (!ads.length) return;

    // SLIDER DESIGN
    const style = document.createElement("style");

    style.textContent = `
      #drs-ad-strip {
        position:relative;
        margin:0 0 24px;
        min-height:190px;
        overflow:hidden;
        border-radius:22px;
        background:linear-gradient(
          115deg,#082f3d,#087f75
        );
        box-shadow:0 10px 28px #082f4018;
      }

      #drs-ad-strip .drs-ad-slide {
        display:none;
        position:relative;
        min-height:190px;
        align-items:center;
        color:white;
        text-decoration:none;
        isolation:isolate;
      }

      #drs-ad-strip .drs-ad-slide.active {
        display:flex;
      }

      #drs-ad-strip .drs-ad-slide::before {
        content:"";
        position:absolute;
        inset:0;
        z-index:-1;
        background:linear-gradient(
          100deg,#062b38f2,#087f75d9
        );
      }

      #drs-ad-strip .drs-ad-image {
        position:absolute;
        inset:0;
        z-index:-2;
        width:100%;
        height:100%;
        object-fit:cover;
      }

      #drs-ad-strip .drs-ad-content {
        display:block;
        width:100%;
        padding:28px 28px 34px;
      }

      #drs-ad-strip .drs-ad-kicker {
        display:inline-block;
        margin-bottom:9px;
        color:#b8f3e5;
        font-size:11px;
        font-weight:900;
        letter-spacing:2px;
      }

      #drs-ad-strip .drs-ad-title {
        display:block;
        max-width:760px;
        margin:0 0 8px;
        color:white;
        font-size:clamp(21px,3vw,34px);
        line-height:1.2;
        font-weight:900;
      }

      #drs-ad-strip .drs-ad-description {
        display:block;
        max-width:650px;
        color:#eefbf8;
        font-size:13px;
        line-height:1.6;
      }

      #drs-ad-strip .drs-ad-discount {
        display:inline-block;
        margin:8px 0;
        padding:7px 13px;
        border-radius:9px;
        background:#ffffffeb;
        color:#087b70;
        font-size:19px;
        font-weight:1000;
      }

      #drs-ad-strip .drs-ad-minimum {
        display:block;
        margin-top:7px;
        color:#d8fff5;
        font-size:11px;
        font-weight:700;
      }

      #drs-ad-strip .drs-ad-controls {
        position:absolute;
        right:12px;
        bottom:12px;
        z-index:2;
        display:flex;
        gap:7px;
      }

      #drs-ad-strip .drs-ad-controls button {
        width:34px;
        height:34px;
        border:0;
        border-radius:50%;
        background:white;
        color:#082f3d;
        font-size:20px;
        cursor:pointer;
      }

      @media(max-width:600px) {
        #drs-ad-strip {
          border-radius:16px;
          min-height:175px;
        }

        #drs-ad-strip .drs-ad-slide {
          min-height:175px;
        }

        #drs-ad-strip .drs-ad-content {
          padding:22px 18px 38px;
        }

        #drs-ad-strip .drs-ad-description {
          font-size:12px;
        }
      }
    `;

    document.head.appendChild(style);

    // CREATE SLIDER
    const strip = document.createElement("div");
    strip.id = "drs-ad-strip";

    strip.setAttribute(
      "aria-label",
      "DRS active offers and advertisements"
    );

    ads.forEach((ad, index) => {

      const slide = document.createElement("a");

      slide.className =
        "drs-ad-slide" +
        (index === 0 ? " active" : "");

      const destination =
        ad.link || "/pharmacy/#shop";

      if (/^https?:\/\//i.test(destination)) {
        slide.href = destination;
        slide.target = "_blank";
        slide.rel = "noopener noreferrer";
      } else if (
        destination.startsWith("#") ||
        destination.startsWith("/")
      ) {
        slide.href = destination;
      } else {
        slide.href = "/pharmacy/#shop";
      }

      // OPTIONAL BANNER IMAGE
      if (ad.image) {
        const image = document.createElement("img");

        image.className = "drs-ad-image";
        image.src = ad.image;
        image.alt = ad.title || "DRS Pharmacy offer";

        slide.appendChild(image);
      }

      const content = document.createElement("span");
      content.className = "drs-ad-content";

      // OFFER LABEL
      const kicker = document.createElement("span");

      kicker.className = "drs-ad-kicker";

      kicker.textContent =
        ad.kind === "offer"
          ? "LIMITED-TIME DRS OFFER"
          : "DRS PHARMACY";

      content.appendChild(kicker);

      // OFFER TITLE
      const title = document.createElement("strong");

      title.className = "drs-ad-title";
      title.textContent = ad.title;

      content.appendChild(title);

      // DISCOUNT
      if (ad.kind === "offer") {

        let discountText = "SPECIAL OFFER";

        if (ad.offerType === "PERCENTAGE") {
          discountText = ad.discount + "% OFF";
        }
        else if (ad.offerType === "FLAT") {
          discountText = "₹" + ad.discount + " OFF";
        }
        else if (ad.offerType === "BANNER") {
          discountText = "DRS SPECIAL";
        }

        const discount = document.createElement("span");

        discount.className = "drs-ad-discount";
        discount.textContent = discountText;

        content.appendChild(discount);
      }

      // DESCRIPTION
      if (ad.description) {

        const description = document.createElement("span");

        description.className =
          "drs-ad-description";

        description.textContent = ad.description;

        content.appendChild(description);
      }

      // MINIMUM ORDER
      if (ad.kind === "offer" && ad.minimum > 0) {

        const minimum = document.createElement("span");

        minimum.className = "drs-ad-minimum";

        minimum.textContent =
          "Minimum order ₹" + ad.minimum;

        content.appendChild(minimum);
      }

      slide.appendChild(content);
      strip.appendChild(slide);
    });

    // INSERT BEFORE MEDICINE CATEGORY CHOICES
    anchor.parentNode.insertBefore(strip, anchor);

    // SINGLE OFFER NEEDS NO NAVIGATION
    if (ads.length < 2) return;

    const controls = document.createElement("div");

    controls.className = "drs-ad-controls";

    const prev = document.createElement("button");
    const next = document.createElement("button");

    prev.type = "button";
    next.type = "button";

    prev.textContent = "‹";
    next.textContent = "›";

    prev.setAttribute("aria-label", "Previous offer");
    next.setAttribute("aria-label", "Next offer");

    controls.append(prev, next);

    strip.appendChild(controls);

    const slides = Array.from(
      strip.querySelectorAll(".drs-ad-slide")
    );

    let current = 0;
    let timer = null;

    function showSlide(index) {

      slides[current].classList.remove("active");

      current =
        (index + slides.length) % slides.length;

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

    strip.addEventListener(
      "touchstart",
      () => clearInterval(timer),
      { passive:true }
    );

    strip.addEventListener(
      "touchend",
      restartTimer,
      { passive:true }
    );

    restartTimer();
  }

  // INITIALIZE
  function initializeDRS() {

    setupLogo();

    setupAdvertisements();
  }

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      initializeDRS,
      { once:true }
    );

  } else {

    initializeDRS();
  }

})();
