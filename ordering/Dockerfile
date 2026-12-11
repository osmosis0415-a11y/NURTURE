FROM node:24-alpine
WORKDIR /app
COPY ordering/ ./ordering/
COPY site/pos.js site/styles.css site/kitchen.html ./site/
COPY site/vendor/qrcode.js ./site/vendor/
ENV PORT=8080
EXPOSE 8080
CMD ["node", "ordering/server.mjs"]
