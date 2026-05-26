# Store Rating App

Simple full stack app for the coding challenge.

## Tech Used

- Backend: Node.js and Express
- Frontend: React
- Database: MySQL

## Setup

1. Create a `.env` file by copying `.env.example`.
2. Update the database username and password in `.env`.
3. Install packages:

```bash
npm install
```

On this Windows PowerShell setup, use this if `npm` is blocked:

```bash
npm.cmd install
```

4. Create tables and seed demo data:

```bash
npm run setup-db
```

Or:

```bash
npm.cmd run setup-db
```

5. Start the app:

```bash
npm start
```

Or:

```bash
npm.cmd start
```

Open `http://localhost:3000`.

## Demo Logins

- Admin: `admin@example.com` / `Admin@123`
- Normal user: `user@example.com` / `User@123`
- Store owner: `owner@example.com` / `Owner@123`

## Notes

- Names must be 20 to 60 characters.
- Passwords must be 8 to 16 characters and include one uppercase letter and one special character.
- The frontend is served by Express from the `public` folder.
