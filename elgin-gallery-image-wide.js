
/*
============================================================
ELGIN Gallery Image Feature — WIDE / CENTERED
============================================================

Squarespace HTML:

<div class="elgin-feature-image" data-id="JOT002"></div>
<div class="elgin-feature-image" data-id="JOT003"></div>
<div class="elgin-feature-image" data-id="JOT004"></div>

LAYOUT:
- Overall card maximum width: 800px
- Image maximum width: 600px
- Image maximum height: 600px
- Image centered
- Title centered below image
- Title maximum width: 800px
- Multiple vertically stacked artworks
- Clicking image opens artwork page

DATA:
- Google Sheets artwork lookup
- Existing image retrieval
- Existing URL and title retrieval

============================================================
*/

(function () {

    "use strict";

    const API_URL =
        "https://script.google.com/macros/s/AKfycbwsxbrVU3irqM75ymKLk4tsevplEDWWUUXKzLI6xHpn-psauODtWKghJyM2mqQS2ij0/exec";

    const SELECTOR = ".elgin-feature-image";

    const STYLE_ID = "elgin-gallery-image-feature-styles";

    const artworkCache = new Map();
    const imageCache = new Map();


    // ========================================================
    // STYLES
    // ========================================================

    function addStyles() {

        let style = document.getElementById(STYLE_ID);

        if (!style) {
            style = document.createElement("style");
            style.id = STYLE_ID;
            document.head.appendChild(style);
        }

        style.textContent = `

            /* OUTER CARD: maximum 800px */

            .elgin-feature-image {
                display: block !important;
                width: 100% !important;
                max-width: 800px !important;
                margin: 0 auto 10px !important;
                padding: 0 !important;
                box-sizing: border-box !important;
                visibility: visible;
            }


            /* INNER CONTAINER */

            .elgin-feature-image-inner {
                display: flex !important;
                flex-direction: column !important;
                align-items: center !important;

                width: 100% !important;
                max-width: 800px !important;

                margin: 0 auto !important;
                padding: 0 !important;
                gap: 0 !important;

                box-sizing: border-box !important;

                border: 1px solid #d8d8d8;
            }


            /* IMAGE CONTAINER: maximum 600px */

            .elgin-feature-image-link {
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;

                width: 100% !important;
                max-width: 600px !important;

                margin: 0 auto !important;
                padding: 0 !important;

                box-sizing: border-box !important;

                text-decoration: none !important;
                cursor: pointer;
            }


            /* IMAGE: maximum 600 x 600px */

            .elgin-feature-image .elgin-feature-image-artwork {
                display: block !important;

                width: auto !important;
                height: auto !important;

                max-width: 100% !important;
                max-height: 600px !important;

                margin: 0 auto !important;
                padding: 0 !important;

                object-fit: contain !important;

                flex: 0 1 auto !important;

                box-sizing: border-box !important;
            }


            /* TITLE: maximum 800px */

            .elgin-feature-image-title {
                display: block !important;

                width: 100% !important;
                max-width: 800px !important;

                box-sizing: border-box !important;

                margin: 0 !important;
                padding: 10px 12px !important;

                border-top: 1px solid #d8d8d8;

                text-align: center !important;
                font-weight: normal;
            }


            /* STATUS */

            .elgin-feature-image-status {
                width: 100%;
                box-sizing: border-box;

                margin: 12px;
                font-size: 13px;
                line-height: 1.5;
            }


            /* KEYBOARD ACCESSIBILITY */

            .elgin-feature-image-link:focus-visible {
                outline: 2px solid currentColor;
                outline-offset: 4px;
            }


            /* MOBILE */

            @media screen and (max-width: 767px) {

                .elgin-feature-image {
                    margin-bottom: 8px !important;
                }

                .elgin-feature-image-link {
                    max-width: 600px !important;
                }

                .elgin-feature-image .elgin-feature-image-artwork {
                    max-width: 100% !important;
                    max-height: 600px !important;
                }

                .elgin-feature-image-title {
                    padding: 10px 8px !important;
                }

            }

        `;
    }


    // ========================================================
    // STATUS MESSAGES
    // ========================================================

    function showStatus(container, message, isError) {

        container.replaceChildren();

        const status = document.createElement("p");

        status.className = "elgin-feature-image-status";

        status.textContent = message;

        if (isError) {
            status.setAttribute("role", "alert");
        }

        container.appendChild(status);

        container.style.visibility = "visible";

        container.removeAttribute("aria-busy");
    }


    // ========================================================
    // LOAD ARTWORK RECORD FROM GOOGLE SHEETS API
    // ========================================================

    function loadArtwork(id) {

        if (artworkCache.has(id)) {
            return artworkCache.get(id);
        }

        const promise = new Promise((resolve, reject) => {

            const callbackName =
                "elginGalleryImage_" +
                Date.now() +
                "_" +
                Math.random().toString(36).slice(2);

            const script = document.createElement("script");

            let finished = false;

            const timeout = window.setTimeout(() => {

                cleanup();

                reject(
                    new Error(
                        "The artwork API did not respond in time for ID " +
                        id + "."
                    )
                );

            }, 15000);


            function cleanup() {

                if (finished) return;

                finished = true;

                window.clearTimeout(timeout);

                try {
                    delete window[callbackName];
                } catch (error) {
                    window[callbackName] = undefined;
                }

                script.remove();
            }


            window[callbackName] = function (record) {

                cleanup();

                if (!record) {

                    reject(
                        new Error(
                            "No spreadsheet record was found for artwork ID " +
                            id + "."
                        )
                    );

                    return;
                }

                resolve(record);

            };


            script.onerror = function () {

                cleanup();

                reject(
                    new Error(
                        "The browser could not contact the Google Sheets artwork API."
                    )
                );

            };


            script.src =
                API_URL +
                "?id=" + encodeURIComponent(id) +
                "&callback=" + encodeURIComponent(callbackName);

            document.head.appendChild(script);

        });


        artworkCache.set(id, promise);

        promise.catch(() => artworkCache.delete(id));

        return promise;

    }


    // ========================================================
    // EXTRACT IMAGE URL
    // ========================================================

    function extractImageURL(image, sourcePage) {

        if (!image) return "";

        const candidates = [

            image.getAttribute("data-src"),

            image.getAttribute("data-image"),

            image.getAttribute("src")

        ].filter(Boolean);


        const srcset =
            image.getAttribute("data-srcset") ||
            image.getAttribute("srcset");


        if (srcset) {

            const largest = srcset.split(",").map(part => {

                const pieces = part.trim().split(/\s+/);

                return {
                    url: pieces[0],
                    width: parseInt(pieces[1], 10) || 0
                };

            }).sort((a, b) => b.width - a.width)[0];


            if (largest && largest.url) {
                candidates.unshift(largest.url);
            }

        }


        return candidates.length
            ? new URL(candidates[0], sourcePage).href
            : "";

    }


    // ========================================================
    // FIND FINAL IMAGE IN ARTWORK PAGE GALLERY
    // ========================================================

    function getFinalGalleryImage(sourcePage) {

        if (imageCache.has(sourcePage)) {
            return imageCache.get(sourcePage);
        }


        const promise = fetch(sourcePage, {

            method: "GET",

            credentials: "same-origin",

            redirect: "follow"

        })

        .then(response => {

            if (!response.ok) {

                throw new Error(
                    "Artwork page returned HTTP " +
                    response.status + "."
                );

            }

            return response.text();

        })

        .then(html => {

            const doc = new DOMParser().parseFromString(
                html,
                "text/html"
            );


            // Find actual Squarespace gallery blocks.

            const galleryBlocks = Array.from(

                doc.querySelectorAll(
                    'div.sqs-block.gallery-block.sqs-block-gallery[data-sqsp-block="gallery"]'
                )

            ).filter(block =>

                block.querySelector(
                    '.sqs-gallery > .slide[data-type="image"] img'
                )

            );


            if (!galleryBlocks.length) {

                throw new Error(
                    "No Squarespace gallery blocks containing images were found on " +
                    sourcePage
                );

            }


            // Use the last actual gallery block.

            const finalGallery =
                galleryBlocks[galleryBlocks.length - 1];


            // Select images from that gallery only.

            const gallery = finalGallery.querySelector(

                '.sqs-block-content > .sqs-gallery-container > .sqs-gallery'

            );


            const imageSlides = gallery

                ? gallery.querySelectorAll(
                    ':scope > .slide[data-type="image"]'
                )

                : [];


            const finalSlide =
                imageSlides[imageSlides.length - 1];


            const image = finalSlide

                ? finalSlide.querySelector(
                    "img.thumb-image, img"
                )

                : null;


            const imageURL = extractImageURL(
                image,
                sourcePage
            );


            if (!imageURL) {

                throw new Error(
                    "The final image in the final gallery has no usable image URL."
                );

            }


            console.info(

                "ELGIN Gallery Image Feature: selected final gallery",

                finalGallery.id,

                "with",

                imageSlides.length,

                "images."

            );


            return imageURL;

        });


        imageCache.set(sourcePage, promise);

        promise.catch(() => imageCache.delete(sourcePage));

        return promise;

    }


    // ========================================================
    // RENDER ARTWORK CARD
    // ========================================================

    function renderFeature(
        container,
        artwork,
        imageURL,
        sourcePage
    ) {

        const inner = document.createElement("div");

        inner.className = "elgin-feature-image-inner";


        // IMAGE LINK

        const imageLink = document.createElement("a");

        imageLink.className = "elgin-feature-image-link";

        imageLink.href = sourcePage;

        imageLink.target = "_blank";

        imageLink.rel = "noopener noreferrer";

        imageLink.setAttribute(

            "aria-label",

            "Open " +
            (artwork.title || "artwork") +
            " in a new tab"

        );


        // ARTWORK IMAGE

        const image = document.createElement("img");

        image.className = "elgin-feature-image-artwork";

        image.src = imageURL;

        image.alt = artwork.title || "";

        image.loading = "lazy";


        image.onerror = () => {

            image.alt =
                (artwork.title || "Artwork") +
                " image could not be displayed";

            console.error(
                "ELGIN Gallery Image Feature: image failed to load:",
                imageURL
            );

        };


        imageLink.appendChild(image);

        inner.appendChild(imageLink);


        // TITLE BELOW IMAGE

        if (artwork.title) {

            const title = document.createElement("h3");

            title.className = "elgin-feature-image-title";

            title.textContent = artwork.title;

            inner.appendChild(title);

        }


        // INSERT COMPLETED CARD

        container.replaceChildren(inner);

        container.style.visibility = "visible";

        container.removeAttribute("aria-busy");

    }


    // ========================================================
    // INITIALIZE INDIVIDUAL ARTWORK
    // ========================================================

    async function initializeFeature(container) {

        if (
            container.dataset.elginGalleryImageInitialized === "true"
        ) {
            return;
        }


        const id = (
            container.getAttribute("data-id") || ""
        ).trim();


        if (!id) {

            showStatus(
                container,
                "ELGIN Gallery Image Feature: add a data-id to this block.",
                true
            );

            console.error(
                "ELGIN Gallery Image Feature: missing data-id.",
                container
            );

            return;

        }


        container.dataset.elginGalleryImageInitialized = "true";

        container.style.visibility = "visible";

        container.setAttribute("aria-busy", "true");

        showStatus(
            container,
            "Loading artwork " + id + "…",
            false
        );


        try {

            const artwork = await loadArtwork(id);


            if (!artwork.urlSlug) {

                throw new Error(
                    "The spreadsheet record for " +
                    id +
                    " is missing its urlSlug value."
                );

            }


            const sourcePage = new URL(

                artwork.urlSlug,

                window.location.origin

            ).href;


            const imageURL = await getFinalGalleryImage(
                sourcePage
            );


            renderFeature(
                container,
                artwork,
                imageURL,
                sourcePage
            );


            console.info(
                "ELGIN Gallery Image Feature loaded:",
                id
            );


        } catch (error) {

            console.error(
                "ELGIN Gallery Image Feature error for " + id + ":",
                error
            );


            showStatus(
                container,
                "ELGIN gallery image " +
                id +
                " could not load: " +
                error.message,
                true
            );


            delete container.dataset.elginGalleryImageInitialized;

        }

    }


    // ========================================================
    // INITIALIZE ALL ARTWORK CARDS
    // ========================================================

    function initializeAll() {

        addStyles();

        document.querySelectorAll(SELECTOR).forEach(
            container => {
                initializeFeature(container);
            }
        );

    }


    // ========================================================
    // SQUARESPACE LIFECYCLE INITIALIZATION
    // ========================================================

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeAll,
            { once: true }
        );

    } else {

        initializeAll();

    }


    window.addEventListener("load", initializeAll);

    document.addEventListener("mercury:load", initializeAll);


    // ========================================================
    // DETECT DYNAMICALLY INSERTED SQUARESPACE BLOCKS
    // ========================================================

    const observer = new MutationObserver(mutations => {

        let shouldScan = false;


        for (const mutation of mutations) {

            for (const node of mutation.addedNodes) {

                if (node.nodeType !== 1) continue;


                if (
                    node.matches(SELECTOR) ||
                    node.querySelector(SELECTOR)
                ) {

                    shouldScan = true;

                    break;

                }

            }


            if (shouldScan) break;

        }


        if (shouldScan) initializeAll();

    });


    if (document.documentElement) {

        observer.observe(document.documentElement, {

            childList: true,

            subtree: true

        });

    }


    // Delayed scans cover late Squarespace hydration.

    window.setTimeout(initializeAll, 1000);

    window.setTimeout(initializeAll, 3000);


})();
