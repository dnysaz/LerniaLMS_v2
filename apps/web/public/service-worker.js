// Generated Workbox SW - do not modify manually
const workboxSW = self.workbox;

// Check if Workbox is enabled
if (workboxSW) {
  workboxSW.precaching.precacheAndSelfInterpolate(workboxSW.lib.router.getCacheKeyData());

  // Set up runtime caching for Google Fonts
  workboxSW.routing.registerRoute(
    ({url}) => workboxSW.routing.isURLSameOrigin(url) && url.hostname === 'fonts.googleapis.com',
    new workboxSW.strategies.CacheFirst({
      cacheName: 'google-fonts',
      plugins: [
        new workboxSW.expirationPlugin({
          maxEntries: 20,
          maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
        }),
      ],
    })
  );

  // Set up runtime caching for images
  workboxSW.routing.registerRoute(
    ({url}) => workboxSW.routing.isURLSameOrigin(url) && url.pathname.match(/\.(png|jpg|jpeg|svg|gif)$/),
    new workboxSW.strategies.CacheFirst({
      cacheName: 'images',
      plugins: [
        new workboxSW.expirationPlugin({
          maxEntries: 60,
          maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
        }),
      ],
    })
  );
}