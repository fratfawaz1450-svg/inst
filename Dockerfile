# استخدام نسخة خفيفة ومستقرة من Node.js
FROM node:20-alpine

# تحديد مسار العمل داخل حاوية دوكر
WORKDIR /app

# نسخ ملف package.json لتثبيت الحزم والمكتبات
COPY package*.json ./

# تثبيت الحزم المطلوبة
RUN npm install

# نسخ كافة ملفات المشروع (ما عدا المستبعدة في .dockerignore)
COPY . .

# فتح البورت الذي يعمل عليه ملف server.js الخاص بك 
EXPOSE 4500

# أمر تشغيل الموقع مباشرة 
CMD ["node", "server.js"]
