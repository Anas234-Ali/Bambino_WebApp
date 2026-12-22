# Bambino implementation notes

## Changes in this update

- Refined the existing admin sidebar with grouped Arabic navigation, a Bambino pink active state, collapsed icon labels/tooltips, and a full-width mobile drawer. The mobile drawer supports Escape and returns focus to its opener.
- Kept the existing admin-only navbar entry and existing admin routes/permissions intact.
- Added selectable color swatches to product cards. Selecting a swatch updates the card image only when that variant has its own saved image; otherwise the existing main product image remains in place.
- Added per-color image upload and preview to both existing admin product editing interfaces. Product details now display the selected variant image when one exists.
- Improved the customer review gallery's two-card slide navigation and touch swipe behavior. Existing supplied review images and management functions remain in place, with title editing added.
- Removed the solid logo plate from the splash logo presentation. The existing transparent logo and existing PWA icon assets are preserved.

## Existing architecture limitations

- This project currently has no backend API or cloud file-storage integration. Product and review changes use the existing browser LocalStorage persistence. Uploaded image data therefore persists in that browser profile only and is not synchronized across devices. The existing upload-size checks remain in place.
- Admin authentication in this project is a frontend session/demo flow. There is no backend authorization layer in this ZIP, so server-side admin security cannot be added without a backend service.

## Build verification

- All 57 JavaScript/JSX source files were parsed successfully with the project's Babel parser (zero syntax errors).
- A production Vite build could not be completed in this environment: the supplied `node_modules` archive contains Windows-specific optional Rollup binaries, while this runtime is Linux; reinstalling dependencies timed out. The existing `package.json` and lockfile are included. Run `npm ci` and `npm run build` in a normal development environment to regenerate `dist` from the updated source.
