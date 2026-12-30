# Finished Goods Stock

เว็บแอปรับเข้า/จ่ายออกสินค้า SM-CAN ด้วยการสแกน QR หรือบาร์โค้ด หน้าเว็บอยู่บน GitHub Pages ข้อมูลและล็อกอินอยู่ใน Supabase

## ติดตั้ง
1. สร้างโปรเจกต์ใน Supabase
2. เปิด **SQL Editor** รัน `supabase/schema.sql` แล้วรัน `private/seed_sm.sql` (ยอดตั้งต้นจากไฟล์ Excel)
3. ใส่ Project URL และ publishable/anon key ใน `web/config.js` ห้ามใส่ service_role key
4. push ขึ้น GitHub สาขา `main` แล้วตั้ง **Settings → Pages → Source: GitHub Actions**
5. ใน Supabase **Authentication → URL Configuration** ใส่ที่อยู่เว็บทั้งใน Site URL และ Redirect URLs
6. (ไม่บังคับ) ล็อกอินด้วย GitHub: ตั้ง `GITHUB_LOGIN: true` ใน `web/config.js` แล้วสร้าง OAuth App ใน GitHub แล้วใส่ Client ID/Secret ใน **Authentication → Providers → GitHub** โดยใช้ callback URL ที่หน้านั้นแสดง
7. เพิ่มผู้ใช้ใน **Authentication → Users** หรือล็อกอินด้วย GitHub หนึ่งครั้ง แล้วตั้งแอดมินคนแรก:

       update public.profiles set active = true, role = 'admin' where email = 'อีเมลของคุณ';

   คนถัดไปให้แอดมินเปิดสิทธิ์ในแท็บ "ผู้ใช้" ผู้ใช้ใหม่จะไม่เห็นสต็อกจนกว่าจะเปิดสิทธิ์

`private/` มีข้อมูลสต็อกจริงและถูกกันไม่ให้ขึ้น GitHub

## กติกา
- เปลี่ยนยอดได้ผ่านฟังก์ชัน `post_move` เท่านั้น จ่ายเกินยอดไม่ได้ และการส่งซ้ำไม่นับซ้ำ
- แก้รายการผิดด้วย "ทำรายการกลับ" ประวัติไม่ถูกลบ
- พาเลทที่ถูก Hold ใน Excel เป็นยอดรับเข้าติดลบ เก็บไว้ตามต้นฉบับ แอปยังไม่มีรายการ Hold แยก

## ทดสอบ
`psql -f supabase/test.sql` บน Postgres เปล่า (ไม่ใช่โปรเจกต์จริง)
ดึงยอดใหม่: `python3 -I tools/extract_sm.py ไฟล์.xlsx private`
