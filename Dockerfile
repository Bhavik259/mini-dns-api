# Use Node 18
FROM node:18-alpine

# 1. Set the working directory inside the container
WORKDIR /app

# 2. Copy package files and install only prod deps
COPY package*.json ./
RUN npm ci --only=production

# 3. Copy the rest of your source
COPY . .

# 4. Expose port & define start command
EXPOSE 3000
CMD ["node", "src/server.js"]
