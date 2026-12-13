BOOMS MEN'S WEBSITE — SETUP GUIDE

IMPORTANT:
- This is a starter website. It is not yet ready for live online payments.
- WhatsApp orders and database order records are included.
- Do not put Supabase secret/service_role keys in frontend files.
- Keep database password private.

STEP 1: CONFIG FILE
1. Open this folder.
2. Make a copy of config.js.example.
3. Rename the copy to config.js (make sure it is not config.js.txt).
4. Open config.js in Notepad.
5. Paste your Supabase Project URL and sb_publishable key.
6. Add your WhatsApp number with country code, digits only, e.g. 919876543210.
7. Save.

STEP 2: ADMIN
- Your Supabase Auth user must have profiles.is_admin = true.
- The Admin Dashboard appears only after that account logs in.
- Never let customers update is_admin.

STEP 3: RUN LOCALLY
- Recommended: install VS Code and the Live Server extension, then right-click index.html > Open with Live Server.
- Or use any local static web server.
- Do not double-click index.html if browser modules/network behavior is restricted.

STEP 4: FIRST TEST
1. Open the website.
2. Create a test customer account and login.
3. Login with the admin account to see Admin Dashboard.
4. Add a test T-shirt with photos and stock.
5. Open the shop in a private/incognito window to verify public product view.

PAYMENT WARNING
Online payment is intentionally not connected in this starter. Before taking live payments, implement a server-side payment order creation and signature verification flow (e.g. Supabase Edge Functions + Razorpay), server-side price/stock validation, and webhook reconciliation. Never put Razorpay Key Secret in app.js or config.js.

DATABASE SECURITY
Review Supabase RLS policies before production. Order creation should be moved to a trusted server-side function so customers cannot submit altered prices or quantities. Test policies with a separate customer account.


UPDATE: Customer login/account page is now separate at login.html. Homepage has no login form. Keep your existing config.js in this folder; it is intentionally not included in this ZIP. Replace the project files with these updated files, but do not delete config.js.
