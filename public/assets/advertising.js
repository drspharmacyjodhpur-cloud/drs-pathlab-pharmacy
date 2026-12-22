
/* ==========================================
   DRS PATH LAB & PHARMACY
   PREMIUM ADVERTISEMENT SLIDER
   ========================================== */

(function () {
  "use strict";

  const CONFIG = {
    logo: "/assets/drs-logo.png",
    whatsapp: "https://wa.me/919660073709",
    interval: 4500,

    // Add future offers below
    advertisements: [
      {
        image: "/assets/pharmacy-banner.webp",
        title: "DRS Pharmacy",
        alt: "DRS Pharmacy Jodhpur",
        link: "https://wa.me/919660073709",
        active: true
      }

      // Future offer example:
      // ,{
      //   image: "/assets/new-offer.webp",
      //   title: "Special Offers",
      //   alt: "DRS Special Offers",
      //   link: "https://wa.me/919660073709",
      //   active: true
      // }
    ]
  };

  function init() {
    // LOGO
    const brand = document.querySelector(".brand");
    const oldLogo = brand?.querySelector(".logo");

    if (oldLogo) {
      const img = document.createElement("img");
      img.src = CONFIG.logo;
      img.alt = "DRS PATH LAB AND PHARMACY";
      img.className = "drs-premium-logo";
      oldLogo.replaceWith(img);
    }

    // ACTIVE ADVERTISEMENTS
    const ads = CONFIG.advertisements.filter(
      ad => ad.active && ad.image
    );

    const shop = document.getElementById("shop");

    if (!shop || !ads.length ||
        document.getElementById("drsAdvertising")) return;

    // PREMIUM DESIGN
    const style = document.createElement("style");

    style.textContent = `
      .drs-premium-logo {
        width:190px;
        height:58px;
        object-fit:contain;
      }

      .drs-ad-section {
        margin:25px 0 30px;
        width:100%;
      }

      .drs-ad-heading {
        display:flex;
        justify-content:space-between;
        align-items:center;
        margin-bottom:13px;
      }

      .drs-ad-heading h3 {
        font:normal 21px Georgia,serif;
        color:#082f3d;
        margin:0;
      }

      .drs-ad-heading span {
        background:#e5f5ee;
        color:#079b83;
        padding:8px 13px;
        border-radius:25px;
        font-size:10px;
        font-weight:bold;
        letter-spacing:1px;
      }

      .drs-ad-frame {
        position:relative;
        overflow:hidden;
        background:#f7faf8;
        border:1px solid #dceae4;
        border-radius:22px;
        box-shadow:0 12px 35px #082f3d18;
      }

      .drs-ad-slide {
        display:none;
        animation:drsFade .5s ease;
      }

      .drs-ad-slide.active {
        display:block;
      }

      .drs-ad-slide a {
        display:block;
      }

      .drs-ad-slide img {
        display:block;
        width:100%;
        height:clamp(220px,32vw,410px);
        object-fit:contain;
        background:#f7faf8;
      }

      @keyframes drsFade {
        from {opacity:.3}
        to {opacity:1}
      }

      .drs-ad-arrow {
        position:absolute;
        top:50%;
        transform:translateY(-50%);
        z-index:3;
        width:42px;
        height:42px;
        border:0;
        border-radius:50%;
        background:white;
        color:#082f3d;
        font-size:25px;
        box-shadow:0 3px 12px #0002;
      }

      .drs-ad-prev {left:12px}
      .drs-ad-next {right:12px}

      .drs-ad-bottom {
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        padding:13px 16px;
        background:white;
      }

      .drs-ad-caption {
        color:#082f3d;
        font-size:12px;
        font-weight:bold;
      }

      .drs-ad-dots {
        display:flex;
        gap:7px;
      }

      .drs-ad-dot {
        width:8px;
        height:8px;
        border:0;
        border-radius:20px;
        background:#c9d9d2;
        padding:0;
      }

      .drs-ad-dot.active {
        width:23px;
        background:#079b83;
      }

      .drs-ad-cta {
        color:#079b83;
        font-size:10px;
        font-weight:bold;
        white-space:nowrap;
      }

      @media(max-width:700px) {
        .drs-premium-logo {
          width:145px;
          height:49px;
        }

        .drs-ad-frame {border-radius:16px}

        .drs-ad-slide img {
          height:clamp(190px,58vw,280px);
        }

        .drs-ad-arrow {
          width:34px;
          height:34px;
          font-size:20px;
        }

        .drs-ad-bottom {
          padding:11px;
          flex-wrap:wrap;
        }

        .drs-ad-caption {font-size:10px}
      }

      @media(prefers-reduced-motion:reduce) {
        .drs-ad-slide {animation:none}
      }
    `;

    document.head.appendChild(style);

    // CREATE ADVERTISEMENT
    const section = document.createElement("section");
    section.id = "drsAdvertising";
    section.className = "drs-ad-section";

    section.innerHTML = `
      <div class="drs-ad-heading">
        <h3>Offers & Updates</h3>
        <span>DRS SPECIALS</span>
      </div>

      <div class="drs-ad-frame">
        ${ads.map((ad,i) => `
          <div class="drs-ad-slide ${i===0?"active":""}">
            <a href="${ad.link || CONFIG.whatsapp}"
               target="_blank"
               rel="noopener noreferrer">
              <img src="${ad.image}"
                   alt="${ad.alt || ad.title}"
                   loading="${i===0?"eager":"lazy"}">
            </a>
          </div>
        `).join("")}

        ${ads.length>1 ? `
          <button class="drs-ad-arrow drs-ad-prev"
                  aria-label="Previous">‹</button>
          <button class="drs-ad-arrow drs-ad-next"
                  aria-label="Next">›</button>
        ` : ""}

        <div class="drs-ad-bottom">
          <div class="drs-ad-caption">
            DRS PATH LAB & PHARMACY
          </div>

          <div class="drs-ad-dots">
            ${ads.map((_,i)=>`
              <button class="drs-ad-dot ${i===0?"active":""}"
                      aria-label="Advertisement ${i+1}"></button>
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

    const choices = document.getElementById("catalogueChoices");

    if (choices) {
      shop.insertBefore(section,choices);
    } else {
      shop.appendChild(section);
    }

    // SLIDER CONTROLS
    const slides = [...section.querySelectorAll(".drs-ad-slide")];
    const dots = [...section.querySelectorAll(".drs-ad-dot")];

    let current = 0;
    let timer = null;

    function showSlide(index) {
      current = (index + slides.length) % slides.length;

      slides.forEach((slide,i) =>
        slide.classList.toggle("active",i===current)
      );

      dots.forEach((dot,i) =>
        dot.classList.toggle("active",i===current)
      );
    }

    function stopSlider() {
      if (timer) clearInterval(timer);
      timer = null;
    }

    function startSlider() {
      stopSlider();

      if (slides.length < 2 || document.hidden) return;

      timer = setInterval(() => {
        showSlide(current+1);
      },CONFIG.interval);
    }

    section.querySelector(".drs-ad-prev")
      ?.addEventListener("click",() => {
        showSlide(current-1);
        startSlider();
      });

    section.querySelector(".drs-ad-next")
      ?.addEventListener("click",() => {
        showSlide(current+1);
        startSlider();
      });

    dots.forEach((dot,i) => {
      dot.addEventListener("click",() => {
        showSlide(i);
        startSlider();
      });
    });

    section.addEventListener("mouseenter",stopSlider);
    section.addEventListener("mouseleave",startSlider);
    section.addEventListener("focusin",stopSlider);
    section.addEventListener("focusout",startSlider);

    document.addEventListener("visibilitychange",() => {
      document.hidden ? stopSlider() : startSlider();
    });

    showSlide(0);
    startSlider();

    console.log("DRS Premium Advertising Loaded");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded",init);
  } else {
    init();
  }

})();
