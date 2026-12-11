FROM node:24-alpine
WORKDIR /app
COPY server.mjs index.html courts.html menu.json ./
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server.mjs"]
