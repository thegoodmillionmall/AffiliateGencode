# คู่มือขึ้นระบบ GitHub + Supabase

## 1. เตรียม Supabase
1. สร้าง Project ใหม่ใน Supabase
2. เปิดเมนู SQL Editor
3. วางคำสั่งจากไฟล์ `supabase-schema.sql`
4. กด Run เพื่อสร้างตาราง `tgm_records` และ `tgm_admin_users`
5. ไปที่ Project Settings > API
6. คัดลอก Project URL และ anon public key
7. เปิดไฟล์ `supabase-config.js`
8. แทนค่า `url` และ `anonKey` ด้วยค่าจาก Supabase

## 2. เตรียม GitHub
1. สร้าง Repository ใหม่ใน GitHub
2. Push ไฟล์ทั้งหมดในโฟลเดอร์นี้ขึ้น Repository รวมถึงโฟลเดอร์ `assets`
3. ไปที่ Settings > Pages
4. เลือก Deploy from branch
5. เลือก branch ที่ใช้งาน และเลือก root folder
6. รอ GitHub Pages สร้างลิงก์สำหรับเข้าเว็บ

## 3. เข้าหลังบ้านครั้งแรก
หลังรัน SQL แล้ว ระบบจะมีผู้ดูแลเริ่มต้น:

- Username: `admin`
- Password: `admin123`

ให้เข้าสู่ระบบ แล้วไปที่เมนู `ตั้งค่า` เพื่อเพิ่มผู้ใช้จริงหรือเปลี่ยนสิทธิ์ตามทีมงาน

## 4. สิ่งที่ต้องระวัง
- ถ้าโลโก้ไม่ขึ้น ให้ตรวจว่าบน GitHub มีไฟล์ `assets/the-good-million-logo.png`
- ถ้าต้องการเปลี่ยนโลโก้ภายหลัง ให้เข้าเมนู `ตั้งค่า` ในหลังบ้าน แล้วอัปโหลดหรือลบโลโก้ได้
- หากเคยรัน SQL ไปแล้วก่อนมีเมนูโลโก้ สามารถรัน `supabase-schema.sql` ซ้ำได้เพื่อเพิ่มตาราง `tgm_settings`
- `supabase-config.js` ใช้ได้เฉพาะ Project URL และ anon public key เท่านั้น
- ห้ามใส่ service role key ในเว็บที่ deploy ผ่าน GitHub Pages
- ระบบรหัสผ่านในเวอร์ชัน static นี้เก็บในตาราง `tgm_admin_users` เพื่อให้ใช้งานร่วมกับ GitHub Pages ได้ทันที
- ถ้าต้องการความปลอดภัยระดับ production ควรย้ายระบบ login ไปใช้ Supabase Auth หรือ backend function
- ถ้า `supabase-config.js` ยังเป็นค่า placeholder ระบบจะเก็บข้อมูลใน browser เครื่องนั้นผ่าน `localStorage`
