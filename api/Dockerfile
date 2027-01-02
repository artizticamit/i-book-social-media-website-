FROM node:22-alpine

WORKDIR /app/api

COPY package*.json ./

RUN npm install

COPY . .

EXPOSE 8000

CMD ["npm", "run", "start"]