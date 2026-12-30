FROM node:24-bookworm-slim
WORKDIR /app
COPY . /app/
RUN mkdir -p /data && chown node:node /data
ENV HOST=0.0.0.0 PORT=3187 DATA_DIR=/data NODE_ENV=production
USER node
RUN node --test test.cjs
EXPOSE 3187
HEALTHCHECK --interval=30s --timeout=4s --start-period=8s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:3187/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server.cjs"]
