
(function () {
    "use strict";

    const API_URL =
        "https://script.google.com/macros/s/AKfycbwsxbrVU3irqM75ymKLk4tsevplEDWWUUXKzLI6xHpn-psauODtWKghJyM2mqQS2ij0/exec";

    const ROOT = "#elgin-artwork-list";
    const ITEM = ".elgin-artwork-item";

    const MAX_CONTAINER_WIDTH = 800;
    const MAX_IMAGE_WIDTH = 600;
    const MAX_IMAGE_HEIGHT = 600;

    const recordCache = new Map();
    const imageCache = new Map();


    // --------------------------------------------------------
    // 1. CREATE LAYOUT STYLES
    // --------------------------------------------------------

    function createStyles() {

        if (document.getElementById("elgin-vertical-list-css")) {
            return;
        }

        const css = document.createElement("style");

        css.id = "elgin-vertical-list-css";

        css.textContent = `

            #elgin-artwork-list {
                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;

                width: 100% !important;
                max-width: 800px !important;

                margin: 0 auto !important;
                padding: 0 !important;

                box-sizing: border-box !important;
            }

            #elgin-artwork-list .elgin-artwork-item {
                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;

                width: 100% !important;
                max-width: 800px !important;

                margin: 0 0 10px !important;
                padding: 0 !important;

                box-sizing: border-box !important;
            }

            #elgin-artwork-list .elgin-artwork-image-link {
                display: flex !important;
                justify-content: center !important;
                align-items: center !important;

                width: 100% !important;
                max-width: 600px !important;

                margin: 0 auto !important;
                padding: 0 !important;

                box-sizing: border-box !important;
            }

            #elgin-artwork-list .elgin-artwork-image {
                display: block !important;

                width: auto !important;
                height: auto !important;

                max-width: 600px !important;
                max-height: 600px !important;

                object-fit: contain !important;

                margin: 0 auto !important;
                padding: 0 !important;

                flex: none !important;

                box-sizing: border-box !important;
            }

            #elgin-artwork-list .elgin-artwork-title {
                display: block !important;

                width: 100% !important;
                max-width: 800px !important;

                margin: 0 !important;
                padding: 10px 12px !important;

                box-sizing: border-box !important;

                text-align: center !important;

                font-weight: normal;
            }

            #elgin-artwork-list .elgin-artwork-error {
                padding: 12px;
                font-size: 13px;
            }

            @media (max-width: 767px) {

                #elgin-artwork-list .elgin-artwork-image-link {
                    max-width: 100% !important;
                }

                #elgin-artwork-list .elgin-artwork-image {
                    max-width: 100% !important;
                    max-height: 600px !important;
                }

            }

        `;

        document.head.appendChild(css);
    }


    // --------------------------------------------------------
    // 2. GET RECORD FROM GOOGLE SHEETS
    // --------------------------------------------------------

    function getRecord(id) {

        if (recordCache.has(id)) {
            return recordCache.get(id);
        }

        const request = new Promise((resolve, reject) => {

            const callback =
                "elginArtwork_" +
                Date.now() +
                "_" +
                Math.random().toString(36).slice(2);

            const script = document.createElement("script");

            let complete = false;

            const timeout = setTimeout(() => {
                finish();
                reject(new Error("Spreadsheet request timed out."));
            }, 15000);

            function finish() {

                if (complete) return;

                complete = true;

                clearTimeout(timeout);

                delete window[callback];

                script.remove();
            }

            window[callback] = function (record) {

                finish();

                if (!record) {
                    reject(new Error("Artwork ID not found: " + id));
                    return;
                }

                resolve(record);
            };

            script.onerror = function () {
                finish();
                reject(new Error("Could not contact Google Sheets."));
            };

            script.src =
                API_URL +
                "?id=" + encodeURIComponent(id) +
                "&callback=" + encodeURIComponent(callback);

            document.head.appendChild(script);

        });

        recordCache.set(id, request);

        request.catch(() => recordCache.delete(id));

        return request;
    }


    // --------------------------------------------------------
    // 3. GET IMAGE FROM ARTWORK PAGE
    // --------------------------------------------------------

    async function getArtworkImage(pageURL) {

        if (imageCache.has(pageURL)) {
            return imageCache.get(pageURL);
        }

        const request = fetch(pageURL, {
            credentials: "same-origin"
        })

        .then(response => {

            if (!response.ok) {
                throw new Error("Artwork page could not be loaded.");
            }

            return response.text();

        })

        .then(html => {

            const doc = new DOMParser().parseFromString(
                html,
                "text/html"
            );

            const galleries = Array.from(
                doc.querySelectorAll(
                    'div.sqs-block.gallery-block.sqs-block-gallery[data-sqsp-block="gallery"]'
                )
            ).filter(block =>
                block.querySelector(
                    '.sqs-gallery > .slide[data-type="image"] img'
                )
            );

            if (!galleries.length) {
                throw new Error("No artwork gallery found.");
            }

            // Select the last gallery on the artwork page.

            const galleryBlock = galleries[galleries.length - 1];

            const gallery = galleryBlock.querySelector(
                '.sqs-block-content > .sqs-gallery-container > .sqs-gallery'
            );

            const slides = gallery
                ? gallery.querySelectorAll(
                    ':scope > .slide[data-type="image"]'
                )
                : [];

            // Select the final image in that gallery.

            const finalSlide = slides[slides.length - 1];

            const image = finalSlide
                ? finalSlide.querySelector("img.thumb-image, img")
                : null;

            if (!image) {
                throw new Error("Gallery image not found.");
            }

            const candidates = [
                image.getAttribute("data-src"),
                image.getAttribute("data-image"),
                image.getAttribute("src")
            ].filter(Boolean);

            const srcset =
                image.getAttribute("data-srcset") ||
                image.getAttribute("srcset");

            if (srcset) {

                const largest = srcset.split(",")
                    .map(part => {
                        const pieces = part.trim().split(/\s+/);

                        return {
                            url: pieces[0],
                            width: parseInt(pieces[1], 10) || 0
                        };
                    })
                    .sort((a, b) => b.width - a.width)[0];

                if (largest) {
                    candidates.unshift(largest.url);
                }
            }

            if (!candidates.length) {
                throw new Error("Image URL is missing.");
            }

            return new URL(candidates[0], pageURL).href;

        });

        imageCache.set(pageURL, request);

        request.catch(() => imageCache.delete(pageURL));

        return request;
    }


    // --------------------------------------------------------
    // 4. BUILD ARTWORK CARD
    // --------------------------------------------------------

    function buildCard(container, record, imageURL, pageURL) {

        container.replaceChildren();

        // Image link

        const link = document.createElement("a");

        link.className = "elgin-artwork-image-link";

        link.href = pageURL;

        link.setAttribute(
            "aria-label",
            "Open " + (record.title || "artwork")
        );

        // Image

        const image = document.createElement("img");

        image.className = "elgin-artwork-image";

        image.src = imageURL;

        image.alt = record.title || "";

        image.loading = "lazy";

        image.decoding = "async";

        link.appendChild(image);

        container.appendChild(link);

        // Title

        if (record.title) {

            const title = document.createElement("h3");

            title.className = "elgin-artwork-title";

            title.textContent = record.title;

            container.appendChild(title);
        }

    }


    // --------------------------------------------------------
    // 5. LOAD INDIVIDUAL ARTWORK
    // --------------------------------------------------------

    async function loadItem(container) {

        if (container.dataset.loaded === "true") {
            return;
        }

        const id = (container.dataset.id || "").trim();

        if (!id) {
            container.textContent = "Missing artwork ID.";
            return;
        }

        container.dataset.loaded = "true";

        try {

            const record = await getRecord(id);

            if (!record.urlSlug) {
                throw new Error("Missing artwork page URL in spreadsheet.");
            }

            const pageURL = new URL(
                record.urlSlug,
                window.location.origin
            ).href;

            const imageURL = await getArtworkImage(pageURL);

            buildCard(
                container,
                record,
                imageURL,
                pageURL
            );

        } catch (error) {

            console.error(
                "ELGIN vertical artwork list:",
                id,
                error
            );

            container.replaceChildren();

            const message = document.createElement("p");

            message.className = "elgin-artwork-error";

            message.textContent =
                "Unable to load artwork " + id + ": " + error.message;

            container.appendChild(message);

            delete container.dataset.loaded;
        }

    }


    // --------------------------------------------------------
    // 6. INITIALIZE LIST
    // --------------------------------------------------------

    function initialize() {

        const root = document.querySelector(ROOT);

        if (!root) return;

        createStyles();

        const items = root.querySelectorAll(ITEM);

        items.forEach(container => {
            loadItem(container);
        });

    }


    // --------------------------------------------------------
    // 7. START
    // --------------------------------------------------------

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    } else {

        initialize();

    }

    window.addEventListener("load", initialize);

    document.addEventListener("mercury:load", initialize);

})();
