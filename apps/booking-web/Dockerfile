# The public site's image (slice A-11a-03, docs/process/public-site.md): what `pnpm build` left in
# .next/standalone and Node, nothing else; no package is installed here. The build context is that folder:
#   docker build -f apps/booking-web/Dockerfile -t shifa-site apps/booking-web/.next/standalone
# One image for every environment: BOOKING_WEB_URL and SHIFA_API_URL are read when it starts. It
# writes nothing, so it runs with a read-only disk (scripts/image-check.mjs, a step of `verify full`).
# Node 24.24.0, pinned by digest; an image at least 24 hours old, the major of .nvmrc.
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /site
COPY --chown=root:root . .
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=5175
USER node
EXPOSE 5175
CMD ["node", "apps/booking-web/server.js"]
