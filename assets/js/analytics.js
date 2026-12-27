// analytics.js - Google Analytics for every page of the site.
// Each page loads this file with one line in its <head>:
//   <script src="../assets/js/analytics.js" async></script>
// (the home page uses "assets/js/analytics.js").
// To change or turn off analytics, only this file needs editing.

(function () {
    // Your Google Analytics measurement id ("G-…"). Leave as is to turn analytics off.
    const GA_ID = "G-XXXXXXXXXX";
    if (!GA_ID || GA_ID === "G-XXXXXXXXXX") return;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());

    // The page's address WITHOUT the part after "#": shared-design links carry the
    // customer's wording there (names, dates), and that must never be sent to Google.
    window.gtag("config", GA_ID, {
        page_location: location.origin + location.pathname + location.search
    });

    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_ID);
    document.head.appendChild(script);
})();
