FROM node:22

ARG PORT=3050
ENV PORT=${PORT}

# Set working directory
WORKDIR /app

# Copy package files
COPY app/package.json ./
#COPY app/package-lock.json ./
RUN npm install

# Copy the rest of the frontend app (node_modules is excluded via .dockerignore)
COPY app/ ./

# Expose the default Vite dev server port
EXPOSE ${PORT}

# Run the Vite dev server
CMD ["sh", "-c", "npm run dev -- --port $PORT --host"]
